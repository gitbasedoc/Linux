import { IpcMain } from 'electron'
import { Worker } from 'worker_threads'
import { join } from 'path'
import { getDb } from './database'
import { v4 as uuidv4 } from 'uuid'

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function float32ArrayToBuffer(arr: Float32Array): Buffer {
  return Buffer.from(arr.buffer)
}

function bufferToFloat32Array(buf: Buffer): Float32Array {
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
}

let workerReady = false
let worker: Worker | null = null
const pendingEmbeddings = new Map<string, { resolve: (v: Float32Array) => void; reject: (e: Error) => void }>()

function getEmbeddingWorker(): Worker {
  if (!worker) {
    const workerPath = join(__dirname, 'embeddingWorker.js')
    worker = new Worker(workerPath)
    worker.on('message', (msg: { id: string; vector?: number[]; error?: string; type?: string }) => {
      if (msg.type === 'ready') {
        workerReady = true
        return
      }
      const pending = pendingEmbeddings.get(msg.id)
      if (pending) {
        pendingEmbeddings.delete(msg.id)
        if (msg.error) {
          pending.reject(new Error(msg.error))
        } else if (msg.vector) {
          pending.resolve(new Float32Array(msg.vector))
        }
      }
    })
    worker.on('error', (err) => {
      console.error('Embedding worker error:', err)
    })
  }
  return worker
}

async function generateEmbedding(text: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const w = getEmbeddingWorker()
    const id = uuidv4()
    pendingEmbeddings.set(id, { resolve, reject })
    w.postMessage({ id, text })
    setTimeout(() => {
      if (pendingEmbeddings.has(id)) {
        pendingEmbeddings.delete(id)
        reject(new Error('Embedding timeout'))
      }
    }, 30000)
  })
}

export function registerRagHandlers(ipcMain: IpcMain): void {
  // Pre-init the worker
  try {
    getEmbeddingWorker()
  } catch {
    console.warn('Embedding worker not available')
  }

  ipcMain.handle('rag:generate-embedding', async (_event, messageId: string, content: string, convId: string) => {
    try {
      const db = getDb()
      const vector = await generateEmbedding(content)
      const embId = uuidv4()
      db.prepare(
        'INSERT INTO embeddings (id, message_id, conversation_id, vector, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(embId, messageId, convId, float32ArrayToBuffer(vector), Date.now())
    } catch (err) {
      console.error('Failed to generate embedding:', err)
    }
  })

  ipcMain.handle('rag:similar', async (_event, text: string, convId?: string) => {
    try {
      const db = getDb()
      const queryVector = await generateEmbedding(text)

      const query = convId
        ? 'SELECT e.vector, m.content, m.conversation_id FROM embeddings e JOIN messages m ON e.message_id = m.id WHERE e.conversation_id != ? LIMIT 500'
        : 'SELECT e.vector, m.content, m.conversation_id FROM embeddings e JOIN messages m ON e.message_id = m.id LIMIT 500'

      const rows = convId
        ? (db.prepare(query).all(convId) as { vector: Buffer; content: string; conversation_id: string }[])
        : (db.prepare(query).all() as { vector: Buffer; content: string; conversation_id: string }[])

      const results: { content: string; similarity: number }[] = []

      for (const row of rows) {
        const vec = bufferToFloat32Array(row.vector)
        const sim = cosineSimilarity(queryVector, vec)
        if (sim >= 0.75) {
          results.push({ content: row.content, similarity: sim })
        }
      }

      return results.sort((a, b) => b.similarity - a.similarity).slice(0, 3)
    } catch (err) {
      console.error('RAG search failed:', err)
      return []
    }
  })
}

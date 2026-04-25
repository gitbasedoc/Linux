import { IpcMain, BrowserWindow } from 'electron'
import type { OllamaChatParams } from '../../src/types'

const OLLAMA_BASE = 'http://localhost:11434'
let abortController: AbortController | null = null

export function registerOllamaHandlers(ipcMain: IpcMain, getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('ollama:chat', async (_event, params: OllamaChatParams) => {
    const win = getWindow()
    if (!win) return

    abortController = new AbortController()

    try {
      const response = await fetch(`${OLLAMA_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, stream: true }),
        signal: abortController.signal,
      })

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status} ${response.statusText}`)
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No response body')

      const decoder = new TextDecoder()
      let totalTokens = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n').filter((l) => l.trim())

        for (const line of lines) {
          try {
            const data = JSON.parse(line)
            if (data.message?.content) {
              win.webContents.send('ollama:token', data.message.content)
            }
            if (data.eval_count) {
              totalTokens = data.eval_count
            }
            if (data.done) {
              win.webContents.send('ollama:stream-end', { tokens_used: totalTokens })
            }
          } catch {
            // Skip malformed JSON lines
          }
        }
      }
    } catch (err: unknown) {
      const error = err as Error
      if (error.name === 'AbortError') {
        const win2 = getWindow()
        win2?.webContents.send('ollama:stream-end', { tokens_used: 0 })
      } else {
        const win2 = getWindow()
        win2?.webContents.send('ollama:stream-error', error.message)
      }
    } finally {
      abortController = null
    }
  })

  ipcMain.handle('ollama:stop', () => {
    abortController?.abort()
  })

  ipcMain.handle('ollama:list-models', async () => {
    try {
      const res = await fetch(`${OLLAMA_BASE}/api/tags`)
      if (!res.ok) return []
      const data = await res.json()
      return data.models || []
    } catch {
      return []
    }
  })

  ipcMain.handle('ollama:pull', async (_event, name: string) => {
    const win = getWindow()
    if (!win) return

    try {
      const response = await fetch(`${OLLAMA_BASE}/api/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, stream: true }),
      })

      const reader = response.body?.getReader()
      if (!reader) return

      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n').filter((l) => l.trim())

        for (const line of lines) {
          try {
            const data = JSON.parse(line)
            win.webContents.send('ollama:pull-progress', data)
          } catch {
            // Skip malformed lines
          }
        }
      }
    } catch (err: unknown) {
      const error = err as Error
      win.webContents.send('ollama:stream-error', error.message)
    }
  })

  ipcMain.handle('ollama:delete', async (_event, name: string) => {
    try {
      const res = await fetch(`${OLLAMA_BASE}/api/delete`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      return res.ok
    } catch {
      return false
    }
  })

  ipcMain.handle('ollama:ps', async () => {
    try {
      const res = await fetch(`${OLLAMA_BASE}/api/ps`)
      if (!res.ok) return { models: [] }
      return await res.json()
    } catch {
      return { models: [] }
    }
  })
}

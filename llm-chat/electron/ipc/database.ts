import { IpcMain } from 'electron'
import Database from 'better-sqlite3'
import { join } from 'path'
import { app } from 'electron'
import { readFileSync } from 'fs'
import { v4 as uuidv4 } from 'uuid'
import type { Conversation, Message, AppSettings, SearchResult } from '../../src/types'

let db: Database.Database

const DEFAULT_SETTINGS: AppSettings = {
  temperature: 0.7,
  top_p: 0.9,
  num_ctx: 4096,
  default_system_prompt: 'Tu es un assistant IA expert, utile et précis.',
  active_model: '',
}

export async function initDatabase(): Promise<void> {
  const userDataPath = app.getPath('userData')
  const dbPath = join(userDataPath, 'llm-chat.db')

  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  const schemaPath = join(__dirname, '../../db/schema.sql')
  let schema: string
  try {
    schema = readFileSync(schemaPath, 'utf-8')
  } catch {
    schema = readFileSync(join(process.resourcesPath || '', 'schema.sql'), 'utf-8')
  }
  db.exec(schema)
}

export function getDb(): Database.Database {
  return db
}

export function registerDatabaseHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('db:conversations', () => {
    return db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all()
  })

  ipcMain.handle('db:create-conv', (_event, data: Omit<Conversation, 'created_at' | 'updated_at'>) => {
    const now = Date.now()
    const conv: Conversation = {
      id: data.id || uuidv4(),
      title: data.title || 'Nouvelle conversation',
      model: data.model || '',
      system_prompt: data.system_prompt || null,
      created_at: now,
      updated_at: now,
    }
    db.prepare(
      'INSERT INTO conversations (id, title, model, system_prompt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(conv.id, conv.title, conv.model, conv.system_prompt, conv.created_at, conv.updated_at)
    return conv
  })

  ipcMain.handle('db:update-conv', (_event, id: string, data: Partial<Conversation>) => {
    const fields: string[] = []
    const values: unknown[] = []
    if (data.title !== undefined) { fields.push('title = ?'); values.push(data.title) }
    if (data.model !== undefined) { fields.push('model = ?'); values.push(data.model) }
    if (data.system_prompt !== undefined) { fields.push('system_prompt = ?'); values.push(data.system_prompt) }
    fields.push('updated_at = ?')
    values.push(Date.now())
    values.push(id)
    if (fields.length > 1) {
      db.prepare(`UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    }
  })

  ipcMain.handle('db:delete-conv', (_event, id: string) => {
    db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
  })

  ipcMain.handle('db:messages', (_event, convId: string) => {
    return db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(convId)
  })

  ipcMain.handle('db:save-message', (_event, msg: Omit<Message, 'created_at' | 'streaming'>) => {
    const message: Message = {
      id: msg.id || uuidv4(),
      conversation_id: msg.conversation_id,
      role: msg.role,
      content: msg.content,
      tokens_used: msg.tokens_used,
      created_at: Date.now(),
    }
    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content, tokens_used, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(message.id, message.conversation_id, message.role, message.content, message.tokens_used ?? null, message.created_at)

    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(Date.now(), msg.conversation_id)
    return message
  })

  ipcMain.handle('db:update-message', (_event, id: string, content: string, tokens_used?: number) => {
    db.prepare('UPDATE messages SET content = ?, tokens_used = ? WHERE id = ?').run(content, tokens_used ?? null, id)
  })

  ipcMain.handle('db:search', (_event, query: string, mode: 'fts' | 'semantic') => {
    if (mode === 'fts') {
      const rows = db.prepare(`
        SELECT m.id as message_id, m.conversation_id, m.content, m.role, m.created_at,
               c.title as conversation_title
        FROM messages_fts
        JOIN messages m ON messages_fts.rowid = m.rowid
        JOIN conversations c ON m.conversation_id = c.id
        WHERE messages_fts MATCH ?
        ORDER BY rank
        LIMIT 30
      `).all(query) as SearchResult[]
      return rows
    }
    return []
  })

  ipcMain.handle('db:export-md', (_event, convId: string) => {
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as Conversation
    const messages = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(convId) as Message[]

    let md = `# ${conv.title}\n\n`
    md += `**Modèle**: ${conv.model}  \n`
    md += `**Date**: ${new Date(conv.created_at).toLocaleString('fr-FR')}  \n\n`
    md += '---\n\n'

    for (const msg of messages) {
      const role = msg.role === 'user' ? '**Vous**' : msg.role === 'assistant' ? '**Assistant**' : '**Système**'
      md += `### ${role}\n\n${msg.content}\n\n---\n\n`
    }

    return md
  })

  ipcMain.handle('db:get-settings', () => {
    const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
    const settings = { ...DEFAULT_SETTINGS }
    for (const row of rows) {
      const key = row.key as keyof AppSettings
      if (key === 'temperature' || key === 'top_p' || key === 'num_ctx') {
        (settings[key] as number) = parseFloat(row.value)
      } else {
        (settings[key] as string) = row.value
      }
    }
    return settings
  })

  ipcMain.handle('db:save-settings', (_event, settings: Partial<AppSettings>) => {
    const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    const now = Date.now()
    const saveBatch = db.transaction((s: Partial<AppSettings>) => {
      for (const [key, value] of Object.entries(s)) {
        stmt.run(key, String(value), now)
      }
    })
    saveBatch(settings)
  })
}

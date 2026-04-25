import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI } from '../src/types'

const api: ElectronAPI = {
  ollama: {
    chat: (params) => ipcRenderer.invoke('ollama:chat', params),
    stopStream: () => ipcRenderer.invoke('ollama:stop'),
    listModels: () => ipcRenderer.invoke('ollama:list-models'),
    pullModel: (name) => ipcRenderer.invoke('ollama:pull', name),
    deleteModel: (name) => ipcRenderer.invoke('ollama:delete', name),
    getRunning: () => ipcRenderer.invoke('ollama:ps'),
    onToken: (cb) => {
      const handler = (_: unknown, token: string) => cb(token)
      ipcRenderer.on('ollama:token', handler)
      return () => ipcRenderer.removeListener('ollama:token', handler)
    },
    onStreamEnd: (cb) => {
      const handler = (_: unknown, data: { tokens_used?: number }) => cb(data)
      ipcRenderer.on('ollama:stream-end', handler)
      return () => ipcRenderer.removeListener('ollama:stream-end', handler)
    },
    onStreamError: (cb) => {
      const handler = (_: unknown, error: string) => cb(error)
      ipcRenderer.on('ollama:stream-error', handler)
      return () => ipcRenderer.removeListener('ollama:stream-error', handler)
    },
    onPullProgress: (cb) => {
      const handler = (_: unknown, progress: unknown) => cb(progress as Parameters<typeof cb>[0])
      ipcRenderer.on('ollama:pull-progress', handler)
      return () => ipcRenderer.removeListener('ollama:pull-progress', handler)
    },
  },
  db: {
    getConversations: () => ipcRenderer.invoke('db:conversations'),
    createConversation: (data) => ipcRenderer.invoke('db:create-conv', data),
    updateConversation: (id, data) => ipcRenderer.invoke('db:update-conv', id, data),
    deleteConversation: (id) => ipcRenderer.invoke('db:delete-conv', id),
    getMessages: (convId) => ipcRenderer.invoke('db:messages', convId),
    saveMessage: (msg) => ipcRenderer.invoke('db:save-message', msg),
    updateMessage: (id, content, tokens_used) => ipcRenderer.invoke('db:update-message', id, content, tokens_used),
    search: (query, mode) => ipcRenderer.invoke('db:search', query, mode),
    exportMarkdown: (convId) => ipcRenderer.invoke('db:export-md', convId),
    getSettings: () => ipcRenderer.invoke('db:get-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('db:save-settings', settings),
  },
  rag: {
    findSimilar: (text, convId) => ipcRenderer.invoke('rag:similar', text, convId),
    generateEmbedding: (messageId, content, convId) =>
      ipcRenderer.invoke('rag:generate-embedding', messageId, content, convId),
  },
  gpu: {
    getStatus: () => ipcRenderer.invoke('gpu:status'),
  },
  shell: {
    openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },
}

contextBridge.exposeInMainWorld('electronAPI', api)

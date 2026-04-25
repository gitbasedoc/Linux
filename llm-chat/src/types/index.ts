export interface Conversation {
  id: string
  title: string
  model: string
  system_prompt: string | null
  created_at: number
  updated_at: number
}

export interface Message {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  tokens_used?: number
  created_at: number
  streaming?: boolean
}

export interface Embedding {
  id: string
  message_id: string
  conversation_id: string
  vector: Float32Array
  created_at: number
}

export interface OllamaModel {
  name: string
  modified_at: string
  size: number
  digest: string
  details: {
    format: string
    family: string
    families: string[] | null
    parameter_size: string
    quantization_level: string
  }
}

export interface OllamaRunningModel {
  name: string
  model: string
  size: number
  digest: string
  details: {
    format: string
    family: string
    families: string[] | null
    parameter_size: string
    quantization_level: string
  }
  expires_at: string
  size_vram: number
}

export interface OllamaChatParams {
  model: string
  messages: { role: string; content: string }[]
  stream: boolean
  options?: {
    temperature?: number
    top_p?: number
    num_ctx?: number
  }
}

export interface OllamaPullProgress {
  status: string
  digest?: string
  total?: number
  completed?: number
}

export interface SearchResult {
  conversation_id: string
  conversation_title: string
  message_id: string
  content: string
  role: string
  created_at: number
  similarity?: number
}

export interface GpuStatus {
  name: string
  vram_used: number
  vram_total: number
  models: string[]
  active: boolean
}

export interface AppSettings {
  temperature: number
  top_p: number
  num_ctx: number
  default_system_prompt: string
  active_model: string
}

export interface ElectronAPI {
  ollama: {
    chat: (params: OllamaChatParams) => Promise<void>
    stopStream: () => Promise<void>
    listModels: () => Promise<OllamaModel[]>
    pullModel: (name: string) => Promise<void>
    deleteModel: (name: string) => Promise<void>
    getRunning: () => Promise<{ models: OllamaRunningModel[] }>
    onToken: (cb: (token: string) => void) => () => void
    onStreamEnd: (cb: (data: { tokens_used?: number }) => void) => () => void
    onStreamError: (cb: (error: string) => void) => () => void
    onPullProgress: (cb: (progress: OllamaPullProgress) => void) => () => void
  }
  db: {
    getConversations: () => Promise<Conversation[]>
    createConversation: (data: Omit<Conversation, 'created_at' | 'updated_at'>) => Promise<Conversation>
    updateConversation: (id: string, data: Partial<Conversation>) => Promise<void>
    deleteConversation: (id: string) => Promise<void>
    getMessages: (convId: string) => Promise<Message[]>
    saveMessage: (msg: Omit<Message, 'created_at' | 'streaming'>) => Promise<Message>
    updateMessage: (id: string, content: string, tokens_used?: number) => Promise<void>
    search: (query: string, mode: 'fts' | 'semantic') => Promise<SearchResult[]>
    exportMarkdown: (convId: string) => Promise<string>
    getSettings: () => Promise<AppSettings>
    saveSettings: (settings: Partial<AppSettings>) => Promise<void>
  }
  rag: {
    findSimilar: (text: string, convId?: string) => Promise<Array<{ content: string; similarity: number }>>
    generateEmbedding: (messageId: string, content: string, convId: string) => Promise<void>
  }
  gpu: {
    getStatus: () => Promise<GpuStatus>
  }
  shell: {
    openExternal: (url: string) => Promise<void>
  }
  window: {
    minimize: () => void
    maximize: () => void
    close: () => void
  }
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

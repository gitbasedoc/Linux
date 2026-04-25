import { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, MessageSquare, Download, Search } from 'lucide-react'
import { useChatStore } from '../../stores/chatStore'
import { useModelStore } from '../../stores/modelStore'
import { ModelDownloader } from '../models/ModelDownloader'
import type { SearchResult } from '../../types'

interface SidebarProps {
  onNewConversation: () => void
}

export function Sidebar({ onNewConversation }: SidebarProps) {
  const {
    conversations,
    activeConversationId,
    setActiveConversation,
    setMessages,
    removeConversation,
  } = useChatStore()
  const { models, activeModel, setActiveModel } = useModelStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [showDownloader, setShowDownloader] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      return
    }

    const timeout = setTimeout(async () => {
      const mode = searchQuery.startsWith('~') ? 'semantic' : 'fts'
      const query = mode === 'semantic' ? searchQuery.slice(1).trim() : searchQuery
      try {
        const results = await window.electronAPI.db.search(query, mode)
        setSearchResults(results)
      } catch {
        setSearchResults([])
      }
    }, 300)

    return () => clearTimeout(timeout)
  }, [searchQuery])

  const handleSelectConversation = async (id: string) => {
    setActiveConversation(id)
    const msgs = await window.electronAPI.db.getMessages(id)
    setMessages(msgs)
  }

  const handleDeleteConversation = async (id: string) => {
    setDeletingId(id)
    await window.electronAPI.db.deleteConversation(id)
    removeConversation(id)
    setDeletingId(null)
    if (activeConversationId === id) {
      setActiveConversation(null)
      setMessages([])
    }
  }

  const handleExportMarkdown = async (id: string) => {
    const md = await window.electronAPI.db.exportMarkdown(id)
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const conv = conversations.find((c) => c.id === id)
    a.download = `${conv?.title || 'conversation'}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const formatDate = (ts: number) => {
    const d = new Date(ts)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 86400000) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    if (diff < 604800000) return d.toLocaleDateString('fr-FR', { weekday: 'short' })
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
  }

  const displayedConversations = searchQuery.trim() ? [] : conversations

  return (
    <div className="panel w-[240px] shrink-0">
      {/* Header */}
      <div className="px-3 pt-3 pb-2">
        <button onClick={onNewConversation} className="btn-primary w-full">
          <Plus size={16} />
          Nouvelle conversation
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-dim" />
          <input
            ref={searchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher… (~= sémantique)"
            className="input pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Conversations / Search results */}
      <div className="flex-1 overflow-y-auto px-2">
        {searchQuery.trim() ? (
          <div>
            <div className="px-2 py-1 text-xs text-text-dim uppercase tracking-wider">
              {searchResults.length} résultat{searchResults.length !== 1 ? 's' : ''}
            </div>
            {searchResults.map((result) => (
              <button
                key={result.message_id}
                onClick={() => handleSelectConversation(result.conversation_id)}
                className="sidebar-item w-full text-left flex-col items-start gap-0.5"
              >
                <span className="text-xs font-medium text-text truncate w-full">
                  {result.conversation_title}
                </span>
                <span className="text-xs text-text-muted line-clamp-2 w-full">
                  {result.content.slice(0, 80)}…
                </span>
              </button>
            ))}
            {searchResults.length === 0 && (
              <div className="px-2 py-4 text-xs text-text-dim text-center">Aucun résultat</div>
            )}
          </div>
        ) : (
          <div>
            <div className="px-2 py-1 text-xs text-text-dim uppercase tracking-wider">
              Conversations
            </div>
            {displayedConversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 px-2 py-2 rounded-md cursor-pointer transition-all duration-100 ${
                  activeConversationId === conv.id
                    ? 'bg-surface-2 text-text border border-border'
                    : 'text-text-muted hover:text-text hover:bg-surface-2'
                }`}
                onClick={() => handleSelectConversation(conv.id)}
              >
                <MessageSquare size={13} className="shrink-0 text-text-dim" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{conv.title}</div>
                  <div className="text-xs text-text-dim">{formatDate(conv.updated_at)}</div>
                </div>
                <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleExportMarkdown(conv.id) }}
                    className="p-1 rounded text-text-dim hover:text-text hover:bg-surface-3"
                    title="Exporter en Markdown"
                  >
                    <Download size={11} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteConversation(conv.id) }}
                    className="p-1 rounded text-text-dim hover:text-error hover:bg-surface-3"
                    title="Supprimer"
                    disabled={deletingId === conv.id}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
            {displayedConversations.length === 0 && (
              <div className="px-2 py-4 text-xs text-text-dim text-center">
                Aucune conversation
              </div>
            )}
          </div>
        )}
      </div>

      {/* Models section */}
      <div className="border-t border-border px-3 py-2">
        <div className="text-xs text-text-dim uppercase tracking-wider mb-2">Modèles</div>
        <div className="space-y-0.5 max-h-32 overflow-y-auto">
          {models.map((model) => (
            <button
              key={model.name}
              onClick={() => setActiveModel(model.name)}
              className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs transition-all ${
                activeModel === model.name
                  ? 'text-accent-light bg-surface-2'
                  : 'text-text-muted hover:text-text hover:bg-surface-2'
              }`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${activeModel === model.name ? 'bg-accent' : 'bg-transparent border border-text-dim'}`} />
              <span className="truncate">{model.name}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowDownloader(!showDownloader)}
          className="btn-ghost w-full mt-2 text-xs"
        >
          <Download size={13} />
          Télécharger un modèle
        </button>
      </div>

      {showDownloader && (
        <div className="border-t border-border">
          <ModelDownloader onClose={() => setShowDownloader(false)} />
        </div>
      )}
    </div>
  )
}

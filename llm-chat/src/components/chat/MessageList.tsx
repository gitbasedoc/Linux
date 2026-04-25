import { useEffect, useRef } from 'react'
import { MessageBubble } from './Message'
import { StreamingIndicator } from './StreamingIndicator'
import type { Message } from '../../types'
import { MessageSquare } from 'lucide-react'

interface MessageListProps {
  messages: Message[]
  isStreaming: boolean
}

export function MessageList({ messages, isStreaming }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isStreaming])

  // Auto-scroll during streaming
  useEffect(() => {
    if (!isStreaming) return
    const interval = setInterval(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 200)
    return () => clearInterval(interval)
  }, [isStreaming])

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-surface-2 border border-border flex items-center justify-center">
          <MessageSquare size={28} className="text-text-dim" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-text mb-1">Prêt à discuter</h2>
          <p className="text-sm text-text-muted">
            Posez une question ou commencez une conversation avec votre modèle LLM local.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 justify-center mt-2">
          {[
            'Explique les transformers en deep learning',
            'Écris un script Python pour trier des fichiers',
            'Quelles sont les meilleures pratiques DevOps ?',
            'Compare React et Vue.js',
          ].map((suggestion) => (
            <button
              key={suggestion}
              className="text-xs px-3 py-1.5 rounded-full border border-border text-text-muted hover:border-accent hover:text-accent transition-all"
              onClick={() => {
                const input = document.querySelector('textarea') as HTMLTextAreaElement
                if (input) {
                  input.value = suggestion
                  input.dispatchEvent(new Event('input', { bubbles: true }))
                  input.focus()
                }
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
      {messages
        .filter((m) => m.role !== 'system')
        .map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
      {isStreaming && <StreamingIndicator />}
      <div ref={bottomRef} />
    </div>
  )
}

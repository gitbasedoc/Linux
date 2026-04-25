import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Copy, Check, User, Bot } from 'lucide-react'
import type { Message } from '../../types'
import 'highlight.js/styles/github-dark.css'

interface MessageProps {
  message: Message
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className="p-1.5 rounded-md text-text-dim hover:text-text hover:bg-surface-2 transition-all"
      title="Copier"
    >
      {copied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
    </button>
  )
}

export function MessageBubble({ message }: MessageProps) {
  const isUser = message.role === 'user'
  const isStreaming = message.streaming && message.content === ''

  return (
    <div className={`group flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} animate-fade-in`}>
      {/* Avatar */}
      <div
        className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center mt-0.5 ${
          isUser ? 'bg-accent/30 text-accent-light' : 'bg-surface-2 text-text-muted border border-border'
        }`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      {/* Message content */}
      <div className={`flex flex-col max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`relative rounded-xl px-4 py-3 ${
            isUser
              ? 'bg-accent/20 border border-accent/30 text-text'
              : 'bg-surface border border-border text-text'
          }`}
        >
          {isStreaming ? (
            <span className="cursor-blink text-text-muted text-sm">Génération en cours</span>
          ) : isUser ? (
            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <div className={`markdown-content ${message.streaming ? 'cursor-blink' : ''}`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  pre: ({ children, ...props }) => (
                    <div className="relative group/code">
                      <pre {...props}>{children}</pre>
                      <button
                        onClick={() => {
                          const code = (props as { node?: { children?: Array<{ children?: Array<{ value?: string }> }> } }).node?.children?.[0]?.children?.[0]?.value || ''
                          navigator.clipboard.writeText(code)
                        }}
                        className="absolute top-2 right-2 opacity-0 group-hover/code:opacity-100 p-1.5 rounded bg-surface-3 hover:bg-surface-2 text-text-muted hover:text-text transition-all text-xs"
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  ),
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className={`flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
          {message.content && <CopyButton text={message.content} />}
          {message.tokens_used && (
            <span className="text-xs text-text-dim px-1">{message.tokens_used} tokens</span>
          )}
        </div>
      </div>
    </div>
  )
}

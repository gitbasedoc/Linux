import { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { Send, Square } from 'lucide-react'

interface InputBarProps {
  onSend: (content: string) => void
  onStop: () => void
  isStreaming: boolean
  disabled?: boolean
  placeholder?: string
}

export function InputBar({ onSend, onStop, isStreaming, disabled, placeholder }: InputBarProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isStreaming) {
        onStop()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isStreaming, onStop])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSend = () => {
    const content = value.trim()
    if (!content || isStreaming || disabled) return
    setValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
    onSend(content)
  }

  const handleInput = () => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 200) + 'px'
  }

  return (
    <div className="px-4 pb-4 pt-2 shrink-0 border-t border-border bg-background">
      <div className="flex items-end gap-2 bg-surface border border-border rounded-xl p-2 focus-within:border-accent transition-colors">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => { setValue(e.target.value); handleInput() }}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          placeholder={placeholder || 'Message… (Ctrl+Enter pour envoyer)'}
          disabled={disabled || isStreaming}
          rows={1}
          className="flex-1 bg-transparent text-sm text-text placeholder-text-dim outline-none resize-none max-h-[200px] py-1 px-1 leading-relaxed disabled:opacity-50"
          style={{ minHeight: '36px' }}
        />
        <button
          onClick={isStreaming ? onStop : handleSend}
          disabled={disabled || (!isStreaming && !value.trim())}
          className={`shrink-0 w-9 h-9 flex items-center justify-center rounded-lg transition-all ${
            isStreaming
              ? 'bg-error/20 text-error hover:bg-error hover:text-white'
              : value.trim() && !disabled
              ? 'bg-accent text-white hover:bg-accent-light active:bg-accent-dark'
              : 'bg-surface-2 text-text-dim cursor-not-allowed opacity-50'
          }`}
          title={isStreaming ? 'Stop (Escape)' : 'Envoyer (Ctrl+Enter)'}
        >
          {isStreaming ? <Square size={16} /> : <Send size={16} />}
        </button>
      </div>
      <div className="flex justify-between items-center mt-1.5 px-1">
        <span className="text-xs text-text-dim">
          {isStreaming ? 'Génération en cours… Appuyez sur Escape ou ⏹ pour arrêter' : 'Ctrl+Enter pour envoyer'}
        </span>
        <span className="text-xs text-text-dim">{value.length > 0 ? `${value.length} car.` : ''}</span>
      </div>
    </div>
  )
}

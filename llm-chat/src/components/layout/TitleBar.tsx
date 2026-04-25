import { Minus, Square, X, MessageSquare } from 'lucide-react'

export function TitleBar() {
  return (
    <div
      className="flex items-center justify-between h-10 px-4 bg-background border-b border-border shrink-0"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <div className="flex items-center gap-2">
        <MessageSquare size={16} className="text-accent" />
        <span className="text-sm font-medium text-text">LLM Chat</span>
      </div>
      <div
        className="flex items-center gap-1"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          onClick={() => window.electronAPI.window.minimize()}
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-surface-2 transition-colors"
          title="Réduire"
        >
          <Minus size={14} />
        </button>
        <button
          onClick={() => window.electronAPI.window.maximize()}
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-surface-2 transition-colors"
          title="Maximiser"
        >
          <Square size={13} />
        </button>
        <button
          onClick={() => window.electronAPI.window.close()}
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-muted hover:text-white hover:bg-error transition-colors"
          title="Fermer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

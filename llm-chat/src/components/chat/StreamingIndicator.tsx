export function StreamingIndicator() {
  return (
    <div className="flex gap-3 animate-fade-in">
      <div className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center bg-surface-2 border border-border">
        <div className="flex gap-1">
          <span className="w-1 h-1 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1 h-1 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1 h-1 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
      <div className="bg-surface border border-border rounded-xl px-4 py-3">
        <span className="text-sm text-text-muted">Génération en cours…</span>
      </div>
    </div>
  )
}

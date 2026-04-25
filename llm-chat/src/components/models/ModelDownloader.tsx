import { useState, useEffect } from 'react'
import { Download, X, Check, AlertCircle } from 'lucide-react'
import { useModelStore } from '../../stores/modelStore'
import type { OllamaPullProgress } from '../../types'

const POPULAR_MODELS = [
  { name: 'llama3.2', label: 'Llama 3.2 3B', size: '~2GB' },
  { name: 'llama3.2:1b', label: 'Llama 3.2 1B', size: '~800MB' },
  { name: 'mistral', label: 'Mistral 7B', size: '~4.1GB' },
  { name: 'gemma3', label: 'Gemma 3 4B', size: '~3.3GB' },
  { name: 'gemma3:27b', label: 'Gemma 3 27B', size: '~17GB' },
  { name: 'deepseek-r1', label: 'DeepSeek R1 7B', size: '~4.7GB' },
  { name: 'phi4', label: 'Phi-4 14B', size: '~9.1GB' },
  { name: 'codellama', label: 'Code Llama 7B', size: '~3.8GB' },
  { name: 'qwen2.5-coder', label: 'Qwen2.5 Coder 7B', size: '~4.7GB' },
]

interface ModelDownloaderProps {
  onClose: () => void
}

export function ModelDownloader({ onClose }: ModelDownloaderProps) {
  const { models, setModels, downloading, setDownloadProgress } = useModelStore()
  const [customModel, setCustomModel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const installedNames = new Set(models.map((m) => m.name))

  const startDownload = async (name: string) => {
    if (downloading[name]) return
    setError(null)
    setDownloadProgress(name, { status: 'Démarrage…', progress: 0, total: 0, completed: 0 })

    const removeListener = window.electronAPI.ollama.onPullProgress((progress: OllamaPullProgress) => {
      const pct = progress.total && progress.completed
        ? Math.round((progress.completed / progress.total) * 100)
        : 0
      setDownloadProgress(name, {
        status: progress.status,
        progress: pct,
        total: progress.total || 0,
        completed: progress.completed || 0,
      })

      if (progress.status === 'success') {
        removeListener()
        setDownloadProgress(name, null)
        refreshModels()
      }
    })

    try {
      await window.electronAPI.ollama.pullModel(name)
    } catch (err) {
      setError(`Erreur lors du téléchargement de ${name}`)
      setDownloadProgress(name, null)
      removeListener()
    }
  }

  const refreshModels = async () => {
    try {
      const newModels = await window.electronAPI.ollama.listModels()
      setModels(newModels)
    } catch {
      // Non-critical
    }
  }

  const handleCustomDownload = () => {
    if (!customModel.trim()) return
    startDownload(customModel.trim())
    setCustomModel('')
  }

  const formatSize = (bytes: number) => {
    if (!bytes) return ''
    const gb = bytes / 1024 / 1024 / 1024
    return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1024 / 1024).toFixed(0)} MB`
  }

  return (
    <div className="p-3 bg-surface">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Télécharger</span>
        <button onClick={onClose} className="p-1 rounded text-text-dim hover:text-text">
          <X size={13} />
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-error bg-error/10 border border-error/20 rounded-md px-2 py-1.5 mb-2">
          <AlertCircle size={12} />
          {error}
        </div>
      )}

      <div className="space-y-1 max-h-48 overflow-y-auto">
        {POPULAR_MODELS.map((model) => {
          const installed = installedNames.has(model.name)
          const dl = downloading[model.name]

          return (
            <div
              key={model.name}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-surface-2"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-text truncate">{model.label}</span>
                  <span className="text-xs text-text-dim">{model.size}</span>
                </div>
                {dl && (
                  <div className="mt-1">
                    <div className="flex justify-between text-xs text-text-dim mb-0.5">
                      <span className="truncate max-w-[120px]">{dl.status}</span>
                      {dl.total > 0 && (
                        <span>{dl.progress}% · {formatSize(dl.completed)}/{formatSize(dl.total)}</span>
                      )}
                    </div>
                    <div className="h-1 bg-surface-3 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all"
                        style={{ width: `${dl.progress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              {installed ? (
                <Check size={14} className="text-success shrink-0" />
              ) : dl ? (
                <div className="w-4 h-4 rounded-full border-2 border-accent border-t-transparent animate-spin shrink-0" />
              ) : (
                <button
                  onClick={() => startDownload(model.name)}
                  className="p-1 rounded text-text-dim hover:text-accent hover:bg-surface-3 transition-all shrink-0"
                  title={`Télécharger ${model.label}`}
                >
                  <Download size={13} />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Custom model input */}
      <div className="mt-2 pt-2 border-t border-border">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={customModel}
            onChange={(e) => setCustomModel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCustomDownload()}
            placeholder="Nom du modèle (ex: llama3.2:70b)"
            className="input text-xs py-1.5"
          />
          <button
            onClick={handleCustomDownload}
            disabled={!customModel.trim()}
            className="btn-primary px-2 py-1.5 shrink-0 disabled:opacity-50"
          >
            <Download size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

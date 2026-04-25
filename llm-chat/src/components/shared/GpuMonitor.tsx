import { useState, useEffect } from 'react'
import { Cpu, Activity } from 'lucide-react'
import type { GpuStatus } from '../../types'

export function GpuMonitor() {
  const [status, setStatus] = useState<GpuStatus>({
    name: 'RX 7900 XT',
    vram_used: 0,
    vram_total: 20,
    models: [],
    active: false,
  })
  const [ollamaActive, setOllamaActive] = useState(false)

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const gpuStatus = await window.electronAPI.gpu.getStatus()
        setStatus(gpuStatus)

        // Check Ollama connectivity
        const running = await window.electronAPI.ollama.getRunning()
        setOllamaActive(true)
      } catch {
        setOllamaActive(false)
      }
    }

    fetchStatus()
    const interval = setInterval(fetchStatus, 5000)
    return () => clearInterval(interval)
  }, [])

  const vramPct = status.vram_total > 0 ? (status.vram_used / status.vram_total) * 100 : 0

  const barColor =
    vramPct > 90 ? 'bg-error' : vramPct > 70 ? 'bg-warning' : 'bg-success'

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Cpu size={13} className="text-text-dim" />
        <span className="text-xs text-text-muted font-medium">GPU</span>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-text truncate max-w-[140px]" title={status.name}>
            {status.name}
          </span>
          <span className="text-xs text-text-muted font-mono">
            {status.vram_used.toFixed(1)}/{status.vram_total} GB
          </span>
        </div>
        <div className="h-1.5 bg-surface-3 rounded-full overflow-hidden">
          <div
            className={`h-full ${barColor} rounded-full transition-all duration-500`}
            style={{ width: `${Math.min(vramPct, 100)}%` }}
          />
        </div>
        <div className="text-xs text-text-dim mt-0.5 text-right">{vramPct.toFixed(0)}% VRAM</div>
      </div>

      {status.models.length > 0 && (
        <div>
          <div className="text-xs text-text-dim mb-1">Modèles chargés :</div>
          {status.models.map((m) => (
            <div key={m} className="text-xs text-text-muted truncate">{m}</div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <Activity size={12} className={ollamaActive ? 'text-success' : 'text-text-dim'} />
        <span className={`text-xs font-medium ${ollamaActive ? 'text-success' : 'text-text-dim'}`}>
          Ollama {ollamaActive ? '● actif' : '○ inactif'}
        </span>
      </div>
    </div>
  )
}

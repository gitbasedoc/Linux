import { useEffect, useState } from 'react'
import { Settings, RotateCcw } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useModelStore } from '../../stores/modelStore'
import { useChatStore } from '../../stores/chatStore'
import { GpuMonitor } from '../shared/GpuMonitor'

const SYSTEM_PROMPTS = {
  Assistant: 'Tu es un assistant IA expert, utile et précis. Tu réponds en français sauf si l\'utilisateur écrit dans une autre langue.',
  Développeur: 'Tu es un expert en développement logiciel. Tu fournis du code propre, bien commenté et des explications techniques précises. Tu maîtrises Python, TypeScript, Rust, Go, et les pratiques DevOps.',
  Rédacteur: 'Tu es un rédacteur professionnel et créatif. Tu aides à rédiger, améliorer et reformuler des textes avec clarté, cohérence et style.',
  Analyste: 'Tu es un analyste de données et consultant stratégique. Tu analyses les problèmes avec rigueur, fournis des insights basés sur des données et proposes des recommandations concrètes.',
}

const DEFAULTS = {
  temperature: 0.7,
  top_p: 0.9,
  num_ctx: 4096,
  default_system_prompt: SYSTEM_PROMPTS.Assistant,
}

export function SettingsPanel() {
  const { temperature, top_p, num_ctx, default_system_prompt, setSetting, setSettings } = useSettingsStore()
  const { activeModel, setActiveModel, models } = useModelStore()
  const { activeConversationId, conversations, updateConversation } = useChatStore()
  const [localSystemPrompt, setLocalSystemPrompt] = useState(default_system_prompt)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const activeConv = conversations.find((c) => c.id === activeConversationId)
    setLocalSystemPrompt(activeConv?.system_prompt || default_system_prompt || '')
  }, [activeConversationId, conversations, default_system_prompt])

  const handleSystemPromptChange = async (prompt: string) => {
    setLocalSystemPrompt(prompt)
    if (activeConversationId) {
      updateConversation(activeConversationId, { system_prompt: prompt })
      await window.electronAPI.db.updateConversation(activeConversationId, { system_prompt: prompt })
    }
    setSetting('default_system_prompt', prompt)
    await window.electronAPI.db.saveSettings({ default_system_prompt: prompt })
  }

  const handleModelChange = async (model: string) => {
    setActiveModel(model)
    setSetting('active_model', model)
    await window.electronAPI.db.saveSettings({ active_model: model })
    if (activeConversationId) {
      updateConversation(activeConversationId, { model })
      await window.electronAPI.db.updateConversation(activeConversationId, { model })
    }
  }

  const handleReset = async () => {
    setSettings({ ...DEFAULTS })
    setLocalSystemPrompt(DEFAULTS.default_system_prompt)
    await window.electronAPI.db.saveSettings(DEFAULTS)
  }

  return (
    <div className="panel w-[260px] shrink-0 border-l border-r-0">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0">
        <Settings size={15} className="text-accent" />
        <span className="text-sm font-medium text-text">Paramètres</span>
        <button
          onClick={handleReset}
          className="ml-auto btn-ghost p-1"
          title="Réinitialiser"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
        {/* Model selector */}
        <div>
          <label className="text-xs text-text-muted font-medium block mb-2">Modèle actif</label>
          <select
            value={activeModel}
            onChange={(e) => handleModelChange(e.target.value)}
            className="input text-xs"
          >
            {models.length === 0 && <option value="">Aucun modèle installé</option>}
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* Temperature */}
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-xs text-text-muted font-medium">Température</label>
            <span className="text-xs text-accent font-mono">{temperature.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={temperature}
            onChange={(e) => {
              const v = parseFloat(e.target.value)
              setSetting('temperature', v)
              window.electronAPI.db.saveSettings({ temperature: v })
            }}
            className="w-full accent-accent cursor-pointer"
          />
          <div className="flex justify-between text-xs text-text-dim mt-1">
            <span>Précis</span>
            <span>Créatif</span>
          </div>
        </div>

        {/* Top-P */}
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-xs text-text-muted font-medium">Top-P</label>
            <span className="text-xs text-accent font-mono">{top_p.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={top_p}
            onChange={(e) => {
              const v = parseFloat(e.target.value)
              setSetting('top_p', v)
              window.electronAPI.db.saveSettings({ top_p: v })
            }}
            className="w-full accent-accent cursor-pointer"
          />
        </div>

        {/* Context length */}
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-xs text-text-muted font-medium">Context length</label>
            <span className="text-xs text-accent font-mono">{num_ctx.toLocaleString()}</span>
          </div>
          <input
            type="range"
            min="512"
            max="32768"
            step="512"
            value={num_ctx}
            onChange={(e) => {
              const v = parseInt(e.target.value)
              setSetting('num_ctx', v)
              window.electronAPI.db.saveSettings({ num_ctx: v })
            }}
            className="w-full accent-accent cursor-pointer"
          />
          <div className="flex justify-between text-xs text-text-dim mt-1">
            <span>512</span>
            <span>32k</span>
          </div>
        </div>

        {/* System prompt presets */}
        <div>
          <label className="text-xs text-text-muted font-medium block mb-2">Profil système</label>
          <div className="grid grid-cols-2 gap-1.5">
            {Object.entries(SYSTEM_PROMPTS).map(([name, prompt]) => (
              <button
                key={name}
                onClick={() => handleSystemPromptChange(prompt)}
                className={`text-xs py-1.5 px-2 rounded-md border transition-all ${
                  localSystemPrompt === prompt
                    ? 'border-accent text-accent bg-accent/10'
                    : 'border-border text-text-muted hover:border-text-dim hover:text-text'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* System prompt textarea */}
        <div>
          <label className="text-xs text-text-muted font-medium block mb-2">Prompt système</label>
          <textarea
            value={localSystemPrompt}
            onChange={(e) => setLocalSystemPrompt(e.target.value)}
            onBlur={(e) => handleSystemPromptChange(e.target.value)}
            className="textarea text-xs h-24"
            placeholder="Instructions système pour le modèle…"
          />
        </div>

        <div className="border-t border-border pt-4">
          <GpuMonitor />
        </div>
      </div>
    </div>
  )
}

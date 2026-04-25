import { create } from 'zustand'
import type { AppSettings } from '../types'

interface SettingsState extends AppSettings {
  loaded: boolean
  setSettings: (s: Partial<AppSettings>) => void
  setSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
}

export const useSettingsStore = create<SettingsState>((set) => ({
  temperature: 0.7,
  top_p: 0.9,
  num_ctx: 4096,
  default_system_prompt: 'Tu es un assistant IA expert, utile et précis.',
  active_model: '',
  loaded: false,

  setSettings: (s) => set({ ...s, loaded: true }),
  setSetting: (key, value) => set({ [key]: value }),
}))

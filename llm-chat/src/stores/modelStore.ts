import { create } from 'zustand'
import type { OllamaModel } from '../types'

interface ModelState {
  models: OllamaModel[]
  activeModel: string
  downloading: Record<string, { status: string; progress: number; total: number; completed: number }>

  setModels: (models: OllamaModel[]) => void
  setActiveModel: (name: string) => void
  setDownloadProgress: (
    name: string,
    data: { status: string; progress: number; total: number; completed: number } | null
  ) => void
}

export const useModelStore = create<ModelState>((set) => ({
  models: [],
  activeModel: '',
  downloading: {},

  setModels: (models) => set({ models }),
  setActiveModel: (activeModel) => set({ activeModel }),
  setDownloadProgress: (name, data) =>
    set((state) => {
      const downloading = { ...state.downloading }
      if (data === null) {
        delete downloading[name]
      } else {
        downloading[name] = data
      }
      return { downloading }
    }),
}))

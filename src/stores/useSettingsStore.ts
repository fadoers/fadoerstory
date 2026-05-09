import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { initLLMClient, llmClient } from '@/agent/llm'

export interface APISettings {
  provider: string
  apiKey: string
  baseUrl: string
  model: string
  temperature: number
  maxTokens: number
}

interface SettingsState {
  isOpen: boolean
  api: APISettings
  isConfigured: boolean

  setOpen: (open: boolean) => void
  updateAPI: (settings: Partial<APISettings>) => void
  saveAndConnect: () => Promise<boolean>
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      isOpen: false,
      api: {
        provider: 'deepseek',
        apiKey: '',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        temperature: 0.7,
        maxTokens: 4096,
      },
      isConfigured: false,

      setOpen: (open) => set({ isOpen: open }),

      updateAPI: (settings) =>
        set((s) => ({ api: { ...s.api, ...settings } })),

      saveAndConnect: async () => {
        const { api } = get()
        if (!api.apiKey.trim()) return false

        try {
          initLLMClient({
            provider: api.provider,
            apiKey: api.apiKey,
            baseUrl: api.baseUrl,
            model: api.model,
            temperature: api.temperature,
            maxTokens: api.maxTokens,
          })
          set({ isConfigured: true })
          return true
        } catch {
          return false
        }
      },
    }),
    {
      name: 'storycode-settings',
      partialize: (state) => ({
        api: state.api,
        isConfigured: state.isConfigured,
      }),
    }
  )
)

import { create } from 'zustand'
import type { Message, ToolCall, SessionMode } from '@/types'

interface ChatState {
  messages: Message[]
  inputText: string
  isStreaming: boolean
  isThinking: boolean
  activeTools: ToolCall[]
  mode: SessionMode
  referencedFiles: string[]
  activeSkills: string[]
  showSuggestionPanel: boolean
  suggestionType: 'command' | 'file' | 'skill' | null
  suggestionQuery: string

  setMessages: (messages: Message[]) => void
  addMessage: (message: Message) => void
  updateMessage: (id: string, updates: Partial<Message>) => void
  clearMessages: () => void
  setInputText: (text: string) => void
  setIsStreaming: (v: boolean) => void
  setIsThinking: (v: boolean) => void
  setActiveTools: (tools: ToolCall[]) => void
  updateToolCall: (id: string, updates: Partial<ToolCall>) => void
  setMode: (mode: SessionMode) => void
  addReferencedFile: (file: string) => void
  removeReferencedFile: (file: string) => void
  addActiveSkill: (skill: string) => void
  removeActiveSkill: (skill: string) => void
  setShowSuggestionPanel: (v: boolean) => void
  setSuggestionType: (type: 'command' | 'file' | 'skill' | null) => void
  setSuggestionQuery: (query: string) => void
  clearInput: () => void
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  inputText: '',
  isStreaming: false,
  isThinking: false,
  activeTools: [],
  mode: 'edit',
  referencedFiles: [],
  activeSkills: [],
  showSuggestionPanel: false,
  suggestionType: null,
  suggestionQuery: '',

  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  updateMessage: (id, updates) =>
    set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, ...updates } : m)) })),
  clearMessages: () => set({ messages: [] }),
  setInputText: (text) => set({ inputText: text }),
  setIsStreaming: (v) => set({ isStreaming: v }),
  setIsThinking: (v) => set({ isThinking: v }),
  setActiveTools: (tools) => set({ activeTools: tools }),
  updateToolCall: (id, updates) =>
    set((s) => ({ activeTools: s.activeTools.map((t) => (t.id === id ? { ...t, ...updates } : t)) })),
  setMode: (mode) => set({ mode }),
  addReferencedFile: (file) =>
    set((s) => ({ referencedFiles: s.referencedFiles.includes(file) ? s.referencedFiles : [...s.referencedFiles, file] })),
  removeReferencedFile: (file) =>
    set((s) => ({ referencedFiles: s.referencedFiles.filter((f) => f !== file) })),
  addActiveSkill: (skill) =>
    set((s) => ({ activeSkills: s.activeSkills.includes(skill) ? s.activeSkills : [...s.activeSkills, skill] })),
  removeActiveSkill: (skill) =>
    set((s) => ({ activeSkills: s.activeSkills.filter((sk) => sk !== skill) })),
  setShowSuggestionPanel: (v) => set({ showSuggestionPanel: v }),
  setSuggestionType: (type) => set({ suggestionType: type }),
  setSuggestionQuery: (query) => set({ suggestionQuery: query }),
  clearInput: () => set({ inputText: '', referencedFiles: [], activeSkills: [], showSuggestionPanel: false }),
}))

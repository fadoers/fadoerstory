import { create } from 'zustand'
import type { ProjectMemory, MemoryCategory } from '@/types'
import { persistence } from '@/services/persistence'
import { generateId } from '@/services/persistence'

interface MemoryState {
  memories: ProjectMemory[]
  isLoaded: boolean
  editingId: string | null

  setMemories: (memories: ProjectMemory[]) => void
  addMemory: (memory: ProjectMemory) => void
  updateMemory: (id: string, updates: Partial<ProjectMemory>) => void
  removeMemory: (id: string) => void
  getByCategory: (category: MemoryCategory) => ProjectMemory[]
  setLoaded: (v: boolean) => void
  setEditingId: (id: string | null) => void
}

export const useMemoryStore = create<MemoryState>((set, get) => ({
  memories: [],
  isLoaded: false,
  editingId: null,

  setMemories: (memories) => set({ memories }),
  addMemory: (memory) => set((s) => ({ memories: [...s.memories, memory] })),
  updateMemory: (id, updates) =>
    set((s) => ({
      memories: s.memories.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    })),
  removeMemory: (id) =>
    set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),
  getByCategory: (category) => get().memories.filter((m) => m.category === category && m.status === 'active'),
  setLoaded: (v) => set({ isLoaded: v }),
  setEditingId: (id) => set({ editingId: id }),
}))

// 便捷方法：添加记忆到 Store + 持久化
export async function saveMemory(
  projectId: string,
  category: MemoryCategory,
  key: string,
  content: string,
  structured: Record<string, unknown> = {},
  tags: string[] = [],
  sessionId?: string
): Promise<ProjectMemory> {
  const store = useMemoryStore.getState()
  const existing = store.memories.find((m) => m.key === key && m.category === category)
  const id = existing?.id || generateId()

  const memory: ProjectMemory = {
    id,
    projectId,
    category,
    key,
    value: { content, structured, tags, relatedMemories: [] },
    version: existing ? existing.version + 1 : 1,
    status: 'active',
    sourceSessionIds: existing
      ? [...existing.sourceSessionIds, sessionId].filter(Boolean) as string[]
      : [sessionId].filter(Boolean) as string[],
    confidence: 0.85,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  if (existing) {
    store.updateMemory(id, memory)
  } else {
    store.addMemory(memory)
  }

  // 持久化
  if (persistence.isAvailable()) {
    await persistence.upsertMemory(memory)
  }

  return memory
}

// 便捷方法：删除记忆
export async function removeMemory(id: string) {
  const store = useMemoryStore.getState()
  store.removeMemory(id)
  if (persistence.isAvailable()) {
    await persistence.deleteMemory(id)
  }
}

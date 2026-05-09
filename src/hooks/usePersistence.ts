import { useEffect, useRef } from 'react'
import { useSessionStore } from '@/stores/useSessionStore'
import { useChatStore } from '@/stores/useChatStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { persistence } from '@/services/persistence'
import { shouldExtractMemories, extractMemoriesFromConversation } from '@/agent/memory-extractor'
import { saveMemory } from '@/stores/useMemoryStore'
import type { Session, Message } from '@/types'

function debounce(fn: (...args: any[]) => void, delay: number) {
  let timer: ReturnType<typeof setTimeout>
  return (...args: any[]) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay) }
}

export function usePersistence() {
  const initialized = useRef(false)
  const loadedSessionId = useRef<string | null>(null)

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true

    const init = async () => {
      if (persistence.isAvailable()) {
        await loadFromDB()
      }
      // 无 DB 或无数据 → 提示创建项目
      const { project } = useProjectStore.getState()
      if (!project) {
        useProjectStore.getState().setWizardOpen(true)
      }
      useSessionStore.getState().setLoaded(true)

      try {
        const lastSessionId = localStorage.getItem('storycode-last-session')
        if (lastSessionId) useSessionStore.getState().setActiveSession(lastSessionId)
      } catch {}
    }
    init()
  }, [])

  const loadFromDB = async () => {
    try {
      const projects = await persistence.getProjects()
      if (projects.length > 0) {
        useProjectStore.getState().setProject(projects[0])
        const sessions = await persistence.getSessions(projects[0].id)
        if (sessions.length > 0) {
          useSessionStore.getState().setSessions(sessions)
          const activeId = sessions[0].id
          useSessionStore.getState().setActiveSession(activeId)
          useChatStore.getState().setMessages(await persistence.getMessages(activeId))
          loadedSessionId.current = activeId
        }
      }
      const memories = await persistence.getMemories(projects[0]?.id || '')
      if (memories.length > 0) useMemoryStore.getState().setMemories(memories)
    } catch (e) { console.error('加载数据失败:', e) }
  }

  // 消息持久化（流式防抖）
  useEffect(() => {
    if (!persistence.isAvailable()) return
    const debouncedUpdate = debounce((msg: Message) => {
      persistence.updateMessage(msg.id, msg.content, msg.toolCalls ? JSON.stringify(msg.toolCalls) : undefined).catch(console.error)
    }, 800)

    const unsub = useChatStore.subscribe((state, prev) => {
      state.messages.filter((m) => !prev.messages.find((pm) => pm.id === m.id)).forEach((m) => {
        persistence.addMessage(m).catch(console.error)
      })
      const changed = state.messages.filter((m) => {
        const pm = prev.messages.find((p) => p.id === m.id)
        return pm && (pm.content !== m.content || JSON.stringify(pm.toolCalls) !== JSON.stringify(m.toolCalls))
      })
      if (state.isStreaming) changed.forEach((m) => debouncedUpdate(m))
      else changed.forEach((m) => persistence.updateMessage(m.id, m.content, m.toolCalls ? JSON.stringify(m.toolCalls) : undefined).catch(console.error))
    })
    return () => unsub()
  }, [])

  // 会话持久化
  useEffect(() => {
    if (!persistence.isAvailable()) return
    const unsub = useSessionStore.subscribe((state, prev) => {
      state.sessions.filter((s) => !prev.sessions.find((ps) => ps.id === s.id)).forEach((s) => {
        persistence.createSession(s).catch(console.error)
      })
      prev.sessions.filter((ps) => !state.sessions.find((s) => s.id === ps.id)).forEach((s) => {
        persistence.deleteSession(s.id).catch(console.error)
      })
      state.sessions.filter((s) => {
        const ps = prev.sessions.find((p) => p.id === s.id)
        return ps && (ps.title !== s.title || ps.mode !== s.mode || ps.pinned !== s.pinned)
      }).forEach((s) => persistence.updateSession(s.id, { title: s.title, mode: s.mode, pinned: s.pinned }).catch(console.error))
    })
    return () => unsub()
  }, [])

  // 模式同步
  useEffect(() => {
    const unsub = useChatStore.subscribe((state, prev) => {
      if (state.mode === prev.mode) return
      const activeId = useSessionStore.getState().activeSessionId
      if (activeId) { useSessionStore.getState().updateSessionMode(activeId, state.mode); localStorage.setItem('storycode-last-session', activeId) }
    })
    return () => unsub()
  }, [])

  // 自动标题
  useEffect(() => {
    const unsub = useChatStore.subscribe((state, prev) => {
      if (state.messages.length === 2 && prev.messages.length <= 1) {
        const firstUserMsg = state.messages.find((m) => m.role === 'user')
        if (firstUserMsg) {
          const title = firstUserMsg.content.replace(/\n/g, ' ').slice(0, 30)
          const activeId = useSessionStore.getState().activeSessionId
          if (activeId) useSessionStore.getState().updateSession(activeId, { title })
        }
      }
    })
    return () => unsub()
  }, [])

  // 记忆自动提取
  useEffect(() => {
    let lastExtractionCount = 0; let extracting = false
    const unsub = useChatStore.subscribe(async (state) => {
      if (extracting || !shouldExtractMemories(state.messages.length, lastExtractionCount)) return
      if (!useSettingsStore.getState().isConfigured) return
      extracting = true; lastExtractionCount = state.messages.length
      try {
        const msgs = state.messages.slice(-20).map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
        const existingKeys = useMemoryStore.getState().memories.map((m) => m.key)
        const extracted = await extractMemoriesFromConversation(msgs, existingKeys)
        const projectId = useProjectStore.getState().project?.id || 'project-demo'
        for (const mem of extracted) {
          if (mem.action === 'create' || mem.action === 'update') {
            await saveMemory(projectId, mem.category, mem.key, mem.content, mem.structured, mem.tags, useSessionStore.getState().activeSessionId || undefined)
          }
        }
      } catch {} finally { extracting = false }
    })
    return () => unsub()
  }, [])

  // 会话切换
  useEffect(() => {
    const unsub = useSessionStore.subscribe(async (state, prev) => {
      const newId = state.activeSessionId
      if (!newId || newId === prev.activeSessionId || newId === loadedSessionId.current) return
      const newSession = state.sessions.find((s) => s.id === newId)
      if (newSession) useChatStore.getState().setMode(newSession.mode)
      try {
        if (persistence.isAvailable()) useChatStore.getState().setMessages(await persistence.getMessages(newId))
        else useChatStore.getState().setMessages([])
        loadedSessionId.current = newId
      } catch { useChatStore.getState().setMessages([]) }
    })
    return () => unsub()
  }, [])
}

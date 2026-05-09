import { create } from 'zustand'
import type { Session, SessionMode } from '@/types'

interface SessionState {
  sessions: Session[]
  activeSessionId: string | null
  isSidebarCollapsed: boolean
  isLoaded: boolean

  setSessions: (sessions: Session[]) => void
  addSession: (session: Session) => void
  removeSession: (id: string) => void
  setActiveSession: (id: string | null) => void
  toggleSidebar: () => void
  updateSessionMode: (id: string, mode: SessionMode) => void
  updateSession: (id: string, updates: Partial<Session>) => void
  setLoaded: (v: boolean) => void
}

export const useSessionStore = create<SessionState>((set) => ({
  sessions: [],
  activeSessionId: null,
  isSidebarCollapsed: false,
  isLoaded: false,

  setSessions: (sessions) => set({ sessions }),
  addSession: (session) => set((s) => ({ sessions: [session, ...s.sessions] })),
  removeSession: (id) =>
    set((s) => ({
      sessions: s.sessions.filter((ses) => ses.id !== id),
      activeSessionId: s.activeSessionId === id ? null : s.activeSessionId,
    })),
  setActiveSession: (id) => set({ activeSessionId: id }),
  toggleSidebar: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),
  updateSessionMode: (id, mode) =>
    set((s) => ({
      sessions: s.sessions.map((ses) =>
        ses.id === id ? { ...ses, mode } : ses
      ),
    })),
  updateSession: (id, updates) =>
    set((s) => ({
      sessions: s.sessions.map((ses) =>
        ses.id === id ? { ...ses, ...updates } : ses
      ),
    })),
  setLoaded: (v) => set({ isLoaded: v }),
}))

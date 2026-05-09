// ============================================================
// 数据持久化服务 - 连接 Zustand Store 与 SQLite/Electron IPC
// ============================================================

import type { Message, Session, ProjectConfig, ProjectMemory } from '@/types'

// 生成 UUID
function generateId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

class PersistenceService {
  private get db() {
    return window.electronAPI?.db
  }

  private get memory() {
    return window.electronAPI?.memory
  }

  isAvailable(): boolean {
    return !!this.db
  }

  // --- Sessions ---

  async getSessions(projectId: string): Promise<Session[]> {
    if (!this.db) return []
    const rows = await this.db.getSessions(projectId)
    return rows.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      mode: r.mode,
      status: r.status,
      messageCount: r.message_count,
      tokenUsage: typeof r.token_usage === 'string' ? JSON.parse(r.token_usage) : r.token_usage,
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : (r.tags || []),
      pinned: !!r.pinned,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
  }

  async createSession(session: Omit<Session, 'messageCount' | 'tokenUsage' | 'tags' | 'createdAt' | 'updatedAt' | 'status'>): Promise<Session | null> {
    if (!this.db) return null
    const row = await this.db.createSession({
      id: session.id,
      project_id: session.projectId,
      title: session.title,
      mode: session.mode,
    })
    if (!row) return null
    return {
      id: row.id,
      projectId: row.project_id,
      title: row.title,
      mode: row.mode,
      status: row.status,
      messageCount: 0,
      tokenUsage: { input: 0, output: 0, total: 0 },
      tags: [],
      pinned: false,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  async updateSession(id: string, updates: Partial<Session>) {
    if (!this.db) return
    const dbUpdates: Record<string, unknown> = {}
    if (updates.title !== undefined) dbUpdates.title = updates.title
    if (updates.mode !== undefined) dbUpdates.mode = updates.mode
    if (updates.pinned !== undefined) dbUpdates.pinned = updates.pinned ? 1 : 0
    if (updates.tags !== undefined) dbUpdates.tags = JSON.stringify(updates.tags)
    if (Object.keys(dbUpdates).length > 0) {
      await this.db.updateSession(id, dbUpdates)
    }
  }

  async deleteSession(id: string) {
    if (!this.db) return
    await this.db.deleteSession(id)
  }

  // --- Messages ---

  async getMessages(sessionId: string): Promise<Message[]> {
    if (!this.db) return []
    const rows = await this.db.getMessages(sessionId, 500)
    return rows.map((r: any) => ({
      id: r.id,
      sessionId: r.session_id,
      role: r.role,
      content: r.content,
      toolCalls: typeof r.tool_calls === 'string' ? JSON.parse(r.tool_calls) : (r.tool_calls || undefined),
      toolCallId: r.tool_call_id,
      tokenCount: r.token_count,
      createdAt: r.created_at,
    }))
  }

  async addMessage(message: Message) {
    if (!this.db) return
    await this.db.addMessage({
      id: message.id,
      session_id: message.sessionId,
      role: message.role,
      content: message.content,
      tool_calls: message.toolCalls ? JSON.stringify(message.toolCalls) : undefined,
      tool_call_id: message.toolCallId,
      token_count: message.tokenCount,
    })
  }

  async updateMessage(id: string, content: string, toolCalls?: string) {
    if (!this.db) return
    await this.db.updateMessage(id, content, toolCalls)
  }

  // --- Projects ---

  async getProjects(): Promise<ProjectConfig[]> {
    if (!this.db) return []
    const rows = await this.db.getProjects()
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      synopsis: r.synopsis || '',
      targetAudience: r.target_audience || '',
      targetWords: r.target_words || 0,
      currentWords: r.current_words || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
  }

  async createProject(project: Omit<ProjectConfig, 'currentWords' | 'createdAt' | 'updatedAt'>) {
    if (!this.db) return
    await this.db.createProject({
      id: project.id,
      name: project.name,
      type: project.type,
      synopsis: project.synopsis,
      target_audience: project.targetAudience,
      target_words: project.targetWords,
    })
  }

  // --- Memories ---

  async getMemories(projectId: string): Promise<ProjectMemory[]> {
    if (!this.memory) return []
    const rows = await this.memory.getAll(projectId)
    return rows.map((r: any) => ({
      id: r.id,
      projectId: r.project_id,
      category: r.category,
      key: r.key,
      value: typeof r.value === 'string' ? JSON.parse(r.value) : r.value,
      version: r.version,
      status: r.status,
      sourceSessionIds: typeof r.source_session_ids === 'string' ? JSON.parse(r.source_session_ids) : (r.source_session_ids || []),
      confidence: r.confidence,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
  }

  async upsertMemory(memory: ProjectMemory) {
    if (!this.memory) return
    await this.memory.upsert({
      id: memory.id,
      project_id: memory.projectId,
      category: memory.category,
      key: memory.key,
      value: JSON.stringify(memory.value),
      confidence: memory.confidence,
      source_session_id: memory.sourceSessionIds[memory.sourceSessionIds.length - 1],
    })
  }

  async deleteMemory(id: string) {
    if (!this.memory) return
    await this.memory.delete(id)
  }
}

export const persistence = new PersistenceService()
export { generateId }

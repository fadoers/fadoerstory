import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'

let db: Database.Database

export function initDatabase() {
  try {
    const dbPath = path.join(app.getPath('userData'), 'storycode.db')
    db = new Database(dbPath)

    // 启用 WAL 模式
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')

    // 创建表
    db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT,
      mode TEXT DEFAULT 'explore',
      status TEXT DEFAULT 'active',
      message_count INTEGER DEFAULT 0,
      token_usage TEXT DEFAULT '{"input":0,"output":0,"total":0}',
      tags TEXT DEFAULT '[]',
      pinned INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      tool_calls TEXT,
      tool_call_id TEXT,
      token_count INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_memories (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      category TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      version INTEGER DEFAULT 1,
      status TEXT DEFAULT 'active',
      source_session_ids TEXT DEFAULT '[]',
      confidence REAL DEFAULT 0.5,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT,
      synopsis TEXT,
      target_audience TEXT,
      target_words INTEGER DEFAULT 0,
      current_words INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project_id);
    CREATE INDEX IF NOT EXISTS idx_memories_project ON project_memories(project_id);
  `)

    return db
  } catch (e) {
    console.error('数据库初始化失败:', e)
    return undefined as any
  }
}

// --- Sessions ---

export function getAllSessions(projectId: string) {
  const rows = db
    .prepare('SELECT * FROM sessions WHERE project_id = ? AND status != ? ORDER BY updated_at DESC')
    .all(projectId, 'deleted')
  return rows.map(deserializeSession)
}

export function getSession(id: string) {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
  return row ? deserializeSession(row) : null
}

export function createSession(session: {
  id: string
  project_id: string
  title: string
  mode: string
}) {
  db.prepare(
    'INSERT INTO sessions (id, project_id, title, mode) VALUES (?, ?, ?, ?)'
  ).run(session.id, session.project_id, session.title, session.mode)
  return getSession(session.id)
}

export function updateSession(id: string, updates: Record<string, unknown>) {
  const fields = Object.keys(updates)
    .map((k) => `${k} = ?`)
    .join(', ')
  const values = Object.values(updates)
  db.prepare(`UPDATE sessions SET ${fields}, updated_at = datetime('now') WHERE id = ?`).run(
    ...values,
    id
  )
  return getSession(id)
}

export function deleteSession(id: string) {
  db.prepare("UPDATE sessions SET status = 'deleted', updated_at = datetime('now') WHERE id = ?").run(id)
}

export function archiveSession(id: string) {
  db.prepare("UPDATE sessions SET status = 'archived', updated_at = datetime('now') WHERE id = ?").run(id)
}

// --- Messages ---

export function getSessionMessages(sessionId: string, limit = 100, offset = 0) {
  const rows = db
    .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?')
    .all(sessionId, limit, offset)
  return rows.map(deserializeMessage)
}

export function addMessage(message: {
  id: string
  session_id: string
  role: string
  content: string
  tool_calls?: string
  tool_call_id?: string
  token_count?: number
}) {
  db.prepare(
    'INSERT INTO messages (id, session_id, role, content, tool_calls, tool_call_id, token_count) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    message.id,
    message.session_id,
    message.role,
    message.content,
    message.tool_calls || null,
    message.tool_call_id || null,
    message.token_count || null
  )
  // 更新会话消息计数
  db.prepare(
    "UPDATE sessions SET message_count = (SELECT COUNT(*) FROM messages WHERE session_id = ?), updated_at = datetime('now') WHERE id = ?"
  ).run(message.session_id, message.session_id)
}

export function updateMessageContent(id: string, content: string, toolCalls?: string) {
  db.prepare('UPDATE messages SET content = ?, tool_calls = ? WHERE id = ?').run(
    content,
    toolCalls || null,
    id
  )
}

export function getRecentMessages(sessionId: string, count: number) {
  const rows = db
    .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(sessionId, count)
  return rows.reverse().map(deserializeMessage)
}

// --- Projects ---

export function getAllProjects() {
  const rows = db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all()
  return rows.map(deserializeProject)
}

export function createProject(project: {
  id: string
  name: string
  type?: string
  synopsis?: string
  target_audience?: string
  target_words?: number
}) {
  db.prepare(
    'INSERT INTO projects (id, name, type, synopsis, target_audience, target_words) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(project.id, project.name, project.type || null, project.synopsis || null, project.target_audience || null, project.target_words || 0)
}

// --- Project Memories ---

export function getAllMemories(projectId: string) {
  const rows = db.prepare('SELECT * FROM project_memories WHERE project_id = ? AND status != ? ORDER BY updated_at DESC').all(projectId, 'deprecated')
  return rows.map(deserializeMemory)
}

export function getMemoriesByCategory(projectId: string, category: string) {
  const rows = db.prepare('SELECT * FROM project_memories WHERE project_id = ? AND category = ? AND status = ? ORDER BY updated_at DESC').all(projectId, category, 'active')
  return rows.map(deserializeMemory)
}

export function getMemory(id: string) {
  const row = db.prepare('SELECT * FROM project_memories WHERE id = ?').get(id)
  return row ? deserializeMemory(row) : null
}

export function upsertMemory(memory: {
  id: string
  project_id: string
  category: string
  key: string
  value: string
  confidence?: number
  source_session_id?: string
}) {
  const existing = db.prepare('SELECT * FROM project_memories WHERE project_id = ? AND category = ? AND key = ?').get(memory.project_id, memory.category, memory.key) as any

  if (existing) {
    // 保存旧版本
    db.prepare('INSERT INTO memory_versions (id, memory_id, version, value, source_session_id) VALUES (?, ?, ?, ?, ?)').run(
      `memver-${Date.now()}`, existing.id, existing.version, existing.value, existing.source_session_ids
    )
    // 更新
    db.prepare(
      `UPDATE project_memories SET value = ?, version = version + 1, confidence = ?, source_session_ids = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(memory.value, memory.confidence ?? 0.8, memory.source_session_id ? JSON.stringify([memory.source_session_id]) : existing.source_session_ids, existing.id)
    return getMemory(existing.id)
  } else {
    db.prepare(
      'INSERT INTO project_memories (id, project_id, category, key, value, confidence, source_session_ids) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(memory.id, memory.project_id, memory.category, memory.key, memory.value, memory.confidence ?? 0.8, memory.source_session_id ? JSON.stringify([memory.source_session_id]) : '[]')
    return getMemory(memory.id)
  }
}

export function updateMemoryStatus(id: string, status: string) {
  db.prepare("UPDATE project_memories SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id)
}

export function deleteMemory(id: string) {
  db.prepare("UPDATE project_memories SET status = 'deprecated', updated_at = datetime('now') WHERE id = ?").run(id)
}

export function getMemoryVersions(memoryId: string) {
  const rows = db.prepare('SELECT * FROM memory_versions WHERE memory_id = ? ORDER BY version DESC').all(memoryId)
  return rows
}

function deserializeMemory(row: any) {
  return {
    ...row,
    value: typeof row.value === 'string' ? JSON.parse(row.value) : row.value,
    source_session_ids: typeof row.source_session_ids === 'string' ? JSON.parse(row.source_session_ids) : (row.source_session_ids || []),
    project_id: row.project_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

// --- Serialization helpers ---

function deserializeSession(row: any) {
  return {
    ...row,
    tags: JSON.parse(row.tags || '[]'),
    token_usage: JSON.parse(row.token_usage || '{"input":0,"output":0,"total":0}'),
    pinned: !!row.pinned,
  }
}

function deserializeMessage(row: any) {
  return {
    ...row,
    tool_calls: row.tool_calls ? JSON.parse(row.tool_calls) : null,
    session_id: row.session_id,
    tool_call_id: row.tool_call_id,
    token_count: row.token_count,
    created_at: row.created_at,
  }
}

function deserializeProject(row: any) {
  return {
    ...row,
    synopsis: row.synopsis || '',
    target_audience: row.target_audience || '',
  }
}

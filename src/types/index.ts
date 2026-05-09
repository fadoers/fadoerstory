// ============================================================
// StoryCode 核心类型定义
// ============================================================

// --- 会话相关 ---

export type SessionMode = 'plan' | 'explore' | 'edit'
export type SessionStatus = 'active' | 'archived' | 'deleted'

export interface Session {
  id: string
  projectId: string
  title: string
  mode: SessionMode
  status: SessionStatus
  messageCount: number
  tokenUsage: TokenUsage
  tags: string[]
  createdAt: string
  updatedAt: string
  pinned: boolean
}

export interface TokenUsage {
  input: number
  output: number
  total: number
}

// --- 消息相关 ---

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool'

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
  result?: ToolResult
  status: 'pending' | 'running' | 'done' | 'error'
}

export interface ToolResult {
  success: boolean
  data?: unknown
  error?: string
  metadata?: {
    duration: number
    tokensUsed?: number
  }
}

export interface Message {
  id: string
  sessionId: string
  role: MessageRole
  content: string
  toolCalls?: ToolCall[]
  toolCallId?: string
  tokenCount?: number
  createdAt: string
  metadata?: Record<string, unknown>
}

// --- 项目相关 ---

export type NovelType = '玄幻' | '都市' | '科幻' | '历史' | '悬疑' | '言情' | '仙侠' | '游戏' | '轻小说' | '其他'

export interface ProjectConfig {
  id: string
  name: string
  type: NovelType
  synopsis: string
  targetAudience: '男频' | '女频' | '全年龄'
  targetWords: number
  currentWords: number
  createdAt: string
  updatedAt: string
}

// --- 项目记忆 ---

export type MemoryCategory = 'character' | 'worldview' | 'plot' | 'foreshadowing' | 'timeline' | 'style'
export type MemoryStatus = 'active' | 'conflicted' | 'deprecated'

export interface ProjectMemory {
  id: string
  projectId: string
  category: MemoryCategory
  key: string
  value: MemoryValue
  version: number
  status: MemoryStatus
  sourceSessionIds: string[]
  confidence: number
  createdAt: string
  updatedAt: string
}

export interface MemoryValue {
  content: string
  structured: Record<string, unknown>
  tags: string[]
  relatedMemories: string[]
}

// --- 小说内容 ---

export interface ChapterInfo {
  id: string
  projectId: string
  title: string
  volumeId?: string
  order: number
  wordCount: number
  status: 'planned' | 'drafting' | 'completed' | 'revised'
  path: string
  createdAt: string
  updatedAt: string
}

export interface VolumeInfo {
  id: string
  projectId: string
  title: string
  order: number
  chapters: ChapterInfo[]
}

// --- 任务系统 ---

export type TaskStatus = 'pending' | 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high' | 'critical'

export interface Task {
  id: string
  sessionId: string
  projectId: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  mode: SessionMode
  dependencies: string[]
  progress: TaskProgress
  createdAt: string
}

export interface TaskProgress {
  percentage: number
  currentStep: string
  completedSteps: number
  totalSteps: number
}

// --- 技能 ---

export interface SkillDefinition {
  name: string
  displayName: string
  description: string
  version: string
  triggers: {
    commands: string[]
    keywords: string[]
  }
  parameters: Record<string, SkillParameter>
  category: string
  tags: string[]
  icon?: string
}

export interface SkillParameter {
  type: 'string' | 'number' | 'boolean' | 'enum'
  description: string
  required: boolean
  default?: unknown
  enum?: string[]
}

// --- Agent ---

export interface LLMConfig {
  provider: string
  model: string
  apiKey: string
  baseUrl?: string
  maxTokens?: number
  temperature?: number
}

// --- 搜索 ---

export interface SearchMatch {
  file: string
  line: number
  column: number
  lineContent: string
  matchStart: number
  matchEnd: number
}

// --- UI ---

export interface SuggestionItem {
  id: string
  label: string
  description: string
  type: 'command' | 'file' | 'skill'
  icon?: string
}

export interface ChatInputState {
  text: string
  commands: string[]
  files: string[]
  skills: string[]
}

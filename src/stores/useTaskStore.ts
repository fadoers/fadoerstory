import { create } from 'zustand'
import type { SessionMode } from '@/types'
import { generateId } from '@/services/persistence'

export type TaskStatus = 'pending' | 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high' | 'critical'

export interface Task {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  mode: SessionMode
  dependencies: string[]
  skillId?: string
  progress: number
  currentStep: string
  result?: string
  error?: string
  createdAt: string
  startedAt?: string
  completedAt?: string
}

export interface TaskTemplate {
  name: string
  description: string
  tasks: Pick<Task, 'title' | 'description' | 'mode' | 'priority' | 'dependencies' | 'skillId'>[]
}

interface TaskState {
  tasks: Task[]
  isRunning: boolean
  panelOpen: boolean

  setTasks: (tasks: Task[]) => void
  addTask: (task: Task) => void
  updateTask: (id: string, updates: Partial<Task>) => void
  removeTask: (id: string) => void
  clearCompleted: () => void
  setIsRunning: (v: boolean) => void
  togglePanel: () => void
}

export const useTaskStore = create<TaskState>((set) => ({
  tasks: [],
  isRunning: false,
  panelOpen: false,

  setTasks: (tasks) => set({ tasks }),
  addTask: (task) => set((s) => ({ tasks: [...s.tasks, task] })),
  updateTask: (id, updates) =>
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
  clearCompleted: () =>
    set((s) => ({ tasks: s.tasks.filter((t) => t.status !== 'completed') })),
  setIsRunning: (v) => set({ isRunning: v }),
  togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
}))

// 预设任务模板
export const taskTemplates: TaskTemplate[] = [
  {
    name: '新章节发布前检查',
    description: '发布前的全套检查流程',
    tasks: [
      { title: '错别字检查', description: '使用 proofread 技能检查全文', mode: 'edit', priority: 'high', dependencies: [], skillId: 'proofread' },
      { title: '人物一致性检查', description: '检查人物行为是否符合设定', mode: 'explore', priority: 'high', dependencies: [], skillId: 'chapter_review' },
      { title: '伏笔标注', description: '标注本章新埋和回收的伏笔', mode: 'explore', priority: 'normal', dependencies: [], skillId: undefined },
      { title: '章节摘要生成', description: '生成本章内容摘要', mode: 'plan', priority: 'low', dependencies: ['task-1'], skillId: undefined },
      { title: '钩子优化', description: '优化章节开头和结尾的钩子', mode: 'edit', priority: 'normal', dependencies: ['task-1'], skillId: 'hook_design' },
    ],
  },
  {
    name: '新建角色',
    description: '从零设计一个角色',
    tasks: [
      { title: '角色基础设定', description: '设计外貌、性格、背景', mode: 'explore', priority: 'high', dependencies: [], skillId: 'character_design' },
      { title: '角色弧线设计', description: '设计角色成长轨迹', mode: 'plan', priority: 'high', dependencies: ['task-1'], skillId: undefined },
      { title: '对话风格定义', description: '确定角色说话方式', mode: 'explore', priority: 'normal', dependencies: ['task-1'], skillId: 'dialogue_polish' },
      { title: '与其他角色关系', description: '梳理角色关系网络', mode: 'explore', priority: 'normal', dependencies: ['task-1', 'task-2'], skillId: undefined },
    ],
  },
  {
    name: '全文润色',
    description: '深度润色指定章节',
    tasks: [
      { title: '风格分析', description: '分析当前文本风格特征', mode: 'explore', priority: 'high', dependencies: [], skillId: undefined },
      { title: '句式优化', description: '长短句搭配和重复消除', mode: 'edit', priority: 'high', dependencies: ['task-1'], skillId: 'style_polish' },
      { title: '对话润色', description: '增强角色辨识度', mode: 'edit', priority: 'normal', dependencies: ['task-1'], skillId: 'dialogue_polish' },
      { title: '节奏调整', description: '优化信息密度和段落节奏', mode: 'edit', priority: 'normal', dependencies: ['task-2', 'task-3'], skillId: undefined },
    ],
  },
]

// 用 LLM 拆分用户需求为子任务
export function buildTaskSplitPrompt(userRequest: string): string {
  return `你是一个任务拆分助手。请将以下创作需求拆分为可并行的子任务。

用户需求：${userRequest}

请输出 JSON 格式的任务列表：
{
  "tasks": [
    {
      "title": "任务标题",
      "description": "任务描述",
      "mode": "plan|explore|edit",
      "priority": "low|normal|high|critical",
      "dependencies": ["task-id-1"],  // 依赖的任务在数组中的索引
      "skillId": "可选的技能ID"
    }
  ],
  "estimatedTotalDuration": 180  // 预估秒数
}

注意：
1. 将复杂任务拆分为 2-5 个独立子任务
2. 标记子任务之间的依赖关系
3. 标记哪些子任务可以并行执行
4. 为每个任务分配合适的模式`
}

// ============================================================
// 任务执行引擎 - 依赖解析、并行执行、子 Agent
// ============================================================

import { useTaskStore, type Task, type TaskStatus, buildTaskSplitPrompt } from '@/stores/useTaskStore'
import { useChatStore } from '@/stores/useChatStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useSkillStore } from '@/stores/useSkillStore'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { agentRuntime } from './runtime'
import { llmClient } from './llm'
import type { LLMMessage } from './llm'
import { generateId } from '@/services/persistence'

// 拓扑排序
function topologicalSort(tasks: Task[]): string[][] {
  const taskMap = new Map(tasks.map((t) => [t.id, t]))
  const inDegree = new Map(tasks.map((t) => [t.id, 0]))
  const dependents = new Map(tasks.map((t) => [t.id, [] as string[]]))

  for (const task of tasks) {
    for (const depId of task.dependencies) {
      if (taskMap.has(depId)) {
        inDegree.set(task.id, (inDegree.get(task.id) || 0) + 1)
        dependents.get(depId)?.push(task.id)
      }
    }
  }

  const groups: string[][] = []
  const queue = tasks.filter((t) => inDegree.get(t.id) === 0)

  while (queue.length > 0) {
    const group: string[] = []
    // 同一批次：所有入度为0的任务
    const batch = [...queue]
    queue.length = 0

    for (const task of batch) {
      group.push(task.id)
      for (const depId of dependents.get(task.id) || []) {
        const newDegree = (inDegree.get(depId) || 1) - 1
        inDegree.set(depId, newDegree)
        if (newDegree === 0) {
          queue.push(taskMap.get(depId)!)
        }
      }
    }
    groups.push(group)
  }

  return groups
}

// 执行单个任务（子 Agent）
async function executeSingleTask(task: Task, signal: AbortSignal): Promise<string> {
  const messages: LLMMessage[] = [{
    role: 'system',
    content: `你是一个小说创作子任务执行助手。

当前任务：${task.title}
任务描述：${task.description}
工作模式：${task.mode === 'plan' ? '规划' : task.mode === 'explore' ? '探索' : '编辑'}

请专注于当前任务，完成后输出结果。`,
  }]

  // 注入技能 prompt
  const skillPrompt = task.skillId ? useSkillStore.getState().getSkillPrompt(task.skillId) : ''
  if (skillPrompt) {
    messages[0].content += '\n\n' + skillPrompt
  }

  // 注入相关记忆
  const memories = useMemoryStore.getState().memories.filter((m) => m.status === 'active')
  if (memories.length > 0) {
    const memoryText = memories.map((m) => `[${m.category}] ${m.key}: ${m.value.content.slice(0, 150)}`).join('\n')
    messages[0].content += `\n\n## 项目记忆\n${memoryText}`
  }

  messages.push({ role: 'user', content: `请执行任务：${task.description}` })

  let fullResponse = ''

  for await (const chunk of agentRuntime.run(task.description, {
    mode: task.mode,
    conversationHistory: [],
  }, signal)) {
    if (chunk.type === 'text') {
      fullResponse += chunk.content
    }
    if (chunk.type === 'error') {
      throw new Error(chunk.error)
    }
  }

  return fullResponse || '任务已完成'
}

// 主执行函数
export async function executeTaskGraph(tasks: Task[], signal?: AbortSignal) {
  const controller = signal ? new AbortController() : new AbortController()
  if (signal) {
    signal.addEventListener('abort', () => controller.abort())
  }

  const store = useTaskStore.getState()
  store.setIsRunning(true)

  // 排序
  const groups = topologicalSort(tasks)
  const results = new Map<string, string>()

  try {
    for (const group of groups) {
      if (controller.signal.aborted) break

      // 并行执行同组任务
      const promises = group.map(async (taskId) => {
        const task = tasks.find((t) => t.id === taskId)!
        if (task.status === 'cancelled') return

        store.updateTask(taskId, { status: 'running', startedAt: new Date().toISOString(), currentStep: '执行中...', progress: 0 })

        try {
          // 短暂延迟模拟进度
          store.updateTask(taskId, { progress: 20, currentStep: '分析上下文...' })
          await delay(300)

          store.updateTask(taskId, { progress: 50, currentStep: '执行任务...' })
          const result = await executeSingleTask(task, controller.signal)

          store.updateTask(taskId, {
            status: 'completed',
            progress: 100,
            currentStep: '完成',
            result: result.slice(0, 500),
            completedAt: new Date().toISOString(),
          })
          results.set(taskId, result)
        } catch (e) {
          store.updateTask(taskId, {
            status: 'failed',
            error: (e as Error).message,
            currentStep: '失败',
          })
        }
      })

      await Promise.all(promises)
    }
  } finally {
    store.setIsRunning(false)
  }

  return results
}

// 从用户需求创建任务图
export function createTasksFromUserRequest(userRequest: string, tasks: Task[]): Task[] {
  // 简单拆分：按句号拆分，每个句子是一个子任务
  const sentences = userRequest.split(/[。！？\n]/).filter((s) => s.trim().length > 5)

  if (sentences.length <= 1) {
    // 单个任务
    return [{
      id: generateId(),
      title: userRequest.slice(0, 30),
      description: userRequest,
      status: 'pending',
      priority: 'normal',
      mode: 'edit' as const,
      dependencies: [],
      progress: 0,
      currentStep: '',
      createdAt: new Date().toISOString(),
    }]
  }

  return sentences.map((sentence, i) => ({
    id: `task-${i}-${Date.now()}`,
    title: sentence.trim().slice(0, 30) + (sentence.length > 30 ? '...' : ''),
    description: sentence.trim(),
    status: 'pending' as TaskStatus,
    priority: 'normal' as const,
    mode: 'edit' as const,
    dependencies: i > 0 ? [`task-${i - 1}-${Date.now()}`] : [],
    progress: 0,
    currentStep: '',
    createdAt: new Date().toISOString(),
  }))
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ============================================================
// 自动规划 + 流式执行（核心闭环）
// ============================================================

export type PlanProgress = {
  type: 'plan_created' | 'task_started' | 'task_progress' | 'task_completed' | 'task_failed' | 'all_done'
  taskId?: string
  taskTitle?: string
  message?: string
  tasks?: Task[]
}

// 用 LLM 自动拆分用户需求为任务图
export async function autoPlanTasks(userRequest: string): Promise<{ tasks: Task[]; planMessage: string }> {

  const systemMsg: LLMMessage = {
    role: 'system',
    content: buildTaskSplitPrompt(userRequest),
  }

  const userMsg: LLMMessage = { role: 'user', content: userRequest }

  try {
    let response = ''
    for await (const chunk of llmClient.chat([systemMsg, userMsg], { maxTokens: 1500, temperature: 0.3 })) {
      if (chunk.type === 'text' && chunk.content) response += chunk.content
    }

    const jsonMatch = response.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return fallbackSplit(userRequest)

    const parsed = JSON.parse(jsonMatch[0])
    const tasks: Task[] = (parsed.tasks || []).map((t: any, i: number) => ({
      id: `task-${i}-${Date.now()}`,
      title: t.title || `子任务 ${i + 1}`,
      description: t.description || '',
      status: 'pending' as const,
      priority: t.priority || 'normal',
      mode: t.mode || 'edit',
      dependencies: (t.dependencies || []).map((di: number) => `task-${di}-${Date.now()}`),
      skillId: t.skillId || undefined,
      progress: 0,
      currentStep: '',
      createdAt: new Date().toISOString(),
    }))

    const depsText = tasks
      .filter((t) => t.dependencies.length > 0)
      .map((t) => `  ├─ "${t.title}" 依赖: ${t.dependencies.map((di) => tasks.find((st) => st.id === di)?.title || di).join(', ')}`)
      .join('\n')

    const planMessage = `📋 **任务计划**：将你的需求拆分为 ${tasks.length} 个子任务

${tasks.map((t, i) => `${i + 1}. ${t.title} (${t.mode === 'plan' ? '规划' : t.mode === 'explore' ? '探索' : '编辑'})`).join('\n')}
${depsText ? '\n**依赖关系**：\n' + depsText : ''}
---
正在自动执行...`

    return { tasks, planMessage }
  } catch {
    return fallbackSplit(userRequest)
  }
}

function fallbackSplit(userRequest: string): { tasks: Task[]; planMessage: string } {
  const tasks = createTasksFromUserRequest(userRequest, [])
  return { tasks, planMessage: `📋 已拆分为 ${tasks.length} 个子任务，开始执行...` }
}

// 流式执行任务，每一步通过 callback 返回进度
export async function* executeWithProgress(
  tasks: Task[],
  signal?: AbortSignal
): AsyncGenerator<PlanProgress, string, unknown> {
  const controller = signal ? new AbortController() : new AbortController()
  if (signal) signal.addEventListener('abort', () => controller.abort())

  const store = useTaskStore.getState()
  store.setIsRunning(true)
  store.setTasks(tasks)

  yield { type: 'plan_created', tasks, message: `已创建 ${tasks.length} 个任务` }

  const groups = topologicalSort(tasks)
  const results: string[] = []

  try {
    for (let gi = 0; gi < groups.length; gi++) {
      const group = groups[gi]
      if (controller.signal.aborted) break

      const groupTasks = group
        .map((tid) => tasks.find((t) => t.id === tid)!)
        .filter(Boolean)

      for (const task of groupTasks) {
        yield { type: 'task_started', taskId: task.id, taskTitle: task.title, message: `▶ ${task.title}` }

        store.updateTask(task.id, { status: 'running', startedAt: new Date().toISOString(), currentStep: '分析中...', progress: 10 })

        try {
          await delay(200)

          if (!useSettingsStore.getState().isConfigured) {
            // 无 API 配置：模拟执行
            store.updateTask(task.id, { status: 'completed', progress: 100, currentStep: '完成', completedAt: new Date().toISOString(),
              result: `[模拟] "${task.title}" 已执行完成。配置 API 后可获得真实结果。` })
            results.push(`✅ ${task.title}: 完成（模拟）`)
            yield { type: 'task_completed', taskId: task.id, taskTitle: task.title, message: `✅ ${task.title}` }
            continue
          }

          // 真实执行
          store.updateTask(task.id, { progress: 30, currentStep: '提取上下文...' })
          yield { type: 'task_progress', taskId: task.id, taskTitle: task.title, message: `${task.title}: 提取上下文...` }

          await delay(200)
          store.updateTask(task.id, { progress: 50, currentStep: '执行中...' })
          yield { type: 'task_progress', taskId: task.id, taskTitle: task.title, message: `${task.title}: 执行中...` }

          const result = await executeSingleTask(task, controller.signal)

          store.updateTask(task.id, { status: 'completed', progress: 100, currentStep: '完成',
            result: result.slice(0, 300) + (result.length > 300 ? '...' : ''),
            completedAt: new Date().toISOString() })
          results.push(result)
          yield { type: 'task_completed', taskId: task.id, taskTitle: task.title, message: `✅ ${task.title}` }

        } catch (e) {
          store.updateTask(task.id, { status: 'failed', error: (e as Error).message, currentStep: '失败' })
          results.push(`❌ ${task.title}: ${(e as Error).message}`)
          yield { type: 'task_failed', taskId: task.id, taskTitle: task.title, message: `❌ ${task.title}: ${(e as Error).message}` }
        }
      }
    }
  } finally {
    store.setIsRunning(false)
  }

  // 聚合报告
  const successCount = tasks.filter((t) => t.status === 'completed').length
  const failCount = tasks.filter((t) => t.status === 'failed').length

  const report = `## 📊 执行报告

| 指标 | 结果 |
|------|------|
| 总任务数 | ${tasks.length} |
| 成功 | ${successCount} |
| 失败 | ${failCount} |

${results.map((r, i) => `${i + 1}. ${r}`).join('\n')}`

  yield { type: 'all_done', message: report }
  return report
}


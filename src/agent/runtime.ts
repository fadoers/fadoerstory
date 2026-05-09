// ============================================================
// Agent Runtime 核心 - 整合 LLM、上下文、工具
// ============================================================

import { llmClient, type LLMMessage, type LLMChunk, type ChatOptions } from './llm'
import { buildContext, type ContextConfig } from './context'
import { toolDispatcher } from './tools'
import type { ToolResult } from '@/types'
import { useChatStore } from '@/stores/useChatStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { useSessionStore } from '@/stores/useSessionStore'

export interface AgentConfig {
  mode: 'plan' | 'explore' | 'edit'
  projectName?: string
  projectType?: string
  skillPrompt?: string
  recentMemories?: string
  conversationHistory: LLMMessage[]
  model?: string
  temperature?: number
}

export interface AgentResponse {
  text: string
  toolCalls: Array<{
    id: string
    name: string
    arguments: Record<string, unknown>
    result: ToolResult
  }>
  usage?: { inputTokens: number; outputTokens: number }
}

// Agent Runner
export class AgentRuntime {
  async *run(
    userMessage: string,
    config: AgentConfig,
    signal?: AbortSignal
  ): AsyncGenerator<
    | { type: 'text'; content: string }
    | { type: 'tool_start'; id: string; name: string; arguments: Record<string, unknown> }
    | { type: 'tool_end'; id: string; result: ToolResult }
    | { type: 'done'; response: AgentResponse }
    | { type: 'error'; error: string },
    void,
    unknown
  > {
    // 构建上下文
    const messages = await buildContext(config.conversationHistory, {
      mode: config.mode,
      projectName: config.projectName,
      projectType: config.projectType,
      skillPrompt: config.skillPrompt,
      recentMemories: config.recentMemories,
    })

    // 添加用户消息
    messages.push({ role: 'user', content: userMessage })

    // LLM 选项
    const options: ChatOptions = {
      tools: toolDispatcher.getToolDefs(),
      maxTokens: 4096,
      temperature: config.temperature ?? 0.7,
      signal,
    }

    // 累积响应
    let fullText = ''
    const toolCalls: AgentResponse['toolCalls'] = []
    let usage: AgentResponse['usage'] | undefined

    try {
      // 可能需要多轮工具调用
      let maxRounds = 5
      while (maxRounds-- > 0) {
        let currentToolCall: {
          id: string
          name: string
          arguments: Record<string, unknown>
        } | null = null

        for await (const chunk of llmClient.chat(messages, options)) {
          if (signal?.aborted) {
            yield { type: 'error', error: '操作已取消' }
            return
          }

          switch (chunk.type) {
            case 'text':
              if (chunk.content) {
                fullText += chunk.content
                yield { type: 'text', content: chunk.content }
              }
              break

            case 'tool_call':
              if (chunk.toolCall) {
                let args: Record<string, unknown> = {}
                try {
                  args = JSON.parse(chunk.toolCall.function.arguments || '{}')
                } catch {
                  // 参数解析失败
                }
                currentToolCall = {
                  id: chunk.toolCall.id,
                  name: chunk.toolCall.function.name,
                  arguments: args,
                }
                yield {
                  type: 'tool_start',
                  id: currentToolCall.id,
                  name: currentToolCall.name,
                  arguments: args,
                }
              }
              break

            case 'done':
              usage = chunk.usage
              break

            case 'error':
              yield { type: 'error', error: chunk.error || '未知错误' }
              return
          }
        }

        // 执行工具调用
        if (currentToolCall) {
          const result = await toolDispatcher.execute(
            currentToolCall.name,
            currentToolCall.arguments
          )
          toolCalls.push({ ...currentToolCall, result })
          yield { type: 'tool_end', id: currentToolCall.id, result }

          // 将工具结果添加到消息历史
          messages.push({
            role: 'assistant',
            content: fullText || '',
            tool_calls: [
              {
                id: currentToolCall.id,
                type: 'function',
                function: {
                  name: currentToolCall.name,
                  arguments: JSON.stringify(currentToolCall.arguments),
                },
              },
            ],
          })
          messages.push({
            role: 'tool',
            content: JSON.stringify(result),
            tool_call_id: currentToolCall.id,
          })

          fullText = '' // 重置文本累积（新一轮）
        } else {
          // 没有工具调用，结束
          break
        }
      }
    } catch (error) {
      yield {
        type: 'error',
        error: error instanceof Error ? error.message : '执行错误',
      }
      return
    }

    // 完成
    yield {
      type: 'done',
      response: { text: fullText, toolCalls, usage },
    }
  }
}

// 单例
export const agentRuntime = new AgentRuntime()

// ============================================================
// 用户输入解析器
// ============================================================

export function parseUserInput(input: string): {
  commands: string[]
  files: string[]
  skills: string[]
  text: string
} {
  const lines = input.split('\n')
  const commands: string[] = []
  const files: string[] = []
  const skills: string[] = []
  const textLines: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('/')) {
      commands.push(trimmed)
    } else if (trimmed.startsWith('@')) {
      files.push(trimmed)
    } else if (trimmed.startsWith('#')) {
      skills.push(trimmed)
    } else {
      textLines.push(line)
    }
  }

  // 从文本行中也提取内联引用
  const text = textLines.join('\n')
  const inlineFiles = text.match(/@[\w/.-]+/g) || []
  const inlineSkills = text.match(/#[\w_]+/g) || []

  return {
    commands,
    files: [...files, ...inlineFiles],
    skills: [...skills, ...inlineSkills],
    text: text.replace(/@[\w/.-]+/g, '').replace(/#[\w_]+/g, '').trim(),
  }
}

// ============================================================
// 命令处理器
// ============================================================

export type CommandHandler = (args: string) => Promise<string> | string

function getSessionTopics(messages: { content: string }[]): string {
  const keywords = ['人物', '角色', '设定', '世界观', '大纲', '章节', '情节', '伏笔', '文笔', '润色', '修改', '重写', '对话']
  const counts: Record<string, number> = {}
  for (const msg of messages) {
    for (const kw of keywords) {
      if (msg.content.includes(kw)) {
        counts[kw] = (counts[kw] || 0) + 1
      }
    }
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5)
  return sorted.length > 0 ? sorted.map(([k, v]) => `- ${k}: ${v} 次提及`).join('\n') : '- 通用创作讨论'
}

export const commandHandlers: Record<string, CommandHandler> = {
  '/help': () => {
    return `# StoryCode 帮助

## 可用命令
| 命令 | 说明 |
|------|------|
| /help | 显示帮助信息 |
| /plan [内容] | 切换到规划模式并发送消息 |
| /explore [内容] | 切换到探索模式并发送消息 |
| /edit [内容] | 切换到编辑模式并发送消息 |
| /summarize | 总结当前会话并提取记忆 |
| /init [名称] | 初始化新的小说项目 |
| /character | 启动人物设计技能 |
| /outline | 启动大纲设计技能 |
| /worldbuilding | 启动世界观构建技能 |
| /polish | 启动文笔润色技能 |
| /proofread | 校对检查 |

## 特殊前缀
- \`/\` 开头 = 命令
- \`@\` 开头 = 引用文件
- \`#\` 开头 = 激活技能`
  },

  '/plan': (args: string) => {
    useChatStore.getState().setMode('plan')
    const activeId = useSessionStore.getState().activeSessionId
    if (activeId) useSessionStore.getState().updateSessionMode(activeId, 'plan')
    if (args) return null as any // null 表示继续发送到 LLM
    return '已切换到**规划模式**。你可以输入大纲设计、情节规划等需求。'
  },

  '/explore': (args: string) => {
    useChatStore.getState().setMode('explore')
    const activeId = useSessionStore.getState().activeSessionId
    if (activeId) useSessionStore.getState().updateSessionMode(activeId, 'explore')
    if (args) return null as any
    return '已切换到**探索模式**。你可以进行灵感发散、角色探讨等。'
  },

  '/edit': (args: string) => {
    useChatStore.getState().setMode('edit')
    const activeId = useSessionStore.getState().activeSessionId
    if (activeId) useSessionStore.getState().updateSessionMode(activeId, 'edit')
    if (args) return null as any
    return '已切换到**编辑模式**。你可以进行文本润色、修改等操作。'
  },

  '/summarize': async () => {
    const messages = useChatStore.getState().messages
    if (messages.length === 0) return '当前会话没有消息，无法总结。'

    const result = `## 📊 会话总结

| 指标 | 数据 |
|------|------|
| 消息总数 | ${messages.length} |
| 用户消息 | ${messages.filter((m) => m.role === 'user').length} |
| AI 消息 | ${messages.filter((m) => m.role === 'assistant').length} |

### 讨论主题
${getSessionTopics(messages)}

### 下一步建议
- 查看项目记忆面板确认是否有新设定被自动提取
- 使用 /plan 规划后续章节
- 使用 #style_polish 润色已写内容`

    // 触发记忆提取（异步，不阻塞返回）
    const configured = useSettingsStore.getState().isConfigured
    if (configured) {
      try {
        const { extractMemoriesFromConversation } = await import('./memory-extractor')
        const { saveMemory } = await import('@/stores/useMemoryStore')
        const convMessages = messages.slice(-30).map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
        const existingKeys = useMemoryStore.getState().memories.map((m) => m.key)
        const extracted = await extractMemoriesFromConversation(convMessages as any, existingKeys)
        const projectId = useProjectStore.getState().project?.id || 'project-demo'
        for (const mem of extracted) {
          await saveMemory(projectId, mem.category, mem.key, mem.content, mem.structured, mem.tags)
        }
        if (extracted.length > 0) {
          return result + `\n\n✓ 已自动提取 ${extracted.length} 条项目记忆：\n${extracted.map((m) => `- [${m.category}] ${m.key}`).join('\n')}`
        }
      } catch (e) {
        return result + `\n\n⚠️ 记忆提取失败: ${(e as Error).message}`
      }
    }
    return result
  },

  '/init': (name: string) => {
    return `正在初始化新小说项目 "${name || '未命名'}"...`
  },
}

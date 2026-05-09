// ============================================================
// LLM 客户端抽象层 - 支持多 Provider
// ============================================================

import type { LLMConfig } from '@/types'

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_call_id?: string
  tool_calls?: LLMToolCall[]
}

export interface LLMToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

export interface LLMChunk {
  type: 'text' | 'tool_call' | 'done' | 'error'
  content?: string
  toolCall?: LLMToolCall
  error?: string
  usage?: { inputTokens: number; outputTokens: number }
}

export interface ChatOptions {
  tools?: ToolDef[]
  maxTokens?: number
  temperature?: number
  signal?: AbortSignal
}

export interface ToolDef {
  name: string
  description: string
  parameters: Record<string, unknown>
}

// Provider 接口
export interface LLMProvider {
  id: string
  name: string
  chat(messages: LLMMessage[], options?: ChatOptions): AsyncGenerator<LLMChunk>
  models(): Promise<{ id: string; name: string; maxTokens: number }[]>
}

// OpenAI-compatible Provider
class OpenAICompatibleProvider implements LLMProvider {
  id: string
  name: string
  private baseUrl: string
  private apiKey: string

  constructor(config: { id: string; name: string; baseUrl: string; apiKey: string }) {
    this.id = config.id
    this.name = config.name
    this.baseUrl = config.baseUrl
    this.apiKey = config.apiKey
  }

  async *chat(messages: LLMMessage[], options?: ChatOptions): AsyncGenerator<LLMChunk> {
    const model = options?.tools ? 'gpt-4o' : 'gpt-4o-mini'

    const body: Record<string, unknown> = {
      model,
      messages,
      stream: true,
      max_tokens: options?.maxTokens ?? 4096,
      temperature: options?.temperature ?? 0.7,
    }

    if (options?.tools && options.tools.length > 0) {
      body.tools = options.tools.map((t) => ({
        type: 'function' as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }))
      body.tool_choice = 'auto'
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: options?.signal,
    })

    if (!response.ok) {
      const err = await response.text()
      yield { type: 'error', error: `API error ${response.status}: ${err}` }
      return
    }

    const reader = response.body?.getReader()
    if (!reader) {
      yield { type: 'error', error: 'No response body' }
      return
    }

    const decoder = new TextDecoder()
    let buffer = ''
    let currentToolCall: Partial<LLMToolCall> | null = null

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue
          const data = trimmed.slice(6)
          if (data === '[DONE]') {
            yield { type: 'done' }
            return
          }

          try {
            const parsed = JSON.parse(data)
            const delta = parsed.choices?.[0]?.delta

            if (delta?.content) {
              yield { type: 'text', content: delta.content }
            }

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                if (tc.id) {
                  currentToolCall = { id: tc.id, type: 'function', function: { name: tc.function?.name || '', arguments: '' } }
                }
                if (tc.function?.arguments && currentToolCall) {
                  currentToolCall.function!.arguments += tc.function.arguments
                }
              }
            }

            // 检查完成原因
            const finishReason = parsed.choices?.[0]?.finish_reason
            if (finishReason === 'tool_calls' && currentToolCall) {
              yield { type: 'tool_call', toolCall: currentToolCall as LLMToolCall }
              currentToolCall = null
            }

            if (parsed.usage) {
              yield {
                type: 'done',
                usage: {
                  inputTokens: parsed.usage.prompt_tokens,
                  outputTokens: parsed.usage.completion_tokens,
                },
              }
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  async models() {
    return [
      { id: 'gpt-4o', name: 'GPT-4o', maxTokens: 128000 },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini', maxTokens: 128000 },
    ]
  }
}

// DeepSeek Provider
class DeepSeekProvider extends OpenAICompatibleProvider {
  constructor(apiKey: string) {
    super({
      id: 'deepseek',
      name: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey,
    })
  }

  override async models() {
    return [
      { id: 'deepseek-chat', name: 'DeepSeek V3', maxTokens: 65536 },
      { id: 'deepseek-reasoner', name: 'DeepSeek R1', maxTokens: 65536 },
    ]
  }
}

// LLM Client - 统一管理器
class LLMClient {
  private providers: Map<string, LLMProvider> = new Map()
  private activeProvider: string | null = null

  registerProvider(provider: LLMProvider) {
    this.providers.set(provider.id, provider)
  }

  setActiveProvider(id: string) {
    if (!this.providers.has(id)) {
      throw new Error(`Provider ${id} not registered`)
    }
    this.activeProvider = id
  }

  getProvider(): LLMProvider {
    if (!this.activeProvider) {
      throw new Error('No active provider set')
    }
    return this.providers.get(this.activeProvider)!
  }

  async *chat(messages: LLMMessage[], options?: ChatOptions): AsyncGenerator<LLMChunk> {
    const provider = this.getProvider()
    yield* provider.chat(messages, options)
  }

  getProviders(): { id: string; name: string }[] {
    return Array.from(this.providers.entries()).map(([id, p]) => ({
      id,
      name: p.name,
    }))
  }
}

// 单例
export const llmClient = new LLMClient()

// 初始化默认 Provider
export function initLLMClient(config: LLMConfig) {
  switch (config.provider) {
    case 'deepseek':
      llmClient.registerProvider(new DeepSeekProvider(config.apiKey))
      break
    case 'openai':
    default:
      llmClient.registerProvider(
        new OpenAICompatibleProvider({
          id: config.provider,
          name: config.provider === 'openai' ? 'OpenAI' : config.provider,
          baseUrl: config.baseUrl || 'https://api.openai.com/v1',
          apiKey: config.apiKey,
        })
      )
      break
  }
  llmClient.setActiveProvider(config.provider)
}

// 流式 chat 辅助函数
export async function* streamChat(
  messages: LLMMessage[],
  options?: ChatOptions
): AsyncGenerator<LLMChunk> {
  yield* llmClient.chat(messages, options)
}

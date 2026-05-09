// ============================================================
// 记忆提取 Agent - 分析会话内容，提取结构化项目记忆
// ============================================================

import type { LLMMessage } from '@/agent/llm'
import { llmClient } from '@/agent/llm'
import type { MemoryCategory } from '@/types'

export interface ExtractedMemory {
  category: MemoryCategory
  key: string
  content: string
  structured: Record<string, unknown>
  tags: string[]
  confidence: number
  action: 'create' | 'update' | 'conflict'
  conflictNote?: string
}

const EXTRACTION_PROMPT = `你是一个小说项目记忆提取助手。请分析以下对话内容，提取关于小说的结构化信息。

请以 JSON 格式输出提取结果。提取以下类别：
- character: 人物角色（姓名、外貌、性格、背景、能力、关系）
- worldview: 世界观设定（地理、历史、社会、力量体系、势力）
- plot: 情节设计（主线、支线、关键事件、冲突）
- foreshadowing: 伏笔（已埋、待回收、已回收）
- timeline: 时间线（事件序列、时间节点）

输出格式：
{
  "memories": [
    {
      "category": "character",
      "key": "角色唯一标识（英文，如 character.liMing）",
      "content": "自然语言描述",
      "structured": { "name": "姓名", "age": "年龄", "traits": ["性格1", "性格2"], ... },
      "tags": ["标签1", "标签2"],
      "confidence": 0.9,
      "action": "create 或 update"
    }
  ]
}

注意：
1. 只提取新增或变更的信息，已有的不需要重复
2. 如果发现与已有设定矛盾，标记为 conflict 并在 conflictNote 中说明
3. 每个 memory 的 key 要唯一且有意义
4. 只提取确定的信息，不要猜测或推断
5. 如果对话中没有新信息，返回空数组`

export async function extractMemoriesFromConversation(
  messages: LLMMessage[],
  existingMemories: string[] = []
): Promise<ExtractedMemory[]> {
  // 构建提取请求
  const conversationText = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => `[${m.role === 'user' ? '用户' : '助手'}]: ${m.content}`)
    .join('\n\n')

  if (conversationText.length < 100) return []

  const systemMsg: LLMMessage = {
    role: 'system',
    content: EXTRACTION_PROMPT +
      (existingMemories.length > 0
        ? `\n\n已有的项目记忆 key：\n${existingMemories.join('\n')}`
        : ''),
  }

  const userMsg: LLMMessage = {
    role: 'user',
    content: `请分析以下对话，提取项目记忆：\n\n${conversationText.slice(0, 8000)}`,
  }

  try {
    let fullResponse = ''
    for await (const chunk of llmClient.chat([systemMsg, userMsg], {
      maxTokens: 2048,
      temperature: 0.3,
    })) {
      if (chunk.type === 'text' && chunk.content) {
        fullResponse += chunk.content
      }
    }

    // 解析 JSON 响应
    const jsonMatch = fullResponse.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return []

    const parsed = JSON.parse(jsonMatch[0])
    const memories: ExtractedMemory[] = (parsed.memories || []).map((m: any) => ({
      category: m.category || 'character',
      key: m.key || `auto-${Date.now()}`,
      content: m.content || '',
      structured: m.structured || {},
      tags: m.tags || [],
      confidence: m.confidence || 0.7,
      action: m.action || 'create',
      conflictNote: m.conflictNote,
    }))

    return memories.filter((m) => m.confidence > 0.5 && m.content.length > 10)
  } catch {
    return []
  }
}

// 检查记忆是否可以触发提取
export function shouldExtractMemories(
  messageCount: number,
  lastExtractionCount: number,
  threshold = 10
): boolean {
  return messageCount - lastExtractionCount >= threshold
}

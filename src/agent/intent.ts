// ============================================================
// 意图分类器 - 判断用户输入是聊天还是复杂任务
// ============================================================

import type { LLMMessage } from './llm'
import { llmClient } from './llm'

export type UserIntent = {
  type: 'chat' | 'task' | 'command'
  confidence: number
  reason: string
  taskPlan?: {
    title: string
    tasks: Array<{
      title: string
      description: string
      mode: 'plan' | 'explore' | 'edit'
      priority: 'low' | 'normal' | 'high' | 'critical'
      dependencies: number[]
      skillId?: string
    }>
    estimatedDuration: number
  }
}

// 规则快速分类（不调用 LLM）
export function quickClassify(input: string): UserIntent {
  const trimmed = input.trim()

  // 命令检测
  if (/^\/\w+/.test(trimmed)) {
    return { type: 'command', confidence: 1, reason: '命令前缀' }
  }

  // 简单对话检测
  const simplePatterns = [
    /^.{0,15}$/,                        // 很短
    /^你好|^嗨|^谢谢|^嗯|^好的|^可以|^行/,  // 社交用语
    /^什么是|^怎么|^如何|^为什么|^帮我解释/, // 问答
    /\?$/,                              // 问句
    /^继续|^重来|^再来|^下一个/,          // 单步操作
  ]
  if (simplePatterns.some((p) => p.test(trimmed))) {
    return { type: 'chat', confidence: 0.85, reason: '简单对话/问句' }
  }

  // 复杂任务检测
  const taskPatterns = [
    /重写|改写|批量|遍历|全部|所有|每[一个]|检查|审查|分析.*然后|先.*再.*然后/,
    /写.*章|生成.*章|创建.*章/,
    /优化.*所有|统一.*所有|修正.*全部/,
    /帮.*规划|帮.*设计.*大纲|帮.*拆分|帮.*整理/,
  ]
  if (taskPatterns.some((p) => p.test(trimmed))) {
    return { type: 'task', confidence: 0.7, reason: '复杂任务关键词' }
  }

  // 长度启发式
  if (trimmed.length > 80) {
    return { type: 'task', confidence: 0.5, reason: '长输入可能是复杂任务' }
  }

  return { type: 'chat', confidence: 0.6, reason: '默认聊天' }
}

// LLM 深度分类（用于不确定的情况）
export async function llmClassify(input: string): Promise<UserIntent> {
  const quick = quickClassify(input)
  if (quick.confidence >= 0.8) return quick

  const systemMsg: LLMMessage = {
    role: 'system',
    content: `你是一个意图分类器。分析用户输入，判断是简单聊天还是需要拆分为多步骤的复杂任务。

输出 JSON：
{
  "type": "chat|task",
  "confidence": 0.9,
  "reason": "简短说明"
}

判断标准：
- chat: 问候、简单问答、反馈、闲聊
- task: 需要多步骤、涉及多个文件、需要规划执行`,
  }

  const userMsg: LLMMessage = { role: 'user', content: input }

  try {
    let response = ''
    for await (const chunk of llmClient.chat([systemMsg, userMsg], { maxTokens: 200, temperature: 0.1 })) {
      if (chunk.type === 'text' && chunk.content) response += chunk.content
    }
    const jsonMatch = response.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0])
      return { type: parsed.type, confidence: parsed.confidence || 0.7, reason: parsed.reason || '' }
    }
  } catch {}

  return quick
}

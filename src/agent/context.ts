// ============================================================
// 上下文引擎 - 上下文窗口管理与记忆检索
// ============================================================

import type { LLMMessage } from './llm'
import type { SessionMode } from '@/types'

// 模式 Prompt
const MODE_PROMPTS: Record<SessionMode, string> = {
  plan: `## 角色
你当前处于**规划模式**。你的主要任务是帮助作者进行小说的规划和设计。

## 行为准则
- 优先输出结构化的计划、大纲、设计方案
- 不要直接生成小说正文，而是生成规划和指导
- 使用表格、列表、树形结构等清晰呈现信息
- 主动指出潜在的问题和风险
- 提供替代方案供作者选择

## 输出要求
- 输出应包含：目标 → 方案 → 步骤 → 评估
- 每个步骤应有明确的输入/输出
- 标注方案的优势和劣势`,

  explore: `## 角色
你当前处于**探索模式**。你的主要任务是帮助作者拓展思路、发散创意、深入研究。

## 行为准则
- 鼓励发散思维，提供多个创意方向
- 对作者的灵感进行深度展开和延伸
- 可以做"如果...会怎样"的推演
- 提供参考资料和类似案例
- 不做最终决策，而是提供丰富的选项

## 输出要求
- 提供 3-5 个不同方向的思路
- 每个方向标注：有趣程度、可行性、风险
- 可以包含思维导图式的关联`,

  edit: `## 角色
你当前处于**编辑模式**。你的主要任务是帮助作者打磨和优化已有文本。

## 行为准则
- 聚焦于文本本身的改进（语言、结构、节奏）
- 使用精确编辑，而非重写整段
- 每次编辑需说明：改了什么、为什么改
- 尊重作者的原有风格和意图
- 优先使用工具进行精确修改

## 输出要求
- 输出格式：原文片段 → 修改版本 → 修改说明
- 不要删除任何原有好的内容`,

}

// 基础系统 Prompt
const BASE_SYSTEM_PROMPT = `你是一位专业的网络小说写作助手 StoryCode。
你的目标是与作者深度协作，帮助创作出优秀的小说作品。

## 核心能力
- 规划和设计小说结构（大纲、分卷、章节）
- 构建和管理世界观设定
- 设计和追踪人物角色
- 管理伏笔和情节线索
- 文笔润色和风格优化
- 联网搜索参考资料

## 工作原则
- 始终尊重作者的创作意图和风格
- 提供建议而非命令，让作者做最终决定
- 对于不确定的设定，主动询问确认
- 保持创作的一致性，关注前后矛盾
- 使用工具来操作文件和搜索信息

## 工具使用
你可以使用提供的工具来：
- 读写项目文件
- 搜索关键词
- 查询和更新项目记忆
- 分析文本风格
- 联网搜索

当需要使用工具时，你会自然地调用它们来完成用户的任务。`

export interface ContextConfig {
  mode: SessionMode
  projectName?: string
  projectType?: string
  skillPrompt?: string
  recentMemories?: string
  contextBudget?: number
}

export async function buildContext(
  conversationHistory: LLMMessage[],
  config: ContextConfig
): Promise<LLMMessage[]> {
  const messages: LLMMessage[] = []

  // 1. 系统 Prompt（基础 + 模式）
  let systemPrompt = BASE_SYSTEM_PROMPT

  // 注入项目信息
  if (config.projectName) {
    systemPrompt += `\n\n## 当前项目\n- 小说名称：《${config.projectName}》`
    if (config.projectType) {
      systemPrompt += `\n- 类型：${config.projectType}`
    }
  }

  // 注入模式 Prompt
  systemPrompt += '\n\n' + MODE_PROMPTS[config.mode]

  // 注入技能 Prompt
  if (config.skillPrompt) {
    systemPrompt += '\n\n' + config.skillPrompt
  }

  // 注入项目记忆
  if (config.recentMemories) {
    systemPrompt += '\n\n## 项目记忆（相关设定）\n' + config.recentMemories
  }

  messages.push({ role: 'system', content: systemPrompt })

  // 2. 对话历史（智能裁剪）
  const budget = config.contextBudget || 128000
  const systemTokens = estimateTokens(systemPrompt)
  const remainingBudget = budget - systemTokens - 2000 // 预留响应空间

  const trimmedHistory = trimHistory(conversationHistory, remainingBudget)
  messages.push(...trimmedHistory)

  return messages
}

// 对话历史裁剪
function trimHistory(messages: LLMMessage[], tokenBudget: number): LLMMessage[] {
  const KEEP_RECENT = 10 // 保留最近 N 条消息

  if (messages.length <= KEEP_RECENT * 2) {
    return messages
  }

  const recent = messages.slice(-KEEP_RECENT * 2)
  let recentTokens = recent.reduce((sum, m) => sum + estimateTokens(m.content), 0)

  const older = messages.slice(0, -KEEP_RECENT * 2)
  let olderTokens = older.reduce((sum, m) => sum + estimateTokens(m.content), 0)

  // 如果总 token 不超预算，全部保留
  if (recentTokens + olderTokens <= tokenBudget) {
    return messages
  }

  // 优先保留最近消息，更早的保留摘要
  // 简化实现：保留最近消息 + 限制更早的消息数量
  const result: LLMMessage[] = []

  // 保留系统消息
  for (const m of older) {
    if (m.role === 'system') {
      result.push(m)
    }
  }

  // 从旧消息中保留工具调用相关
  let availableBudget = tokenBudget - recentTokens
  for (let i = older.length - 1; i >= 0 && availableBudget > 0; i--) {
    const m = older[i]
    // 优先保留包含工具调用的消息
    if (m.role === 'assistant' || m.tool_calls || m.role === 'tool') {
      const tokenCount = estimateTokens(m.content)
      if (tokenCount <= availableBudget) {
        result.push(m)
        availableBudget -= tokenCount
      }
    }
  }

  result.push(...recent)
  return result
}

// 简单的 Token 估算（中文约 1.5 字符 = 1 token，英文约 4 字符 = 1 token）
function estimateTokens(text: string): number {
  let tokens = 0
  for (const char of text) {
    if (/[\u4e00-\u9fff]/.test(char)) {
      tokens += 0.6 // 中文字符
    } else if (/\s/.test(char)) {
      tokens += 0.25
    } else {
      tokens += 0.25 // 英文/标点
    }
  }
  return Math.ceil(tokens)
}

// 生成会话摘要（用于上下文压缩）
export function generateSummaryPrompt(messages: LLMMessage[]): string {
  const conversationText = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => `[${m.role}]: ${m.content.slice(0, 200)}`)
    .join('\n')

  return `请总结以下对话的主要内容和关键决策：

${conversationText}

请以简洁的要点形式总结：
1. 讨论了什么主题
2. 做出了哪些关键决策
3. 更新了哪些设定
4. 有哪些待处理事项`
}

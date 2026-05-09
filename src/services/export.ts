// ============================================================
// 导出服务 - Markdown 合集、JSON 备份、项目打包
// ============================================================

import type { Session, Message, ProjectMemory } from '@/types'
import { persistence } from '@/services/persistence'

export interface ExportOptions {
  format: 'markdown' | 'json' | 'txt'
  includeConversations: boolean
  includeMemories: boolean
  includeMetadata: boolean
}

// 导出为 Markdown
export function exportAsMarkdown(
  chapters: { title: string; content: string }[],
  sessions: Session[],
  messages: Message[],
  memories: ProjectMemory[],
  projectName: string,
  options: ExportOptions
): string {
  let md = ''

  // 书名
  md += `# ${projectName}\n\n`

  // 元数据
  if (options.includeMetadata) {
    md += `> 导出时间：${new Date().toLocaleString('zh-CN')}\n`
    md += `> 章节数：${chapters.length} · 会话数：${sessions.length} · 项目记忆：${memories.length}\n\n`
    md += '---\n\n'
  }

  // 小说正文
  md += '## 正文\n\n'
  for (const ch of chapters) {
    if (ch.content.trim()) {
      md += ch.content + '\n\n---\n\n'
    }
  }

  // 项目记忆
  if (options.includeMemories && memories.length > 0) {
    md += '## 项目设定\n\n'

    const cats: Record<string, ProjectMemory[]> = {}
    for (const m of memories) {
      if (!cats[m.category]) cats[m.category] = []
      cats[m.category].push(m)
    }

    for (const [cat, items] of Object.entries(cats)) {
      const catLabel = cat === 'character' ? '人物' : cat === 'worldview' ? '世界观' : cat === 'foreshadowing' ? '伏笔' : cat
      md += `### ${catLabel}\n\n`
      for (const item of items) {
        md += `- **${item.key}**：${item.value.content}\n`
      }
      md += '\n'
    }
  }

  // 会话历史
  if (options.includeConversations && sessions.length > 0) {
    md += '## 创作对话\n\n'
    for (const session of sessions) {
      md += `### ${session.title}\n\n`
      const sessionMessages = messages.filter((m) => m.sessionId === session.id)
      for (const msg of sessionMessages) {
        const role = msg.role === 'user' ? '👤 **作者**' : msg.role === 'assistant' ? '🤖 **AI**' : `[${msg.role}]`
        md += `${role}：${msg.content.slice(0, 500)}\n\n`
      }
      md += '---\n\n'
    }
  }

  return md
}

// 导出为 JSON（项目备份格式）
export function exportAsJSON(
  chapters: { title: string; content: string }[],
  sessions: Session[],
  messages: Message[],
  memories: ProjectMemory[],
  projectName: string
): string {
  const backup = {
    projectName,
    exportedAt: new Date().toISOString(),
    chapters: chapters.map((c) => ({ title: c.title, content: c.content })),
    sessions: sessions.map((s) => ({
      id: s.id,
      title: s.title,
      mode: s.mode,
      messageCount: s.messageCount,
      tags: s.tags,
      createdAt: s.createdAt,
    })),
    messages: messages.map((m) => ({
      id: m.id,
      sessionId: m.sessionId,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    })),
    memories: memories.map((m) => ({
      id: m.id,
      category: m.category,
      key: m.key,
      content: m.value.content,
      structured: m.value.structured,
      version: m.version,
    })),
  }

  return JSON.stringify(backup, null, 2)
}

// 导出为纯文本
export function exportAsTxt(chapters: { title: string; content: string }[]): string {
  return chapters
    .filter((c) => c.content.trim())
    .map((c) => `${c.title}\n\n${c.content}`)
    .join('\n\n────────────\n\n')
}

// 触发下载
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// 收集导出数据
export async function collectExportData(projectId: string) {
  // 章节内容
  const chapters: { title: string; content: string }[] = []
  // Demo 内容
  const demoChapters = {
    'ch-1': { title: '第1章 穿越异世', content: '# 第1章 穿越异世\n\n李明从来没有想过...' },
    'ch-2': { title: '第2章 初入江湖', content: '# 第2章 初入江湖\n\n"这就是你说的宗门？"' },
  }

  for (const [, ch] of Object.entries(demoChapters)) {
    chapters.push(ch)
  }

  // 会话和消息
  let sessions: Session[] = []
  let messages: Message[] = []
  if (persistence.isAvailable()) {
    sessions = await persistence.getSessions(projectId)
    for (const session of sessions) {
      const msgs = await persistence.getMessages(session.id)
      messages.push(...msgs)
    }
  }

  // 记忆
  let memories: ProjectMemory[] = []
  if (persistence.isAvailable()) {
    memories = await persistence.getMemories(projectId)
  }

  return { chapters, sessions, messages, memories }
}

// ============================================================
// 章节模板自动生成 - 基于大纲、人物、伏笔预填模板
// ============================================================

import { useMemoryStore } from '@/stores/useMemoryStore'
import { useProjectStore } from '@/stores/useProjectStore'
import type { ChapterInfo } from '@/types'

export interface ChapterTemplate {
  title: string
  content: string
}

// 获取激活的伏笔（已埋但未回收）
function getActiveForeshadowings(): string[] {
  const memories = useMemoryStore.getState().memories
  return memories
    .filter((m) => m.category === 'foreshadowing' && m.status === 'active')
    .map((m) => `- 伏笔「${m.key.replace('foreshadowing.', '')}」: ${m.value.content.slice(0, 80)}`)
}

// 获取主要角色列表
function getMainCharacters(): string[] {
  const memories = useMemoryStore.getState().memories
  return memories
    .filter((m) => m.category === 'character' && m.status === 'active')
    .map((m) => {
      const name = m.value.structured?.name || m.key.replace('character.', '')
      return `- **${name}**: ${m.value.content.slice(0, 60)}`
    })
}

// 生成章节模板
export function generateChapterTemplate(
  chapter: ChapterInfo,
  options: {
    includeCharacters: boolean
    includeForeshadowing: boolean
    includeGoals: boolean
    includeSceneOutline: boolean
    targetWords: number
    povCharacter?: string
  } = {
    includeCharacters: true,
    includeForeshadowing: true,
    includeGoals: true,
    includeSceneOutline: true,
    targetWords: 4000,
  }
): ChapterTemplate {
  const project = useProjectStore.getState().project
  let metadata = ''

  metadata += `---\ntitle: "${chapter.title}"\nstatus: drafting\n`
  metadata += `target_words: ${options.targetWords}\n`
  if (options.povCharacter) metadata += `pov_character: "${options.povCharacter}"\n`
  metadata += `created: ${new Date().toISOString().split('T')[0]}\n---\n\n`

  let content = `# ${chapter.title}\n\n`

  if (options.includeGoals) {
    content += `## 本章目标\n\n`
    content += `- 推进情节：\n`
    content += `- 人物发展：\n`
    content += `- 伏笔处理：\n\n`
  }

  if (options.includeCharacters) {
    const characters = getMainCharacters()
    if (characters.length > 0) {
      content += `## 出场人物\n\n`
      content += characters.join('\n') + '\n\n'
    }
  }

  if (options.includeForeshadowing) {
    const foreshadowings = getActiveForeshadowings()
    if (foreshadowings.length > 0) {
      content += `## 伏笔提醒\n\n`
      content += foreshadowings.slice(0, 5).join('\n') + '\n\n'
    }
  }

  if (options.includeSceneOutline) {
    content += `## 场景纲要\n\n`
    content += `1. [开场] (~${Math.floor(options.targetWords * 0.2)}字)\n`
    content += `2. [发展] (~${Math.floor(options.targetWords * 0.35)}字)\n`
    content += `3. [冲突] (~${Math.floor(options.targetWords * 0.25)}字)\n`
    content += `4. [高潮] (~${Math.floor(options.targetWords * 0.15)}字)\n`
    content += `5. [收尾] (~${Math.floor(options.targetWords * 0.05)}字)\n\n`
  }

  content += `## 注意事项\n\n`
  content += `- 保持与前后章节的衔接\n`
  if (project) {
    content += `- 符合《${project.name}》的世界观设定\n`
  }
  content += `- 注意人物行为一致性\n\n`
  content += `---\n\n<!-- 正文开始 -->\n\n`

  return { title: chapter.title, content: metadata + content }
}

// 分析文本风格指纹
export interface StyleFingerprint {
  totalWords: number
  totalSentences: number
  avgSentenceLength: number
  totalParagraphs: number
  avgParagraphLength: number
  dialogueRatio: number
  sentenceLengthDistribution: { short: number; medium: number; long: number }
  adverbFrequency: number
  paragraphLengthDistribution: { short: number; medium: number; long: number }
}

export function analyzeStyleFingerprint(text: string): StyleFingerprint {
  if (!text.trim()) return {
    totalWords: 0, totalSentences: 0, avgSentenceLength: 0,
    totalParagraphs: 0, avgParagraphLength: 0, dialogueRatio: 0,
    sentenceLengthDistribution: { short: 0, medium: 0, long: 0 },
    adverbFrequency: 0, paragraphLengthDistribution: { short: 0, medium: 0, long: 0 },
  }

  // 字数统计
  const words = text.replace(/\s/g, '').length
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length

  // 句子切分
  const sentences = text.split(/[。！？；\n]/).filter((s) => s.trim().length > 2)
  const totalSentences = sentences.length
  const avgSentenceLength = totalSentences > 0 ? chineseChars / totalSentences : 0

  // 句子长度分布
  const slDist = { short: 0, medium: 0, long: 0 }
  for (const s of sentences) {
    const len = s.replace(/\s/g, '').length
    if (len < 15) slDist.short++
    else if (len < 40) slDist.medium++
    else slDist.long++
  }

  // 段落
  const paragraphs = text.split('\n\n').filter((p) => p.trim())
  const totalParagraphs = paragraphs.length

  // 段落长度分布
  const plDist = { short: 0, medium: 0, long: 0 }
  for (const p of paragraphs) {
    const chars = p.replace(/\s/g, '').length
    if (chars < 100) plDist.short++
    else if (chars < 300) plDist.medium++
    else plDist.long++
  }

  // 对话占比
  const dialogueLines = (text.match(/["""].*?["»"]/g) || []).length
  const dialogueRatio = totalSentences > 0 ? dialogueLines / totalSentences : 0

  // 副词频率（常见中文副词）
  const adverbs = (text.match(/地|很|非常|极其|十分|特别|格外/g) || []).length
  const adverbFrequency = chineseChars > 0 ? adverbs / chineseChars * 1000 : 0

  return {
    totalWords: words,
    totalSentences,
    avgSentenceLength: Math.round(avgSentenceLength * 10) / 10,
    totalParagraphs,
    avgParagraphLength: totalParagraphs > 0 ? Math.round(chineseChars / totalParagraphs) : 0,
    dialogueRatio: Math.round(dialogueRatio * 100),
    sentenceLengthDistribution: slDist,
    adverbFrequency: Math.round(adverbFrequency * 10) / 10,
    paragraphLengthDistribution: plDist,
  }
}

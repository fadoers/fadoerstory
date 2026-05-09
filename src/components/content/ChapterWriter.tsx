import { useState, useEffect, useRef, useCallback } from 'react'
import { useProjectStore } from '@/stores/useProjectStore'
import { cn } from '@/lib/utils'
import { updateChapterWordCount } from '@/services/wordcount'
import type { ChapterInfo } from '@/types'
import { X, Save, Eye, Edit3 } from 'lucide-react'

interface ChapterWriterProps {
  chapter: ChapterInfo
  onClose: () => void
}

interface ChapterWriterProps {
  chapter: ChapterInfo
  onClose: () => void
}

export function ChapterWriter({ chapter, onClose }: ChapterWriterProps) {
  const [content, setContent] = useState('')
  const [originalContent, setOriginalContent] = useState('')
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [wordCount, setWordCount] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // 加载章节内容（优先使用模板）
  useEffect(() => {
    const templateKey = `template-${chapter.id}`
    const template = sessionStorage.getItem(templateKey)
    if (template) {
      setContent(template)
      sessionStorage.removeItem(templateKey)
    } else {
      const storedKey = `chapter-content-${chapter.id}`
      const stored = sessionStorage.getItem(storedKey)
      setContent(stored || `# ${chapter.title}\n\n`)
    }
    setOriginalContent(content)
    setWordCount(countChineseWords(content))
  }, [chapter.id, chapter.title])

  // 自动保存（30秒）
  useEffect(() => {
    const timer = setInterval(() => {
      const current = useRef(content).current
      if (current !== originalContent && content !== originalContent && content.trim()) {
        handleSave(true)
      }
      setOriginalContent(content)
    }, 30000)
    return () => clearInterval(timer)
  }, [content, originalContent])

  const handleSave = async (auto = false) => {
    if (!content.trim()) return
    setSaving(true)
    try {
      if (window.electronAPI?.fs.writeFile) {
        await window.electronAPI.fs.writeFile(chapter.path || `chapters/${chapter.id}.md`, content)
      }
      // 更新字数统计
      const wc = await updateChapterWordCount(chapter.id, content)
      setWordCount(wc)
    } catch (e) {
      console.error('保存失败:', e)
    }
    setSaving(false)
    if (!auto) {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
  }

  // 快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [content])

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value)
    setWordCount(countChineseWords(e.target.value))
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative flex flex-col w-full h-full glass-panel m-4 rounded-2xl overflow-hidden">
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle drag-region">
          <div className="flex items-center gap-3 no-drag">
            <span className="text-sm font-medium text-text-primary">{chapter.title}</span>
            <span className="text-[10px] text-text-disabled">{wordCount.toLocaleString()} 字</span>
            {saved && <span className="text-[10px] text-success">已保存</span>}
            {saving && <span className="text-[10px] text-text-tertiary">保存中...</span>}
          </div>
          <div className="flex items-center gap-1 no-drag">
            <button
              onClick={() => setPreview(!preview)}
              className={cn(
                'h-7 px-3 rounded-md text-[10px] flex items-center gap-1 transition-colors',
                preview ? 'bg-orange-500/15 text-orange-400' : 'bg-white/5 text-text-tertiary hover:text-text-secondary'
              )}
            >
              {preview ? <Edit3 size={12} /> : <Eye size={12} />}
              {preview ? '编辑' : '预览'}
            </button>
            <button
              onClick={() => handleSave()}
              className="h-7 px-3 rounded-md text-[10px] bg-orange-500 text-white hover:bg-orange-600 flex items-center gap-1 transition-colors"
            >
              <Save size={12} />
              保存 (⌘S)
            </button>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* 编辑区 */}
        <div className="flex-1 overflow-hidden">
          {preview ? (
            <div className="h-full overflow-y-auto p-8 max-w-3xl mx-auto">
              <div className="prose prose-sm prose-invert max-w-none font-serif text-base leading-relaxed">
                {content.split('\n').map((line, i) => {
                  if (line.startsWith('# ')) return <h1 key={i} className="text-xl font-semibold mb-4">{line.slice(2)}</h1>
                  if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-medium mb-3 mt-6">{line.slice(3)}</h2>
                  if (line.trim() === '') return <div key={i} className="h-4" />
                  if (line.startsWith('---')) return <hr key={i} className="border-border-subtle my-4" />
                  return <p key={i} className="mb-2">{line}</p>
                })}
              </div>
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleContentChange}
              className="w-full h-full p-8 bg-transparent text-text-primary resize-none outline-none font-serif text-base leading-relaxed"
              style={{ fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif' }}
              placeholder="开始写作..."
              spellCheck={false}
            />
          )}
        </div>

        {/* 底部状态栏 */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-border-subtle text-[10px] text-text-disabled no-drag">
          <div className="flex items-center gap-4">
            <span>字数: {wordCount.toLocaleString()}</span>
            <span>段落: {content.split('\n\n').filter((p) => p.trim()).length}</span>
            <span>行: {content.split('\n').length}</span>
          </div>
          <span>⌘S 保存 · ⌘W 关闭</span>
        </div>
      </div>
    </div>
  )
}

function countChineseWords(text: string): number {
  let count = 0
  for (const char of text) {
    if (/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(char)) count++
    else if (/[a-zA-Z0-9]/.test(char)) count++
  }
  return count
}

import type { ChapterInfo } from '@/types'
import { FileText, Pencil, Clock } from 'lucide-react'

interface ContentPreviewProps {
  chapter: ChapterInfo
  onEdit?: () => void
}

export function ContentPreview({ chapter, onEdit }: ContentPreviewProps) {
  const storedKey = `chapter-content-${chapter.id}`
  const storedContent = sessionStorage.getItem(storedKey)
  const content = storedContent || `# ${chapter.title}\n\n（内容待撰写...）`

  return (
    <div className="h-full flex flex-col">
      {/* 章节信息头 */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <FileText size={14} className="text-text-tertiary" />
          <h3 className="text-sm font-medium text-text-primary truncate">
            {chapter.title}
          </h3>
        </div>
        <div className="flex items-center gap-3 mt-1.5">
          {chapter.wordCount > 0 && (
            <span className="text-[10px] text-text-disabled">
              {chapter.wordCount.toLocaleString()} 字
            </span>
          )}
          {chapter.status === 'drafting' && (
            <span className="flex items-center gap-1 text-[10px] text-orange-400">
              <Pencil size={10} />
              写作中
            </span>
          )}
          {chapter.status === 'planned' && (
            <span className="flex items-center gap-1 text-[10px] text-text-disabled">
              <Clock size={10} />
              仅大纲
            </span>
          )}
        </div>
      </div>

      {/* 内容预览 */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="prose prose-sm prose-invert max-w-none">
          {/* 简单的 Markdown 渲染 */}
          {content.split('\n').map((line, i) => {
            if (line.startsWith('# ')) {
              return (
                <h1 key={i} className="text-lg font-semibold text-text-primary mb-3 mt-1">
                  {line.slice(2)}
                </h1>
              )
            }
            if (line.startsWith('## ')) {
              return (
                <h2 key={i} className="text-base font-medium text-text-secondary mb-2 mt-4">
                  {line.slice(3)}
                </h2>
              )
            }
            if (line.trim() === '') {
              return <div key={i} className="h-3" />
            }
            if (line.startsWith('---')) {
              return <hr key={i} className="border-border-subtle my-3" />
            }
            // 处理内联格式
            const processed = line
              .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
              .replace(/`(.*?)`/g, '<code class="text-orange-400 bg-white/5 px-1 rounded text-xs">$1</code>')
              .replace(/\[注：(.*?)\]/g, '<span class="text-[10px] text-text-disabled italic">[注：$1]</span>')

            return (
              <p
                key={i}
                className="text-sm text-text-secondary leading-relaxed mb-0.5"
                dangerouslySetInnerHTML={{ __html: processed }}
              />
            )
          })}
        </div>
      </div>

      {/* 底部操作 */}
      {(chapter.status === 'drafting' || chapter.status === 'completed') && (
        <div className="flex-shrink-0 p-3 border-t border-border-subtle flex gap-2">
          <button onClick={onEdit} className="flex-1 btn-secondary text-xs">在编辑器中打开</button>
          <button className="flex-1 btn-primary text-xs">AI 辅助写作</button>
        </div>
      )}
      {chapter.status === 'planned' && (
        <div className="flex-shrink-0 p-3 border-t border-border-subtle">
          <button className="w-full btn-primary text-xs">开始写作本章</button>
        </div>
      )}
    </div>
  )
}

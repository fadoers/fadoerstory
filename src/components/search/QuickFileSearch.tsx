import { useState, useEffect, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Search, FileText, FileEdit, FileClock, ArrowRight, X } from 'lucide-react'
import { useProjectStore } from '@/stores/useProjectStore'
import type { ChapterInfo } from '@/types'

const mockAllFiles: { path: string; type: string }[] = [
  { path: 'chapters/vol-01/ch-001.md', type: 'chapter' },
  { path: 'chapters/vol-01/ch-002.md', type: 'chapter' },
  { path: 'chapters/vol-01/ch-003.md', type: 'chapter' },
  { path: 'chapters/vol-01/ch-004.md', type: 'chapter' },
  { path: 'chapters/vol-02/ch-007.md', type: 'chapter' },
  { path: 'assets/characters/李明.md', type: 'character' },
  { path: 'assets/characters/赵雪.md', type: 'character' },
  { path: 'assets/worldbuilding/setting.md', type: 'worldbuilding' },
  { path: 'assets/worldbuilding/magic-system.md', type: 'worldbuilding' },
  { path: 'assets/outlines/main.md', type: 'outline' },
  { path: 'assets/outlines/vol-1-outline.md', type: 'outline' },
  { path: 'project.json', type: 'config' },
]

const typeIcons: Record<string, React.ReactNode> = {
  chapter: <FileText size={14} className="text-text-secondary" />,
  character: <FileText size={14} className="text-purple-400" />,
  worldbuilding: <FileText size={14} className="text-blue-400" />,
  outline: <FileText size={14} className="text-green-400" />,
  config: <FileText size={14} className="text-text-disabled" />,
}

export function QuickFileSearch() {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const { setSelectedChapter, volumes, setContentPanelTab } = useProjectStore()

  // 快捷键 Cmd+P
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'p' && !e.shiftKey) {
        e.preventDefault()
        setIsOpen(true)
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [isOpen])

  // 从项目章节数据构建文件列表
  const allChapters = volumes.flatMap((v) => v.chapters)
  const fileList = allChapters
    .filter((c) => c.path)
    .map((c) => ({
      path: c.path,
      chapter: c,
      type: 'chapter' as const,
      status: c.status,
      title: c.title,
    }))

  // 合并模拟文件
  const allFiles = [
    ...fileList,
    ...mockAllFiles
      .filter((f) => f.type !== 'chapter')
      .map((f) => ({ ...f, chapter: undefined, status: undefined as any, title: f.path })),
  ]

  const filtered = query
    ? allFiles.filter(
        (f) =>
          f.path.toLowerCase().includes(query.toLowerCase()) ||
          (f.title && f.title.toLowerCase().includes(query.toLowerCase()))
      )
    : allFiles

  const handleOpen = (file: (typeof allFiles)[0]) => {
    if (file.chapter) {
      setSelectedChapter(file.chapter)
      setContentPanelTab('content')
    }
    setIsOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[selectedIndex]) handleOpen(filtered[selectedIndex])
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />

      <div className="relative glass-panel rounded-xl w-[520px] max-h-[360px] flex flex-col overflow-hidden animate-fade-in shadow-2xl">
        {/* 搜索栏 */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border-subtle">
          <Search size={16} className="text-text-tertiary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="搜索文件... (输入文件名或章节名)"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-disabled outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] bg-white/5 text-text-disabled border border-border-subtle">
            esc
          </kbd>
        </div>

        {/* 文件列表 */}
        <div className="flex-1 overflow-y-auto py-2">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-text-disabled">
              没有找到匹配的文件
            </div>
          )}

          {filtered.map((file, idx) => {
            const pathParts = file.path.split('/')
            const parentDir = pathParts.slice(0, -1).join('/')
            const filename = pathParts[pathParts.length - 1]

            return (
              <button
                key={file.path}
                onClick={() => handleOpen(file)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors',
                  idx === selectedIndex
                    ? 'bg-orange-500/15 border-l-2 border-orange-500'
                    : 'border-l-2 border-transparent hover:bg-white/5'
                )}
              >
                <span className="flex-shrink-0">
                  {file.type === 'chapter' && file.status === 'drafting' ? (
                    <FileEdit size={14} className="text-orange-400" />
                  ) : file.type === 'chapter' && file.status === 'planned' ? (
                    <FileClock size={14} className="text-text-disabled" />
                  ) : (
                    typeIcons[file.type] || <FileText size={14} className="text-text-disabled" />
                  )}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-text-primary truncate">
                      {file.title || filename}
                    </span>
                    {file.type === 'chapter' && file.status === 'drafting' && (
                      <span className="text-[9px] text-orange-400/70 flex-shrink-0">写作中</span>
                    )}
                  </div>
                  <div className="text-[10px] text-text-disabled truncate mt-0.5">
                    {parentDir}/{filename}
                  </div>
                </div>

                {idx === selectedIndex && (
                  <ArrowRight size={14} className="text-text-disabled flex-shrink-0" />
                )}
              </button>
            )
          })}
        </div>

        {/* 底部 */}
        <div className="px-4 py-2 border-t border-border-subtle flex items-center gap-3 text-[10px] text-text-disabled">
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">↑↓</kbd>
            导航
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Enter</kbd>
            打开
          </span>
          <span className="ml-auto">{filtered.length} 个文件</span>
        </div>
      </div>
    </div>
  )
}

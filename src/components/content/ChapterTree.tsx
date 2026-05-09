import { useProjectStore } from '@/stores/useProjectStore'
import type { VolumeInfo, ChapterInfo } from '@/types'
import { ChevronRight, ChevronDown, FileText, FileEdit, FileClock, Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export function ChapterTree() {
  const { volumes, setSelectedChapter, selectedChapter } = useProjectStore()
  const [expandedVolumes, setExpandedVolumes] = useState<Set<string>>(
    new Set(['vol-1'])
  )

  const toggleVolume = (id: string) => {
    setExpandedVolumes((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const getStatusIcon = (status: ChapterInfo['status']) => {
    switch (status) {
      case 'completed':
        return <FileText size={12} className="text-success flex-shrink-0" />
      case 'drafting':
        return <FileEdit size={12} className="text-orange-400 flex-shrink-0" />
      case 'planned':
        return <FileClock size={12} className="text-text-disabled flex-shrink-0" />
      case 'revised':
        return <FileText size={12} className="text-info flex-shrink-0" />
    }
  }

  const getStatusLabel = (status: ChapterInfo['status']) => {
    switch (status) {
      case 'completed': return ''
      case 'drafting': return '写作中'
      case 'planned': return '仅大纲'
      case 'revised': return '已修订'
    }
  }

  const getTotalWords = (chapters: ChapterInfo[]) =>
    chapters.reduce((sum, c) => sum + c.wordCount, 0)

  const getCompletedChapters = (chapters: ChapterInfo[]) =>
    chapters.filter((c) => c.status === 'completed' || c.status === 'revised').length

  return (
    <div className="h-full overflow-y-auto py-2">
      {volumes.map((volume) => {
        const totalWords = getTotalWords(volume.chapters)
        const completed = getCompletedChapters(volume.chapters)
        const total = volume.chapters.length
        const progress = total > 0 ? (completed / total) * 100 : 0

        return (
          <div key={volume.id}>
            {/* 卷标题 */}
            <button
              onClick={() => toggleVolume(volume.id)}
              className={cn(
                'w-full flex items-center gap-1.5 px-3 py-2 text-xs transition-colors',
                'hover:bg-white/5'
              )}
            >
              {expandedVolumes.has(volume.id) ? (
                <ChevronDown size={12} className="text-text-tertiary" />
              ) : (
                <ChevronRight size={12} className="text-text-tertiary" />
              )}
              <span className="font-medium text-text-secondary">
                {volume.title}
              </span>
              <span className="ml-auto text-[10px] text-text-disabled">
                {completed}/{total}
              </span>
            </button>

            {/* 进度条 */}
            {expandedVolumes.has(volume.id) && (
              <div className="px-6 pb-1">
                <div className="flex items-center justify-between text-[10px] text-text-disabled mb-1">
                  <span>进度</span>
                  <span>{totalWords.toLocaleString()} 字</span>
                </div>
                <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-orange-400 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* 章节列表 */}
            {expandedVolumes.has(volume.id) && (
              <div className="pb-2">
                {volume.chapters.map((chapter) => (
                  <button
                    key={chapter.id}
                    onClick={() => setSelectedChapter(chapter)}
                    className={cn(
                      'w-full flex items-center gap-2 pl-10 pr-3 py-1.5 text-xs transition-colors',
                      'hover:bg-white/5',
                      selectedChapter?.id === chapter.id
                        ? 'bg-orange-500/10 border-l-2 border-l-orange-500'
                        : 'border-l-2 border-l-transparent'
                    )}
                  >
                    {getStatusIcon(chapter.status)}
                    <span
                      className={cn(
                        'truncate',
                        selectedChapter?.id === chapter.id
                          ? 'text-orange-400'
                          : 'text-text-secondary'
                      )}
                    >
                      {chapter.title}
                    </span>
                    {chapter.status === 'drafting' && (
                      <span className="ml-auto text-[9px] text-orange-400/70 flex-shrink-0">
                        {getStatusLabel(chapter.status)}
                      </span>
                    )}
                    {chapter.status === 'planned' && (
                      <span className="ml-auto text-[9px] text-text-disabled flex-shrink-0">
                        {getStatusLabel(chapter.status)}
                      </span>
                    )}
                    {chapter.wordCount > 0 && (
                      <span className="text-[10px] text-text-disabled flex-shrink-0">
                        {chapter.wordCount.toLocaleString()}字
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}

      {/* 添加新卷 */}
      <button
        className={cn(
          'w-full flex items-center gap-1.5 px-4 py-2 text-xs',
          'text-text-disabled hover:text-text-secondary transition-colors'
        )}
      >
        <Plus size={12} />
        <span>添加新卷</span>
      </button>
    </div>
  )
}

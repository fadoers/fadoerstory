import { useProjectStore } from '@/stores/useProjectStore'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { ChapterTree } from './ChapterTree'
import { ContentPreview } from './ContentPreview'
import { ChapterWriter } from './ChapterWriter'
import { MemoryPanel } from '@/components/memory/MemoryPanel'
import { StyleFingerprintPanel } from '@/components/analysis/StyleFingerprintPanel'
import { BatchReplacePanel } from '@/components/tools/BatchReplacePanel'
import { FolderTree, FileText, Brain, BarChart3, Plus, Target, TrendingUp, Flame, Calendar, Wrench } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState } from 'react'
import { getWritingStats } from '@/services/wordcount'
import { generateChapterTemplate } from '@/services/chapter-tools'
import type { ChapterInfo } from '@/types'

const tabs = [
  { id: 'directory', label: '目录', icon: FolderTree },
  { id: 'content', label: '内容', icon: FileText },
  { id: 'memory', label: '记忆', icon: Brain },
  { id: 'stats', label: '统计', icon: BarChart3 },
  { id: 'tools', label: '工具', icon: Wrench },
]

export function ContentPanel() {
  const { contentPanelTab, setContentPanelTab, selectedChapter, volumes, setVolumes } = useProjectStore()
  const [editingChapter, setEditingChapter] = useState(false)

  const handleNewChapter = () => {
    const chNum = volumes.flatMap((v) => v.chapters).length + 1
    const newChapter: ChapterInfo = {
      id: `ch-${Date.now()}`,
      projectId: 'project-demo',
      title: `第${chNum}章 (待命名)`,
      volumeId: volumes[volumes.length - 1]?.id || 'vol-1',
      order: chNum,
      wordCount: 0,
      status: 'drafting',
      path: `chapters/vol-01/ch-${String(chNum).padStart(3, '0')}.md`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const template = generateChapterTemplate(newChapter, {
      includeCharacters: true,
      includeForeshadowing: true,
      includeGoals: true,
      includeSceneOutline: true,
      targetWords: 4000,
    })
    // 更新 volumes
    const newVolumes = volumes.map((v) =>
      v.id === newChapter.volumeId
        ? { ...v, chapters: [...v.chapters, newChapter] }
        : v
    )
    setVolumes(newVolumes)
    useProjectStore.getState().setSelectedChapter(newChapter)
    setContentPanelTab('content')
    setEditingChapter(true)
    // 存储模板用于编辑器
    sessionStorage.setItem(`template-${newChapter.id}`, template.content)
  }

  return (
    <div className="flex flex-col h-full bg-bg-secondary/50 glass-panel-light">
      {/* 标签页切换 */}
      <div className="flex-shrink-0 border-b border-border-subtle">
        <div className="flex">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = contentPanelTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setContentPanelTab(tab.id)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs transition-colors relative',
                  isActive
                    ? 'text-orange-400'
                    : 'text-text-tertiary hover:text-text-secondary'
                )}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
                {isActive && (
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-orange-500 rounded-full" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-hidden">
        {contentPanelTab === 'directory' && <ChapterTree />}
        {contentPanelTab === 'content' && (
          selectedChapter ? (
            <ContentPreview chapter={selectedChapter} onEdit={() => setEditingChapter(true)} />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-text-disabled px-4">
              <FileText size={32} className="mb-3 opacity-40" />
              <p className="text-sm">选择一个章节查看内容</p>
              <p className="text-xs mt-1">在目录标签中选择章节</p>
            </div>
          )
        )}
        {contentPanelTab === 'memory' && <MemoryPanel />}
        {contentPanelTab === 'stats' && <StatsView />}
        {contentPanelTab === 'tools' && <ToolsView />}
      </div>

      {/* 底部操作栏 */}
      <div className="flex-shrink-0 p-3 border-t border-border-subtle space-y-1.5">
        {contentPanelTab === 'directory' && (
          <button onClick={() => handleNewChapter()} className="w-full h-8 flex items-center justify-center gap-1.5 rounded-md text-xs text-text-secondary hover:text-text-primary bg-white/5 hover:bg-white/10 border border-border-subtle transition-colors">
            <Plus size={13} />
            <span>新建章节（模板）</span>
          </button>
        )}
      </div>

      {/* 章节编辑器浮层 */}
      {editingChapter && selectedChapter && (
        <ChapterWriter
          chapter={selectedChapter}
          onClose={() => setEditingChapter(false)}
        />
      )}
    </div>
  )
}

function ToolsView() {
  const chapters = useProjectStore((s) => s.volumes.flatMap((v) => v.chapters))
  const files = chapters.filter((c) => c.path).map((c) => ({ path: c.path, name: c.title }))

  const handleBatchReplace = async (find: string, replace: string, filePaths: string[]) => {
    let modified = 0
    const errors: string[] = []
    for (const fp of filePaths) {
      try {
        if (window.electronAPI?.fs.readFile) {
          let content = await window.electronAPI.fs.readFile(fp)
          const count = content.split(find).length - 1
          if (count > 0) {
            content = content.replaceAll(find, replace)
            await window.electronAPI.fs.writeFile(fp, content)
            modified += count
          }
        }
      } catch (e) {
        errors.push(`${fp}: ${(e as Error).message}`)
      }
    }
    return { modified, errors }
  }

  return (
    <div className="h-full overflow-y-auto">
      <StyleFingerprintPanel />
      <div className="border-t border-border-subtle" />
      <BatchReplacePanel onReplace={handleBatchReplace} availableFiles={files.length > 0 ? files : [
        { path: 'chapters/vol-01/ch-001.md', name: '第1章' },
        { path: 'chapters/vol-01/ch-002.md', name: '第2章' },
        { path: 'chapters/vol-01/ch-003.md', name: '第3章' },
      ]} />
    </div>
  )
}

function StatsView() {
  const [dailyGoal, setDailyGoal] = useState(3000)
  const stats = getWritingStats()

  const totalWords = useProjectStore((s) => s.project?.currentWords || stats.totalWords)
  const targetWords = useProjectStore((s) => s.project?.targetWords || 500000)
  const progress = targetWords > 0 ? Math.round((totalWords / targetWords) * 100) : 0
  const goalProgress = dailyGoal > 0 ? Math.round((stats.todayWords / dailyGoal) * 100) : 0

  return (
    <div className="p-4 space-y-4">
      {/* 今日目标 */}
      <div className="glass-panel rounded-lg p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Target size={13} className="text-orange-400" />
            <h4 className="text-[11px] text-text-secondary font-medium">今日目标</h4>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setDailyGoal(Math.max(500, dailyGoal - 500))} className="text-[10px] text-text-disabled hover:text-text-secondary">-</button>
            <span className="text-[11px] text-orange-400 font-mono">{dailyGoal.toLocaleString()}</span>
            <button onClick={() => setDailyGoal(dailyGoal + 500)} className="text-[10px] text-text-disabled hover:text-text-secondary">+</button>
          </div>
        </div>
        <div className="h-2 rounded-full bg-white/5 overflow-hidden mb-2">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              goalProgress >= 100 ? 'bg-success' : 'bg-gradient-to-r from-orange-500 to-orange-400'
            )}
            style={{ width: `${Math.min(goalProgress, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-text-disabled">
            {stats.todayWords.toLocaleString()} / {dailyGoal.toLocaleString()} 字
          </span>
          <span className={goalProgress >= 100 ? 'text-success' : 'text-orange-400'}>
            {goalProgress}%
          </span>
        </div>
      </div>

      {/* 统计概览 */}
      <div className="glass-panel rounded-lg p-3">
        <div className="flex items-center gap-1.5 mb-3">
          <TrendingUp size={13} className="text-text-tertiary" />
          <h4 className="text-[11px] text-text-secondary font-medium">统计概览</h4>
        </div>
        <div className="space-y-2">
          <StatRow label="今日字数" value={`${stats.todayWords.toLocaleString()} 字`} highlight />
          <StatRow label="本周累计" value={`${stats.weekWords.toLocaleString()} 字`} />
          <StatRow label="本月累计" value={`${stats.monthWords.toLocaleString()} 字`} />
          <StatRow
            label="连续更新"
            value={
              <span className="flex items-center gap-1">
                <Flame size={11} className="text-orange-400" />
                {stats.streak} 天
              </span>
            }
            highlight
          />
        </div>
      </div>

      {/* 目标进度 */}
      <div className="glass-panel rounded-lg p-3">
        <div className="flex items-center gap-1.5 mb-2">
          <Calendar size={13} className="text-text-tertiary" />
          <h4 className="text-[11px] text-text-secondary font-medium">全书进度</h4>
        </div>
        <div className="h-2 rounded-full bg-white/5 overflow-hidden mb-2">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-orange-400 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-text-disabled">
            {totalWords.toLocaleString()} / {targetWords.toLocaleString()} 字
          </span>
          <span className="text-orange-400">{progress}%</span>
        </div>
        <p className="text-[10px] text-text-disabled mt-2">
          预计完成：2026-12-15
        </p>
      </div>

      {/* 全本统计 */}
      <div className="space-y-2">
        <StatRow label="总字数" value={`${stats.totalWords.toLocaleString()} 字`} />
        <StatRow label="已完成章节" value={`${stats.completedChapters} / ${useProjectStore.getState().volumes.flatMap((v) => v.chapters).length}`} />
        <StatRow label="平均章字数" value={`${stats.avgChapterWords.toLocaleString()} 字`} />
      </div>
    </div>
  )
}

function StatRow({ label, value, highlight }: { label: string; value: string | React.ReactNode; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-text-tertiary">{label}</span>
      <span className={cn('text-[11px]', highlight ? 'text-orange-400 font-medium' : 'text-text-secondary')}>
        {value}
      </span>
    </div>
  )
}

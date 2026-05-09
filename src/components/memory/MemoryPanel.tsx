import { useState, useEffect } from 'react'
import { useMemoryStore, saveMemory, removeMemory } from '@/stores/useMemoryStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { CharacterGraph } from './CharacterGraph'
import { cn } from '@/lib/utils'
import type { MemoryCategory, ProjectMemory } from '@/types'
import {
  Users, Globe, GitBranch, Eye, Clock, Palette,
  Plus, X, Edit3, Trash2, ChevronDown, ChevronRight, Check,
  AlertCircle, GitGraph
} from 'lucide-react'

const categoryConfig: Record<MemoryCategory, { label: string; icon: typeof Users; color: string }> = {
  character: { label: '人物', icon: Users, color: '#F97316' },
  worldview: { label: '世界观', icon: Globe, color: '#3B82F6' },
  plot: { label: '情节', icon: GitBranch, color: '#22C55E' },
  foreshadowing: { label: '伏笔', icon: Eye, color: '#8B5CF6' },
  timeline: { label: '时间线', icon: Clock, color: '#F59E0B' },
  style: { label: '风格', icon: Palette, color: '#EC4899' },
}

export function MemoryPanel() {
  const { memories, setMemories, setLoaded, isLoaded } = useMemoryStore()
  const projectId = useProjectStore((s) => s.project?.id) || ''
  const [activeCategory, setActiveCategory] = useState<MemoryCategory | 'all'>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'graph'>('list')

  useEffect(() => {
    if (isLoaded || !projectId) return
    const load = async () => {
      try {
        if (window.electronAPI?.memory) {
          const rows = await window.electronAPI.memory.getAll(projectId)
          const mapped: ProjectMemory[] = rows.map((r: any) => ({
            id: r.id, projectId: r.project_id, category: r.category, key: r.key,
            value: typeof r.value === 'string' ? JSON.parse(r.value) : r.value,
            version: r.version, status: r.status,
            sourceSessionIds: typeof r.source_session_ids === 'string' ? JSON.parse(r.source_session_ids) : (r.source_session_ids || []),
            confidence: r.confidence || 0.8, createdAt: r.created_at, updatedAt: r.updated_at,
          }))
          setMemories(mapped)
        }
        setLoaded(true)
      } catch { setLoaded(true) }
    }
    load()
  }, [projectId, isLoaded, setMemories, setLoaded])

  const filtered = activeCategory === 'all' ? memories : memories.filter((m) => m.category === activeCategory)

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 flex gap-0.5 px-3 py-2 border-b border-border-subtle overflow-x-auto items-center">
        <div className="flex gap-0.5 flex-1 overflow-x-auto">
          {(['all' as const, ...Object.keys(categoryConfig) as MemoryCategory[]]).map((cat) => {
            const config = cat === 'all' ? { label: '全部', icon: null, color: '#71717A' } : categoryConfig[cat]
            const count = cat === 'all' ? memories.length : memories.filter((m) => m.category === cat && m.status === 'active').length
            const Icon = config.icon
            return (
              <button key={cat} onClick={() => setActiveCategory(cat)}
                className={cn('flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] transition-colors',
                  activeCategory === cat ? 'text-white' : 'text-text-tertiary hover:text-text-secondary')}
                style={activeCategory === cat ? { backgroundColor: (config.color + '30'), color: config.color } : {}}
              >
                {Icon && <Icon size={11} />}
                {config.label} ({count})
              </button>
            )
          })}
        </div>
        <button onClick={() => setViewMode(viewMode === 'list' ? 'graph' : 'list')}
          className={cn('flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-md text-[10px] transition-colors',
            viewMode === 'graph' ? 'text-orange-400 bg-orange-500/10' : 'text-text-tertiary hover:text-text-secondary')}
          title={viewMode === 'list' ? '切换为关系图' : '切换为列表'}
        ><GitGraph size={13} /></button>
      </div>

      {viewMode === 'graph' ? (
        <div className="flex-1"><CharacterGraph /></div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {filtered.length === 0 && (
            <div className="text-center py-8 text-xs text-text-disabled">
              暂无记忆<br /><span className="text-[10px]">在对话中讨论设定后，AI 会自动提取</span>
            </div>
          )}
          {filtered.map((memory) => <MemoryCard key={memory.id} memory={memory} projectId={projectId} />)}
          {filtered.length > 0 && (
            <button onClick={() => setShowCreate(true)} className="w-full py-2 text-[10px] text-text-disabled hover:text-text-secondary flex items-center justify-center gap-1">
              <Plus size={11} /> 手动添加记忆
            </button>
          )}
        </div>
      )}

      {showCreate && <CreateMemoryDialog projectId={projectId} onClose={() => setShowCreate(false)} />}
    </div>
  )
}

function MemoryCard({ memory, projectId }: { memory: ProjectMemory; projectId: string }) {
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(memory.value.content)
  const config = categoryConfig[memory.category]
  const Icon = config.icon

  const handleSave = async () => {
    await saveMemory(projectId, memory.category, memory.key, editContent, memory.value.structured, memory.value.tags)
    setEditing(false)
  }
  const handleDelete = async () => { await removeMemory(memory.id) }
  const handleResolve = async (action: 'accept' | 'reject') => {
    if (action === 'reject') { await removeMemory(memory.id) }
    else {
      useMemoryStore.getState().updateMemory(memory.id, { status: 'active' as const })
      if (window.electronAPI?.memory) window.electronAPI.memory.updateStatus(memory.id, 'active')
    }
  }

  return (
    <div className={cn('rounded-lg border transition-colors', memory.status === 'conflicted' ? 'border-warning/30 bg-warning/5' : 'border-border-subtle bg-white/[0.02]')}>
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 px-3 py-2 text-left">
        {Icon && <Icon size={12} style={{ color: config.color }} />}
        <span className="text-xs text-text-secondary flex-1 truncate">{memory.key}</span>
        {memory.status === 'conflicted' && (
          <div className="flex items-center gap-1 flex-shrink-0">
            <button onClick={(e) => { e.stopPropagation(); handleResolve('accept') }} className="px-1.5 py-0.5 rounded text-[9px] bg-success/10 text-success hover:bg-success/20">接受</button>
            <button onClick={(e) => { e.stopPropagation(); handleResolve('reject') }} className="px-1.5 py-0.5 rounded text-[9px] bg-error/10 text-error hover:bg-error/20">拒绝</button>
          </div>
        )}
        <span className="text-[9px] text-text-disabled">v{memory.version}</span>
        {expanded ? <ChevronDown size={12} className="text-text-disabled" /> : <ChevronRight size={12} className="text-text-disabled" />}
      </button>

      {expanded && (
        <div className="px-3 pb-2.5 space-y-2">
          {editing ? (
            <>
              <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={4} className="form-input resize-none text-xs" />
              <div className="flex items-center gap-1.5">
                <button onClick={handleSave} className="text-[10px] text-orange-400 hover:text-orange-300 flex items-center gap-1"><Check size={11} /> 保存</button>
                <button onClick={() => setEditing(false)} className="text-[10px] text-text-disabled hover:text-text-secondary flex items-center gap-1"><X size={11} /> 取消</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[11px] text-text-secondary leading-relaxed">{memory.value.content}</p>
              {memory.value.tags && memory.value.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {memory.value.tags.map((tag) => <span key={tag} className="px-1.5 py-0.5 rounded text-[9px] bg-white/5 text-text-disabled">{tag}</span>)}
                </div>
              )}
              <div className="flex items-center gap-3 text-[10px]">
                <button onClick={() => { setEditContent(memory.value.content); setEditing(true) }} className="text-text-disabled hover:text-text-secondary flex items-center gap-1"><Edit3 size={10} /> 编辑</button>
                <button onClick={handleDelete} className="text-text-disabled hover:text-error flex items-center gap-1"><Trash2 size={10} /> 删除</button>
                <span className="text-text-disabled ml-auto">置信度: {Math.round(memory.confidence * 100)}%</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function CreateMemoryDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [category, setCategory] = useState<MemoryCategory>('character')
  const [key, setKey] = useState('')
  const [content, setContent] = useState('')
  const handleCreate = async () => {
    if (!key.trim() || !content.trim()) return
    await saveMemory(projectId, category, key, content, {}, [category])
    onClose()
  }
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative glass-panel rounded-xl w-[380px] overflow-hidden animate-fade-in">
        <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
          <h3 className="text-sm font-medium text-text-primary">添加记忆</h3>
          <button onClick={onClose}><X size={14} className="text-text-tertiary" /></button>
        </div>
        <div className="p-4 space-y-3">
          <select value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)} className="form-input text-xs">
            {Object.entries(categoryConfig).map(([cat, c]) => <option key={cat} value={cat}>{c.label}</option>)}
          </select>
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="标识 (如 character.liMing)" className="form-input text-xs" />
          <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="内容描述..." rows={4} className="form-input resize-none text-xs" />
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-border-subtle">
          <button onClick={onClose} className="btn-secondary text-xs">取消</button>
          <button onClick={handleCreate} className="btn-primary text-xs">创建</button>
        </div>
      </div>
    </div>
  )
}

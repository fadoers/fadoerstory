import { useState, useEffect, useRef } from 'react'
import { useSessionStore } from '@/stores/useSessionStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { SessionItem } from './SessionItem'
import { Search, Plus, ChevronDown, ChevronRight, FolderPlus, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { persistence } from '@/services/persistence'
import type { Session } from '@/types'
import { generateId } from '@/services/persistence'

export function SessionSidebar() {
  const { sessions, activeSessionId, setActiveSession, addSession } = useSessionStore()
  const { project, setWizardOpen } = useProjectStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set(['project-demo'])
  )

  const handleNewSession = () => {
    const newSession: Session = {
      id: generateId(),
      projectId: project?.id || 'project-demo',
      title: `新会话 ${sessions.length + 1}`,
      mode: 'edit',
      status: 'active',
      messageCount: 0,
      tokenUsage: { input: 0, output: 0, total: 0 },
      tags: [],
      pinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    addSession(newSession)
    setActiveSession(newSession.id)
  }

  const toggleProject = (id: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const filteredSessions = searchQuery
    ? sessions.filter((s) =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : sessions

  // 深度搜索：在消息内容中也搜索
  const [deepSearching, setDeepSearching] = useState(false)
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) return
    if (!persistence.isAvailable()) return
    clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(async () => {
      setDeepSearching(true)
      try {
        // 搜索所有会话的消息内容
        const allSessionIds = sessions.map((s) => s.id)
        for (const sid of allSessionIds) {
          const msgs = await persistence.getMessages(sid)
          const hasMatch = msgs.some((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
          if (hasMatch && !filteredSessions.find((s) => s.id === sid)) {
            // 匹配到的会话不在过滤结果中，强制包含
            const session = sessions.find((s) => s.id === sid)
            if (session) filteredSessions.push(session)
          }
        }
      } catch {}
      setDeepSearching(false)
    }, 500)
    return () => clearTimeout(searchTimeout.current)
  }, [searchQuery])

  return (
    <div className="flex flex-col h-full bg-bg-secondary/50 glass-panel-light">
      {/* 搜索栏 */}
      <div className="p-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索会话..."
            className={cn(
              'w-full h-8 pl-8 pr-3 rounded-md text-xs',
              'bg-white/5 border border-border-subtle',
              'text-text-primary placeholder:text-text-disabled',
              'focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20',
              'transition-colors'
            )}
          />
        </div>
      </div>

      {/* 新建按钮 */}
      <div className="px-3 pb-2 space-y-1.5">
        <button
          onClick={handleNewSession}
          className={cn(
            'w-full h-8 flex items-center justify-center gap-1.5 rounded-md',
            'text-xs text-text-secondary hover:text-text-primary',
            'bg-white/5 hover:bg-white/10 border border-border-subtle',
            'transition-colors'
          )}
        >
          <Plus size={14} />
          <span>新建会话</span>
        </button>
        <button
          onClick={() => setWizardOpen(true)}
          className={cn(
            'w-full h-8 flex items-center justify-center gap-1.5 rounded-md',
            'text-xs text-orange-400 hover:text-orange-300',
            'bg-orange-500/5 hover:bg-orange-500/10 border border-orange-500/15',
            'transition-colors'
          )}
        >
          <FolderPlus size={14} />
          <span>新建项目</span>
        </button>
      </div>

      {/* 会话列表 */}
      <div className="flex-1 overflow-y-auto px-2">
        {project && (
          <div className="mb-1">
            <button
              onClick={() => toggleProject(project.id)}
              className={cn('w-full flex items-center gap-1.5 px-2 py-1.5 rounded-md', 'text-xs text-text-tertiary hover:text-text-secondary', 'transition-colors')}
            >
              {expandedProjects.has(project.id) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span className="font-medium">📁 {project.name}</span>
              <span className="ml-auto text-text-disabled">{filteredSessions.length}</span>
            </button>

            {expandedProjects.has(project.id) &&
              filteredSessions.map((session) => (
                <SessionItem key={session.id} session={session} isActive={session.id === activeSessionId} onClick={() => setActiveSession(session.id)} />
              ))}
          </div>
        )}

        {filteredSessions.length === 0 && (
          <div className="text-center py-8 text-text-disabled text-xs">
            {searchQuery ? '没有找到匹配的会话' : '暂无会话'}
          </div>
        )}
      </div>

      {/* 底部状态 */}
      <div className="p-3 border-t border-border-subtle">
        <div className="text-xs text-text-disabled">
          共 {sessions.length} 个会话
        </div>
      </div>
    </div>
  )
}

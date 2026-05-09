import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useSessionStore } from '@/stores/useSessionStore'
import { useChatStore } from '@/stores/useChatStore'
import { MessageSquare, Pin } from 'lucide-react'
import { SessionContextMenu, RenameDialog, ConfirmDialog } from './SessionContextMenu'
import type { Session } from '@/types'
import { persistence } from '@/services/persistence'

interface SessionItemProps {
  session: Session
  isActive: boolean
  onClick: () => void
}

export function SessionItem({ session, isActive, onClick }: SessionItemProps) {
  const { removeSession, updateSession } = useSessionStore()
  const { clearMessages } = useChatStore()
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [showRename, setShowRename] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const modeColors = {
    plan: '#3B82F6',
    explore: '#8B5CF6',
    edit: '#F97316',
  }

  const modeLabels = {
    plan: '规划',
    explore: '探索',
    edit: '编辑',
  }

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return '刚刚'
    if (mins < 60) return `${mins}分钟前`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}小时前`
    return `${Math.floor(hours / 24)}天前`
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }

  const handleRename = (id: string, title: string) => {
    updateSession(id, { title })
    persistence.updateSession(id, { title }).catch(console.error)
  }

  const handleDelete = () => {
    persistence.deleteSession(session.id).catch(console.error)
    removeSession(session.id)
    if (isActive) clearMessages()
  }

  const handleArchive = () => {
    updateSession(session.id, {
      status: session.status === 'archived' ? 'active' : 'archived',
    })
    persistence.updateSession(session.id, { status: session.status === 'archived' ? 'active' : 'archived' }).catch(console.error)
  }

  const handleTogglePin = () => {
    updateSession(session.id, { pinned: !session.pinned })
    persistence.updateSession(session.id, { pinned: !session.pinned }).catch(console.error)
  }

  return (
    <>
      <div
        onClick={onClick}
        onContextMenu={handleContextMenu}
        className={cn(
          'group relative flex items-start gap-2 px-2 py-2 mx-1 rounded-md cursor-pointer',
          'transition-all duration-150',
          isActive
            ? 'glass-panel border-l-2 border-l-orange-500'
            : 'hover:bg-white/5 border-l-2 border-l-transparent'
        )}
      >
        <div
          className="flex-shrink-0 mt-0.5"
          style={{ color: modeColors[session.mode] }}
        >
          <MessageSquare size={14} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            {session.pinned && (
              <Pin size={10} className="text-orange-500 flex-shrink-0" />
            )}
            <span
              className={cn(
                'text-xs font-medium truncate',
                isActive ? 'text-text-primary' : 'text-text-secondary'
              )}
            >
              {session.title}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className="text-[10px] px-1 py-0 rounded"
              style={{
                backgroundColor: `${modeColors[session.mode]}20`,
                color: modeColors[session.mode],
              }}
            >
              {modeLabels[session.mode]}
            </span>
            <span className="text-[10px] text-text-disabled">
              {session.messageCount} 条
            </span>
            <span className="text-[10px] text-text-disabled">
              {timeAgo(session.updatedAt)}
            </span>
          </div>
        </div>
      </div>

      {contextMenu && (
        <SessionContextMenu
          session={session}
          position={contextMenu}
          onClose={() => setContextMenu(null)}
          onRename={() => setShowRename(true)}
          onArchive={handleArchive}
          onDelete={() => setShowDeleteConfirm(true)}
          onTogglePin={handleTogglePin}
        />
      )}

      {showRename && (
        <RenameDialog
          session={session}
          onConfirm={handleRename}
          onClose={() => setShowRename(false)}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmDialog
          title="删除会话"
          message={`确定要删除会话"${session.title}"吗？此操作不可撤销。`}
          onConfirm={handleDelete}
          onClose={() => setShowDeleteConfirm(false)}
        />
      )}
    </>
  )
}

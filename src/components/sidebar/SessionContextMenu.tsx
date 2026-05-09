import { useState, useRef, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Pencil, Archive, Trash2, Pin, PinOff } from 'lucide-react'
import type { Session } from '@/types'

interface SessionContextMenuProps {
  session: Session
  position: { x: number; y: number }
  onClose: () => void
  onRename: (session: Session) => void
  onArchive: (session: Session) => void
  onDelete: (session: Session) => void
  onTogglePin: (session: Session) => void
}

export function SessionContextMenu({
  session,
  position,
  onClose,
  onRename,
  onArchive,
  onDelete,
  onTogglePin,
}: SessionContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [onClose])

  const items = [
    {
      label: '重命名',
      icon: <Pencil size={12} />,
      action: () => onRename(session),
      danger: false,
    },
    {
      label: session.pinned ? '取消置顶' : '置顶',
      icon: session.pinned ? <PinOff size={12} /> : <Pin size={12} />,
      action: () => onTogglePin(session),
      danger: false,
    },
    {
      label: session.status === 'archived' ? '取消归档' : '归档',
      icon: <Archive size={12} />,
      action: () => onArchive(session),
      danger: false,
    },
    {
      label: '删除',
      icon: <Trash2 size={12} />,
      action: () => onDelete(session),
      danger: true,
    },
  ]

  return (
    <div className="fixed inset-0 z-[80]" onClick={onClose}>
      <div
        ref={menuRef}
        className="absolute glass-panel rounded-lg py-1 min-w-[140px] shadow-xl border border-border-subtle"
        style={{ left: position.x, top: position.y }}
      >
        {items.map((item) => (
          <button
            key={item.label}
            onClick={(e) => {
              e.stopPropagation()
              item.action()
              onClose()
            }}
            className={cn(
              'w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors',
              item.danger
                ? 'text-error hover:bg-error/10'
                : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}

interface RenameDialogProps {
  session: Session
  onConfirm: (sessionId: string, newTitle: string) => void
  onClose: () => void
}

export function RenameDialog({ session, onConfirm, onClose }: RenameDialogProps) {
  const [title, setTitle] = useState(session.title)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative glass-panel rounded-xl w-[320px] overflow-hidden animate-fade-in shadow-xl">
        <div className="px-4 py-3 border-b border-border-subtle">
          <h3 className="text-sm font-medium text-text-primary">重命名会话</h3>
        </div>
        <div className="px-4 py-3">
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onConfirm(session.id, title)
                onClose()
              }
              if (e.key === 'Escape') onClose()
            }}
            className="form-input"
            placeholder="输入新标题..."
          />
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-border-subtle">
          <button onClick={onClose} className="btn-secondary text-xs">取消</button>
          <button onClick={() => { onConfirm(session.id, title); onClose() }} className="btn-primary text-xs">确认</button>
        </div>
      </div>
    </div>
  )
}

interface ConfirmDialogProps {
  title: string
  message: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ title, message, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative glass-panel rounded-xl w-[320px] overflow-hidden animate-fade-in shadow-xl">
        <div className="px-4 py-3 border-b border-border-subtle">
          <h3 className="text-sm font-medium text-text-primary">{title}</h3>
        </div>
        <div className="px-4 py-3">
          <p className="text-xs text-text-secondary">{message}</p>
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-border-subtle">
          <button onClick={onClose} className="btn-secondary text-xs">取消</button>
          <button onClick={() => { onConfirm(); onClose() }} className="btn-primary text-xs">确认</button>
        </div>
      </div>
    </div>
  )
}

import { useChatStore } from '@/stores/useChatStore'
import { useSessionStore } from '@/stores/useSessionStore'
import { MessageList } from './MessageList'
import { InputArea } from './InputArea'
import { Pencil, Compass, ClipboardList } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SessionMode } from '@/types'

const modeIcons: Record<SessionMode, typeof Pencil> = {
  plan: ClipboardList,
  explore: Compass,
  edit: Pencil,
}

const modeLabels: Record<SessionMode, string> = {
  plan: '规划模式',
  explore: '探索模式',
  edit: '编辑模式',
}

export function ChatPanel() {
  const { mode, messages } = useChatStore()
  const { activeSessionId, sessions } = useSessionStore()
  const activeSession = sessions.find((s) => s.id === activeSessionId)
  const ModeIcon = modeIcons[mode]

  return (
    <div className="flex flex-col h-full">
      {/* 聊天头部 */}
      <div className="flex-shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-border-subtle bg-bg-secondary/30">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-medium text-text-primary truncate">
            {activeSession?.title || '新会话'}
          </h2>
          <span
            className={cn('flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px]')}
            style={{
              backgroundColor:
                mode === 'edit'
                  ? 'rgba(249,115,22,0.12)'
                  : mode === 'explore'
                  ? 'rgba(139,92,246,0.12)'
                  : 'rgba(59,130,246,0.12)',
              color:
                mode === 'edit'
                  ? '#F97316'
                  : mode === 'explore'
                  ? '#8B5CF6'
                  : '#3B82F6',
            }}
          >
            <ModeIcon size={11} />
            <span>{modeLabels[mode]}</span>
          </span>
        </div>

        <div className="flex items-center gap-1 text-xs text-text-disabled">
          <span>{messages.length} 条消息</span>
        </div>
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-hidden">
        <MessageList />
      </div>

      {/* 输入区域 */}
      <InputArea />
    </div>
  )
}

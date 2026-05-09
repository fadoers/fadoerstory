import { useEffect, useRef, useMemo } from 'react'
import { useChatStore } from '@/stores/useChatStore'
import { useSessionStore } from '@/stores/useSessionStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { MessageBubble } from './MessageBubble'
import { Pencil, Compass, ClipboardList, Sparkles, BookOpen, Users, Search } from 'lucide-react'
import type { Message } from '@/types'

interface MessageGroup {
  date: string
  dateLabel: string
  messages: (Message & { _isStreaming?: boolean })[]
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msgDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.floor((today.getTime() - msgDate.getTime()) / 86400000)

  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'
  if (diffDays < 7) return `${diffDays} 天前`
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', weekday: 'short' })
}

function groupMessagesByDate(messages: Message[], isStreaming: boolean): MessageGroup[] {
  if (messages.length === 0) return []

  const groups: MessageGroup[] = []
  let currentDate = ''
  let currentGroup: Message[] = []

  for (const msg of messages) {
    const dateStr = new Date(msg.createdAt).toDateString()
    if (dateStr !== currentDate) {
      if (currentGroup.length > 0) {
        groups.push({
          date: currentDate,
          dateLabel: formatDateLabel(currentGroup[0].createdAt),
          messages: currentGroup,
        })
      }
      currentDate = dateStr
      currentGroup = []
    }
    currentGroup.push(msg)
  }

  if (currentGroup.length > 0) {
    groups.push({
      date: currentDate,
      dateLabel: formatDateLabel(currentGroup[0].createdAt),
      messages: currentGroup,
    })
  }

  // Mark last message as streaming if applicable
  if (groups.length > 0 && isStreaming) {
    const lastGroup = groups[groups.length - 1]
    const lastMsg = lastGroup.messages[lastGroup.messages.length - 1]
    if (lastMsg.role === 'assistant') {
      ;(lastMsg as any)._isStreaming = true
    }
  }

  return groups
}

export function MessageList() {
  const { messages, isStreaming, isThinking, setMode, setInputText } = useChatStore()
  const { updateSessionMode, activeSessionId } = useSessionStore()
  const { setWizardOpen } = useProjectStore()
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const prevMsgCount = useRef(messages.length)

  const groups = useMemo(() => groupMessagesByDate(messages, isStreaming), [messages, isStreaming])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isStreaming])

  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' })
    }
    prevMsgCount.current = messages.length
  }, [messages.length])

  // 空状态
  if (messages.length === 0 && !isThinking) {
    return (
      <div className="h-full overflow-y-auto px-4 py-4">
        <div className="flex flex-col items-center justify-center h-full text-center">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-base font-medium text-text-primary mb-1">开始创作</h3>
          <p className="text-xs text-text-tertiary mb-6 max-w-xs">
            在下方输入框输入消息，使用 AI 辅助你的小说创作
          </p>

          <div className="grid grid-cols-2 gap-2 max-w-sm">
            <QuickAction
              icon={<ClipboardList size={14} />}
              label="规划大纲"
              desc="设计故事结构"
              onClick={() => {
                setInputText('/plan 帮我设计这本小说的大纲')
                setMode('plan')
                if (activeSessionId) updateSessionMode(activeSessionId, 'plan')
              }}
            />
            <QuickAction
              icon={<Compass size={14} />}
              label="探索灵感"
              desc="拓展创作思路"
              onClick={() => {
                setInputText('/explore 帮我头脑风暴一些有趣的剧情方向')
                setMode('explore')
                if (activeSessionId) updateSessionMode(activeSessionId, 'explore')
              }}
            />
            <QuickAction
              icon={<Users size={14} />}
              label="设计人物"
              desc="#character_design"
              onClick={() => setInputText('/character 帮我设计一个新角色')}
            />
            <QuickAction
              icon={<Sparkles size={14} />}
              label="文笔润色"
              desc="#style_polish"
              onClick={() => setInputText('#style_polish 帮我润色这段文字')}
            />
            <QuickAction
              icon={<Search size={14} />}
              label="检查文稿"
              desc="校对纠错"
              onClick={() => setInputText('#proofread 帮我检查错别字')}
            />
            <QuickAction
              icon={<BookOpen size={14} />}
              label="新建项目"
              desc="创建新小说"
              onClick={() => setWizardOpen(true)}
            />
          </div>

          <p className="text-[10px] text-text-disabled mt-6">
            提示：输入 / 查看命令 · @ 引用文件 · # 激活技能
          </p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="h-full overflow-y-auto px-4 py-4 space-y-4">
      {groups.map((group, gi) => (
        <div key={group.date}>
          {/* 日期分隔线 */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 h-px bg-border-subtle" />
            <span className="text-[10px] text-text-disabled flex-shrink-0">
              {group.dateLabel}
            </span>
            <div className="flex-1 h-px bg-border-subtle" />
          </div>

          {/* 消息 */}
          <div className="space-y-3">
            {group.messages.map((msg, mi) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isStreaming={
                  isStreaming &&
                  gi === groups.length - 1 &&
                  mi === group.messages.length - 1 &&
                  msg.role === 'assistant'
                }
              />
            ))}
          </div>
        </div>
      ))}

      {/* AI 思考中 */}
      {isThinking && (
        <div className="message-enter flex items-center gap-2 px-1 py-3">
          <div className="w-8 h-8 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
            <span className="text-sm">🤖</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl rounded-tl-sm bg-bg-tertiary/50">
            <span className="text-xs text-text-tertiary">AI 正在思考</span>
            <span className="thinking-dot" />
            <span className="thinking-dot" />
            <span className="thinking-dot" />
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}

function QuickAction({
  icon,
  label,
  desc,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  desc: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-border-subtle bg-white/[0.02] hover:bg-white/[0.05] hover:border-orange-500/20 transition-all text-center"
    >
      <span className="text-text-secondary">{icon}</span>
      <span className="text-xs text-text-secondary">{label}</span>
      <span className="text-[10px] text-text-disabled">{desc}</span>
    </button>
  )
}

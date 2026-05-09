import { useSessionStore } from '@/stores/useSessionStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { TitleBar } from './TitleBar'
import { SessionSidebar } from '@/components/sidebar/SessionSidebar'
import { ChatPanel } from '@/components/chat/ChatPanel'
import { ContentPanel } from '@/components/content/ContentPanel'
import { PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose } from 'lucide-react'
import { cn } from '@/lib/utils'

export function AppLayout() {
  const { isSidebarCollapsed, toggleSidebar } = useSessionStore()
  const { isContentPanelCollapsed, toggleContentPanel } = useProjectStore()

  return (
    <div className="flex flex-col h-full bg-bg-primary">
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        {/* 左侧会话列表 */}
        <div
          className={cn(
            'flex-shrink-0 border-r border-border-subtle transition-all duration-250 overflow-hidden',
            isSidebarCollapsed ? 'w-0 border-r-0' : 'w-[260px]'
          )}
          style={{ transition: 'width 250ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <SessionSidebar />
        </div>

        {/* 折叠按钮 - 左侧栏 */}
        <button
          onClick={toggleSidebar}
          className={cn(
            'absolute left-[260px] top-1/2 -translate-y-1/2 z-10 w-5 h-10',
            'flex items-center justify-center',
            'bg-bg-tertiary border border-border-subtle rounded-r-md',
            'text-text-tertiary hover:text-text-secondary transition-colors',
            isSidebarCollapsed && 'left-0'
          )}
          style={{
            left: isSidebarCollapsed ? '0px' : '260px',
            transition: 'left 250ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          title={isSidebarCollapsed ? '展开会话列表' : '折叠会话列表'}
        >
          {isSidebarCollapsed ? (
            <PanelLeftOpen size={12} />
          ) : (
            <PanelLeftClose size={12} />
          )}
        </button>

        {/* 中间聊天区 */}
        <div className="flex-1 flex flex-col min-w-0">
          <ChatPanel />
        </div>

        {/* 折叠按钮 - 右侧栏 */}
        <button
          onClick={toggleContentPanel}
          className={cn(
            'absolute right-[320px] top-1/2 -translate-y-1/2 z-10 w-5 h-10',
            'flex items-center justify-center',
            'bg-bg-tertiary border border-border-subtle rounded-l-md',
            'text-text-tertiary hover:text-text-secondary transition-colors',
            isContentPanelCollapsed && 'right-0'
          )}
          style={{
            right: isContentPanelCollapsed ? '0px' : '320px',
            transition: 'right 250ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          title={isContentPanelCollapsed ? '展开内容面板' : '折叠内容面板'}
        >
          {isContentPanelCollapsed ? (
            <PanelRightOpen size={12} />
          ) : (
            <PanelRightClose size={12} />
          )}
        </button>

        {/* 右侧内容面板 */}
        <div
          className={cn(
            'flex-shrink-0 border-l border-border-subtle overflow-hidden',
            isContentPanelCollapsed ? 'w-0 border-l-0' : 'w-[320px]'
          )}
          style={{ transition: 'width 250ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <ContentPanel />
        </div>
      </div>
    </div>
  )
}

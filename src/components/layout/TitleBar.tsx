import { useProjectStore } from '@/stores/useProjectStore'
import { useSessionStore } from '@/stores/useSessionStore'
import { useChatStore } from '@/stores/useChatStore'
import { Minus, Square, X, PanelLeft, PanelRight, Pencil, Compass, ClipboardList, Settings, ListTodo } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SessionMode } from '@/types'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useTaskStore } from '@/stores/useTaskStore'
import { useThemeStore, type Theme } from '@/stores/useThemeStore'

const modeConfig: Record<SessionMode, { icon: typeof Pencil; label: string; color: string }> = {
  plan: { icon: ClipboardList, label: '规划', color: '#3B82F6' },
  explore: { icon: Compass, label: '探索', color: '#8B5CF6' },
  edit: { icon: Pencil, label: '编辑', color: '#F97316' },
}

export function TitleBar() {
  const { project } = useProjectStore()
  const { toggleSidebar } = useSessionStore()
  const { mode, setMode } = useChatStore()
  const { toggleContentPanel } = useProjectStore()
  const { setOpen: openSettings } = useSettingsStore()
  const { togglePanel: toggleTaskPanel, tasks: taskList } = useTaskStore()
  const { theme, setTheme } = useThemeStore()

  const cycleTheme = () => {
    const themes: Theme[] = ['dark', 'black', 'eyecare']
    const idx = themes.indexOf(theme)
    setTheme(themes[(idx + 1) % themes.length])
  }

  const handleModeSwitch = () => {
    const modes: SessionMode[] = ['plan', 'explore', 'edit']
    const idx = modes.indexOf(mode)
    setMode(modes[(idx + 1) % modes.length])
  }

  const ModeIcon = modeConfig[mode].icon

  const handleWindowAction = (action: string) => {
    window.electronAPI?.window[action as keyof typeof window.electronAPI.window]?.()
  }

  return (
    <div className="drag-region flex items-center justify-between h-10 px-3 bg-bg-secondary border-b border-border-subtle flex-shrink-0">
      {/* 左侧：Logo + 项目名 */}
      <div className="flex items-center gap-3 no-drag">
        <span className="text-orange-500 font-bold text-sm tracking-wide">StoryCode</span>
        {project && (
          <>
            <span className="text-text-tertiary text-xs">|</span>
            <span className="text-text-secondary text-xs">{project.name}</span>
          </>
        )}
      </div>

      {/* 中间：模式切换 */}
      <div className="no-drag flex items-center gap-1">
        <button
          onClick={toggleSidebar}
          className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors"
          title="切换会话列表"
        >
          <PanelLeft size={14} />
        </button>

        <button
          onClick={handleModeSwitch}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium',
            'transition-all duration-200'
          )}
          style={{
            backgroundColor: `${modeConfig[mode].color}15`,
            color: modeConfig[mode].color,
            border: `1px solid ${modeConfig[mode].color}30`,
          }}
          title="切换工作模式 (Plan / Explore / Edit)"
        >
          <ModeIcon size={13} />
          <span>{modeConfig[mode].label}模式</span>
        </button>

        <button
          onClick={toggleContentPanel}
          className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors"
          title="切换内容面板"
        >
          <PanelRight size={14} />
        </button>

        <button
          onClick={toggleTaskPanel}
          className="relative w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors"
          title="任务面板"
        >
          <ListTodo size={14} />
          {taskList.filter((t) => t.status === 'running').length > 0 && (
            <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-orange-500" />
          )}
        </button>
      </div>

      {/* 右侧：设置 + 主题 + 窗口控制 */}
      <div className="no-drag flex items-center">
        <button
          onClick={cycleTheme}
          className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-text-secondary hover:bg-white/5 rounded-md transition-colors"
          title={`主题: ${theme === 'dark' ? '深色' : theme === 'black' ? '极黑' : '护眼'}`}
        >
          {theme === 'dark' ? '🌙' : theme === 'black' ? '🖤' : '🌿'}
        </button>
        <button
          onClick={() => openSettings(true)}
          className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-text-secondary hover:bg-white/5 rounded-md transition-colors"
          title="设置"
        >
          <Settings size={14} />
        </button>
        <button
          onClick={() => handleWindowAction('minimize')}
          className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-text-secondary hover:bg-white/5 rounded-md transition-colors"
        >
          <Minus size={14} />
        </button>
        <button
          onClick={() => handleWindowAction('maximize')}
          className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-text-secondary hover:bg-white/5 rounded-md transition-colors"
        >
          <Square size={12} />
        </button>
        <button
          onClick={() => handleWindowAction('close')}
          className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-white hover:bg-error/80 rounded-md transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

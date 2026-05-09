import { useState, useEffect, useCallback, useRef } from 'react'
import { useChatStore } from '@/stores/useChatStore'
import { useSessionStore } from '@/stores/useSessionStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useThemeStore } from '@/stores/useThemeStore'
import { collectExportData, exportAsMarkdown, exportAsJSON, exportAsTxt, downloadFile } from '@/services/export'
import { downloadEpub } from '@/services/epub'
import { cn } from '@/lib/utils'
import type { SessionMode } from '@/types'
import {
  Search,
  Pencil,
  Compass,
  ClipboardList,
  Settings,
  FileText,
  Plus,
  Sun,
  Users,
  BookOpen,
  GitBranch,
  ArrowRight,
  Keyboard,
  FileSearch,
  Download,
} from 'lucide-react'

interface CommandItem {
  id: string
  label: string
  description: string
  icon: React.ReactNode
  shortcut?: string
  category: string
  action: () => void
}

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const { setMode, mode } = useChatStore()
  const { toggleSidebar } = useSessionStore()
  const { toggleContentPanel, project } = useProjectStore()
  const { setOpen: openSettings } = useSettingsStore()
  const { theme, setTheme } = useThemeStore()

  // 注册全局快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsOpen((prev) => !prev)
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  // 打开时聚焦输入框
  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [isOpen])

  const commands: CommandItem[] = [
    {
      id: 'mode-plan',
      label: '切换到规划模式',
      description: '制定大纲和设计方案',
      icon: <ClipboardList size={16} />,
      category: '模式',
      action: () => { setMode('plan'); setIsOpen(false) },
    },
    {
      id: 'mode-explore',
      label: '切换到探索模式',
      description: '发散创意和深入研究',
      icon: <Compass size={16} />,
      category: '模式',
      action: () => { setMode('explore'); setIsOpen(false) },
    },
    {
      id: 'mode-edit',
      label: '切换到编辑模式',
      description: '打磨和优化文本',
      icon: <Pencil size={16} />,
      category: '模式',
      action: () => { setMode('edit'); setIsOpen(false) },
    },
    {
      id: 'new-session',
      label: '新建会话',
      description: '创建新的聊天会话',
      icon: <Plus size={16} />,
      shortcut: '⌘N',
      category: '会话',
      action: () => { setIsOpen(false) },
    },
    {
      id: 'toggle-sidebar',
      label: '切换会话列表',
      description: '显示或隐藏左侧会话列表',
      icon: <BookOpen size={16} />,
      shortcut: '⌘B',
      category: '视图',
      action: () => { toggleSidebar(); setIsOpen(false) },
    },
    {
      id: 'toggle-content',
      label: '切换内容面板',
      description: '显示或隐藏右侧内容面板',
      icon: <FileText size={16} />,
      shortcut: '⌘⇧B',
      category: '视图',
      action: () => { toggleContentPanel(); setIsOpen(false) },
    },
    {
      id: 'character-design',
      label: '人物角色设计',
      description: '使用 character_design 技能',
      icon: <Users size={16} />,
      category: '技能',
      action: () => { setIsOpen(false) },
    },
    {
      id: 'worldbuilding',
      label: '世界观构建',
      description: '使用 worldbuilding 技能',
      icon: <Sun size={16} />,
      category: '技能',
      action: () => { setIsOpen(false) },
    },
    {
      id: 'outline',
      label: '大纲设计',
      description: '使用 outline_creator 技能',
      icon: <GitBranch size={16} />,
      category: '技能',
      action: () => { setIsOpen(false) },
    },
    {
      id: 'settings',
      label: '打开设置',
      description: '配置 API 和应用选项',
      icon: <Settings size={16} />,
      shortcut: '⌘,',
      category: '系统',
      action: () => { openSettings(true); setIsOpen(false) },
    },
    {
      id: 'shortcuts',
      label: '键盘快捷键',
      description: '查看所有快捷键',
      icon: <Keyboard size={16} />,
      category: '帮助',
      action: () => { setIsOpen(false) },
    },
  ]

  // 动态添加搜索命令（因为它们打开其他面板）
  const searchCommands: CommandItem[] = []
  searchCommands.push({
    id: 'search-content',
    label: '全文搜索',
    description: '正则搜索项目文件内容 (Cmd+Shift+F)',
    icon: <FileSearch size={16} />,
    shortcut: '⌘⇧F',
    category: '搜索',
    action: () => { setIsOpen(false); },
  })
  searchCommands.push({
    id: 'search-file',
    label: '快速打开文件',
    description: '按文件名搜索并打开文件 (Cmd+P)',
    icon: <Search size={16} />,
    shortcut: '⌘P',
    category: '搜索',
    action: () => { setIsOpen(false); },
  })

  // 导出命令
  const handleExport = async (format: 'markdown' | 'json' | 'txt') => {
    setIsOpen(false)
    const projectName = project?.name || 'novel'
    const projectId = project?.id || 'project-demo'
    try {
      const { chapters, sessions, messages, memories } = await collectExportData(projectId)
      let content: string; let filename: string; let mime: string
      switch (format) {
        case 'markdown':
          content = exportAsMarkdown(chapters, sessions, messages, memories, projectName, { format: 'markdown', includeConversations: true, includeMemories: true, includeMetadata: true })
          filename = `${projectName}-full.md`; mime = 'text/markdown'; break
        case 'json':
          content = exportAsJSON(chapters, sessions, messages, memories, projectName)
          filename = `${projectName}-backup.json`; mime = 'application/json'; break
        case 'txt':
          content = exportAsTxt(chapters)
          filename = `${projectName}.txt`; mime = 'text/plain'; break
      }
      downloadFile(content, filename, mime)
    } catch (e) { console.error('导出失败:', e) }
  }

  searchCommands.push({ id: 'export-markdown', label: '导出 Markdown', description: '导出小说正文+设定+会话', icon: <Download size={16} />, category: '导出', action: () => handleExport('markdown') })
  searchCommands.push({ id: 'export-json', label: '导出 JSON 备份', description: '完整项目备份文件', icon: <Download size={16} />, category: '导出', action: () => handleExport('json') })
  searchCommands.push({ id: 'export-txt', label: '导出纯文本', description: '仅导出小说正文', icon: <Download size={16} />, category: '导出', action: () => handleExport('txt') })
  searchCommands.push({ id: 'export-epub', label: '导出 EPUB', description: '生成 .epub 电子书文件', icon: <Download size={16} />, category: '导出', action: async () => {
    setIsOpen(false)
    try {
      const { chapters } = await collectExportData(project?.id || 'project-demo')
      await downloadEpub(project?.name || 'novel', 'Author', chapters)
    } catch (e) { console.error('EPUB 导出失败:', e) }
  } })

  const allCommands = [...commands, ...searchCommands]

  const filtered = query
    ? allCommands.filter(
        (c) =>
          c.label.toLowerCase().includes(query.toLowerCase()) ||
          c.description.toLowerCase().includes(query.toLowerCase()) ||
          c.category.toLowerCase().includes(query.toLowerCase())
      )
    : allCommands

  const executeCommand = useCallback((item: CommandItem) => {
    item.action()
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[selectedIndex]) {
        executeCommand(filtered[selectedIndex])
      }
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      {/* 遮罩 */}
      <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />

      {/* 面板 */}
      <div className="relative glass-panel rounded-xl w-[560px] max-h-[400px] overflow-hidden animate-fade-in shadow-2xl">
        {/* 搜索栏 */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border-subtle">
          <Search size={16} className="text-text-tertiary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="搜索命令、技能、设置..."
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-disabled outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] bg-white/5 text-text-disabled border border-border-subtle">
            esc
          </kbd>
        </div>

        {/* 命令列表 */}
        <div className="max-h-[300px] overflow-y-auto py-2">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-text-disabled">
              没有找到匹配的命令
            </div>
          )}

          {/* 按分类分组 */}
          {groupByCategory(filtered).map((group) => (
            <div key={group.category}>
              <div className="px-4 py-1.5 text-[10px] text-text-disabled font-medium uppercase tracking-wide">
                {group.category}
              </div>
              {group.items.map((item, idx) => {
                const globalIdx = filtered.indexOf(item)
                return (
                  <button
                    key={item.id}
                    onClick={() => executeCommand(item)}
                    onMouseEnter={() => setSelectedIndex(globalIdx)}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors',
                      globalIdx === selectedIndex
                        ? 'bg-orange-500/15 border-l-2 border-orange-500'
                        : 'border-l-2 border-transparent hover:bg-white/5'
                    )}
                  >
                    <span className="text-text-tertiary flex-shrink-0">
                      {item.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-text-primary">{item.label}</div>
                      <div className="text-xs text-text-disabled truncate">
                        {item.description}
                      </div>
                    </div>
                    {item.shortcut && (
                      <div className="flex items-center gap-0.5">
                        {item.shortcut.split('').map((key, i) => (
                          <kbd
                            key={i}
                            className="px-1 py-0.5 rounded text-[10px] bg-white/5 text-text-disabled border border-border-subtle"
                          >
                            {key}
                          </kbd>
                        ))}
                      </div>
                    )}
                    {globalIdx === selectedIndex && (
                      <ArrowRight size={14} className="text-text-disabled" />
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        {/* 底部提示 */}
        <div className="px-4 py-2 border-t border-border-subtle flex items-center gap-3 text-[10px] text-text-disabled">
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">↑↓</kbd>
            导航
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Enter</kbd>
            选择
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Esc</kbd>
            关闭
          </span>
        </div>
      </div>
    </div>
  )
}

function groupByCategory(items: CommandItem[]): { category: string; items: CommandItem[] }[] {
  const map = new Map<string, CommandItem[]>()
  for (const item of items) {
    const existing = map.get(item.category) || []
    existing.push(item)
    map.set(item.category, existing)
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }))
}

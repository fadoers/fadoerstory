import { useEffect, useRef, useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import type { SuggestionItem } from '@/types'

interface SuggestionPanelProps {
  items: SuggestionItem[]
  type: 'command' | 'file' | 'skill'
  onSelect: (item: SuggestionItem) => void
}

const typeLabels = {
  command: '命令',
  file: '文件',
  skill: '技能',
}

const typeIcons = {
  command: '/',
  file: '@',
  skill: '#',
}

export function SuggestionPanel({ items, type, onSelect }: SuggestionPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => Math.min(prev + 1, items.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => Math.max(prev - 1, 0))
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        if (items[selectedIndex]) {
          onSelect(items[selectedIndex])
        }
      }
    },
    [items, selectedIndex, onSelect]
  )

  useEffect(() => {
    setSelectedIndex(0)
  }, [items])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div
      ref={panelRef}
      className={cn(
        'mx-4 mb-1 rounded-lg overflow-hidden',
        'glass-panel'
      )}
    >
      {/* 头部 */}
      <div className="px-3 py-1.5 border-b border-border-subtle">
        <span className="text-[10px] text-text-disabled uppercase tracking-wide">
          {typeLabels[type]}
        </span>
      </div>

      {/* 列表 */}
      <div className="max-h-[240px] overflow-y-auto">
        {items.map((item, index) => (
          <button
            key={item.id}
            onClick={() => onSelect(item)}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors',
              index === selectedIndex
                ? 'bg-orange-500/15 border-l-2 border-l-orange-500'
                : 'border-l-2 border-l-transparent hover:bg-white/5'
            )}
          >
            <span className="text-xs font-mono text-orange-400 flex-shrink-0 w-5">
              {typeIcons[type]}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-text-primary truncate">
                {item.label}
              </div>
              {item.description && (
                <div className="text-[10px] text-text-disabled truncate mt-0.5">
                  {item.description}
                </div>
              )}
            </div>
            {item.type === 'file' && (
              <span className="text-[10px] text-text-disabled flex-shrink-0">
                📄
              </span>
            )}
            {item.type === 'skill' && (
              <span className="text-[10px] text-text-disabled flex-shrink-0">
                ⚡
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 底部提示 */}
      <div className="px-3 py-1 border-t border-border-subtle flex items-center gap-2 text-[10px] text-text-disabled">
        <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">↑↓</kbd>
        <span>选择</span>
        <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Enter</kbd>
        <span>确认</span>
        <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Esc</kbd>
        <span>取消</span>
      </div>
    </div>
  )
}



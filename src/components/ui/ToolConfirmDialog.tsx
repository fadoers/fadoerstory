import { cn } from '@/lib/utils'
import { AlertTriangle, Wrench, Check, X } from 'lucide-react'

interface ToolConfirmDialogProps {
  toolName: string
  toolDisplayName: string
  params: Record<string, unknown>
  onConfirm: () => void
  onCancel: () => void
}

export function ToolConfirmDialog({ toolName, toolDisplayName, params, onConfirm, onCancel }: ToolConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative glass-panel rounded-xl w-[420px] overflow-hidden animate-fade-in shadow-2xl">
        {/* 头部 */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border-subtle">
          <div className="w-8 h-8 rounded-full bg-warning/10 flex items-center justify-center">
            <AlertTriangle size={16} className="text-warning" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-text-primary">确认工具操作</h3>
            <p className="text-[11px] text-text-tertiary mt-0.5">此操作需要你的确认</p>
          </div>
        </div>

        {/* 内容 */}
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Wrench size={13} className="text-text-tertiary" />
            <span className="text-xs text-text-secondary font-mono">{toolName}</span>
            <span className="text-[10px] text-text-disabled">({toolDisplayName})</span>
          </div>

          <div className="glass-panel-light rounded-lg p-3">
            <div className="text-[10px] text-text-disabled mb-1.5 uppercase tracking-wide">参数</div>
            <div className="space-y-1">
              {Object.entries(params).map(([key, value]) => (
                <div key={key} className="flex items-start gap-2 text-[11px]">
                  <span className="text-orange-400 font-mono flex-shrink-0">{key}:</span>
                  <span className="text-text-secondary break-all">
                    {typeof value === 'string' ? (value.length > 100 ? value.slice(0, 100) + '...' : value) : JSON.stringify(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-text-tertiary bg-warning/5 rounded-lg p-2.5">
            <AlertTriangle size={12} className="text-warning flex-shrink-0 mt-0.5" />
            <span>此操作将修改文件内容，请确认后再继续。</span>
          </div>
        </div>

        {/* 按钮 */}
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-border-subtle">
          <button
            onClick={onCancel}
            className={cn(
              'h-8 px-4 rounded-lg text-xs flex items-center gap-1.5',
              'bg-white/5 text-text-secondary border border-border-subtle',
              'hover:text-text-primary hover:bg-white/8 transition-colors'
            )}
          >
            <X size={13} />
            取消
          </button>
          <button
            onClick={onConfirm}
            className="h-8 px-4 rounded-lg text-xs flex items-center gap-1.5 bg-orange-500 text-white hover:bg-orange-600 transition-colors"
          >
            <Check size={13} />
            确认执行
          </button>
        </div>
      </div>
    </div>
  )
}

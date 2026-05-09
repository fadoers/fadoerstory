import { useToastStore, type ToastType } from '@/stores/useToastStore'
import { cn } from '@/lib/utils'
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react'

const typeConfig: Record<ToastType, { icon: typeof CheckCircle; bg: string; border: string; text: string }> = {
  success: { icon: CheckCircle, bg: 'bg-success/10', border: 'border-success/20', text: 'text-success' },
  error: { icon: AlertCircle, bg: 'bg-error/10', border: 'border-error/20', text: 'text-error' },
  warning: { icon: AlertTriangle, bg: 'bg-warning/10', border: 'border-warning/20', text: 'text-warning' },
  info: { icon: Info, bg: 'bg-info/10', border: 'border-info/20', text: 'text-info' },
}

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-[360px]">
      {toasts.map((toast) => {
        const config = typeConfig[toast.type]
        const Icon = config.icon

        return (
          <div
            key={toast.id}
            className={cn(
              'glass-panel rounded-lg p-3 flex items-start gap-3',
              'animate-slide-in-right',
              config.bg,
              config.border
            )}
          >
            <Icon size={16} className={cn('flex-shrink-0 mt-0.5', config.text)} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-text-primary">{toast.title}</div>
              {toast.message && (
                <div className="text-[11px] text-text-tertiary mt-0.5">{toast.message}</div>
              )}
              {toast.action && (
                <button
                  onClick={toast.action.onClick}
                  className="text-[11px] text-orange-400 hover:text-orange-300 mt-1 font-medium"
                >
                  {toast.action.label}
                </button>
              )}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="flex-shrink-0 text-text-disabled hover:text-text-secondary transition-colors"
            >
              <X size={13} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

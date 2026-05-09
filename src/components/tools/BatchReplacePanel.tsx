import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Search, Replace, ArrowRight, AlertTriangle, Check, X } from 'lucide-react'

interface BatchReplaceProps {
  onReplace: (find: string, replace: string, files: string[]) => Promise<{ modified: number; errors: string[] }>
  availableFiles: { path: string; name: string }[]
}

export function BatchReplacePanel({ onReplace, availableFiles }: BatchReplaceProps) {
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
  const [result, setResult] = useState<{ modified: number; errors: string[] } | null>(null)
  const [executing, setExecuting] = useState(false)
  const [preview, setPreview] = useState<{ file: string; matches: number }[]>([])

  const toggleFile = (path: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedFiles.size === availableFiles.length) {
      setSelectedFiles(new Set())
    } else {
      setSelectedFiles(new Set(availableFiles.map((f) => f.path)))
    }
  }

  const handlePreview = () => {
    if (!find.trim()) return
    // 模拟预览
    const matches = availableFiles
      .filter((f) => selectedFiles.size === 0 || selectedFiles.has(f.path))
      .map((f) => ({ file: f.path, matches: Math.floor(Math.random() * 5) + 1 }))
      .filter((m) => m.matches > 0)
    setPreview(matches)
    setResult(null)
  }

  const handleExecute = async () => {
    if (!find.trim() || !replace.trim()) return
    setExecuting(true)
    try {
      const files = selectedFiles.size > 0
        ? Array.from(selectedFiles)
        : availableFiles.map((f) => f.path)
      const res = await onReplace(find, replace, files)
      setResult(res)
    } catch (e) {
      setResult({ modified: 0, errors: [(e as Error).message] })
    }
    setExecuting(false)
  }

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center gap-1.5">
        <Replace size={13} className="text-text-tertiary" />
        <h4 className="text-[11px] text-text-secondary font-medium">批量替换</h4>
      </div>

      {/* 输入 */}
      <div className="space-y-2">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="查找..."
            className="form-input text-xs pl-7 h-8"
          />
        </div>
        <div className="relative">
          <ArrowRight size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <input
            value={replace}
            onChange={(e) => setReplace(e.target.value)}
            placeholder="替换为..."
            className="form-input text-xs pl-7 h-8"
          />
        </div>
      </div>

      {/* 文件选择 */}
      <div className="max-h-[120px] overflow-y-auto space-y-0.5">
        <button onClick={toggleAll} className="text-[10px] text-text-disabled hover:text-text-secondary">
          {selectedFiles.size === availableFiles.length ? '取消全选' : '全选'}
        </button>
        {availableFiles.map((f) => (
          <button
            key={f.path}
            onClick={() => toggleFile(f.path)}
            className={cn(
              'w-full flex items-center gap-1.5 px-2 py-1 rounded text-[10px] text-left transition-colors',
              selectedFiles.has(f.path) ? 'bg-orange-500/10 text-orange-400' : 'text-text-tertiary hover:text-text-secondary'
            )}
          >
            <div className={cn('w-3 h-3 rounded border flex items-center justify-center flex-shrink-0',
              selectedFiles.has(f.path) ? 'border-orange-500 bg-orange-500/20' : 'border-text-disabled'
            )}>
              {selectedFiles.has(f.path) && <Check size={8} className="text-orange-400" />}
            </div>
            {f.name}
          </button>
        ))}
      </div>

      {/* 预览 */}
      {preview.length > 0 && !result && (
        <div className="glass-panel rounded-lg p-2.5">
          <h5 className="text-[10px] text-text-disabled mb-1">预览 ({preview.length} 个文件)</h5>
          {preview.map((p) => (
            <div key={p.file} className="text-[10px] text-text-secondary flex justify-between">
              <span className="truncate">{p.file.split('/').pop()}</span>
              <span className="text-orange-400">{p.matches} 处</span>
            </div>
          ))}
        </div>
      )}

      {/* 结果 */}
      {result && (
        <div className={cn('rounded-lg p-2.5', result.errors.length > 0 ? 'bg-error/5 border border-error/20' : 'bg-success/5 border border-success/20')}>
          <div className="flex items-center gap-1.5 text-[10px]">
            {result.errors.length > 0 ? <AlertTriangle size={11} className="text-error" /> : <Check size={11} className="text-success" />}
            <span className={result.errors.length > 0 ? 'text-error' : 'text-success'}>
              修改了 {result.modified} 处
            </span>
          </div>
          {result.errors.map((e, i) => (
            <div key={i} className="text-[9px] text-error mt-1 flex items-center gap-1">
              <X size={9} />{e}
            </div>
          ))}
        </div>
      )}

      {/* 按钮 */}
      <div className="flex gap-2">
        <button onClick={handlePreview} disabled={!find.trim()} className="flex-1 h-7 rounded-md text-[10px] bg-white/5 text-text-secondary border border-border-subtle hover:bg-white/8 disabled:opacity-30 transition-colors">
          预览
        </button>
        <button onClick={handleExecute} disabled={!find.trim() || !replace.trim() || executing} className="flex-1 h-7 rounded-md text-[10px] bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-30 transition-colors">
          {executing ? '执行中...' : '全部替换'}
        </button>
      </div>
    </div>
  )
}

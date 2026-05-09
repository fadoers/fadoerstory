import { useTaskStore, taskTemplates, type Task, type TaskStatus, type TaskTemplate } from '@/stores/useTaskStore'
import { executeTaskGraph, createTasksFromUserRequest } from '@/agent/task-runner'
import { generateId } from '@/services/persistence'
import { cn } from '@/lib/utils'
import {
  ListTodo, Plus, Play, Pause, X, Check, AlertCircle, Loader2,
  ClipboardList, Users, Sparkles, ChevronRight, Clock
} from 'lucide-react'
import { useState } from 'react'

const statusConfig: Record<TaskStatus, { icon: typeof Check; color: string; label: string }> = {
  pending: { icon: Clock, color: '#71717A', label: '等待中' },
  queued: { icon: Clock, color: '#71717A', label: '排队中' },
  running: { icon: Loader2, color: '#F97316', label: '运行中' },
  paused: { icon: Pause, color: '#F59E0B', label: '已暂停' },
  completed: { icon: Check, color: '#22C55E', label: '已完成' },
  failed: { icon: AlertCircle, color: '#EF4444', label: '失败' },
  cancelled: { icon: X, color: '#71717A', label: '已取消' },
}

export function TaskPanel() {
  const { tasks, isRunning, updateTask, addTask, clearCompleted, setIsRunning, setTasks } = useTaskStore()
  const [showTemplates, setShowTemplates] = useState(false)
  const [customInput, setCustomInput] = useState('')
  const [showCustomInput, setShowCustomInput] = useState(false)

  const activeTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'queued' || t.status === 'running')
  const completedTasks = tasks.filter((t) => t.status === 'completed')
  const failedTasks = tasks.filter((t) => t.status === 'failed')

  const handleAddFromTemplate = (template: TaskTemplate) => {
    const taskIdMap: Record<number, string> = {}
    const newTasks: Task[] = template.tasks.map((t, i) => {
      const id = generateId()
      taskIdMap[i] = id
      return {
        id,
        title: t.title,
        description: t.description,
        status: 'pending' as const,
        priority: t.priority,
        mode: t.mode,
        dependencies: t.dependencies.map((depRef) => {
          const idx = parseInt(depRef.split('-')[1])
          return taskIdMap[idx] || ''
        }).filter(Boolean),
        skillId: t.skillId,
        progress: 0,
        currentStep: '',
        createdAt: new Date().toISOString(),
      }
    })

    newTasks.forEach((t) => addTask(t))
    setShowTemplates(false)
  }

  const handleAddCustom = () => {
    if (!customInput.trim()) return
    const newTasks = createTasksFromUserRequest(customInput, tasks)
    newTasks.forEach((t) => addTask(t))
    setCustomInput('')
    setShowCustomInput(false)
  }

  const handleRunAll = async () => {
    const pending = tasks.filter((t) => t.status === 'pending' || t.status === 'failed')
    if (pending.length === 0) return
    await executeTaskGraph(pending)
  }

  const handleRunTask = async (task: Task) => {
    updateTask(task.id, { status: 'running', startedAt: new Date().toISOString() })
    await executeTaskGraph([task])
  }

  const handleCancelTask = (taskId: string) => {
    updateTask(taskId, { status: 'cancelled' })
  }

  return (
    <div className="flex flex-col h-full">
      {/* 头部 */}
      <div className="flex-shrink-0 flex items-center justify-between px-3 py-2.5 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <ListTodo size={14} className="text-text-tertiary" />
          <span className="text-xs font-medium text-text-secondary">
            任务 {tasks.length > 0 && `(${activeTasks.length}/${tasks.length})`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {activeTasks.length > 0 && !isRunning && (
            <button onClick={handleRunAll} className="h-7 px-2.5 rounded-md text-[10px] bg-orange-500 text-white hover:bg-orange-600 flex items-center gap-1 transition-colors">
              <Play size={11} /> 执行全部
            </button>
          )}
          {isRunning && (
            <span className="flex items-center gap-1 text-[10px] text-orange-400">
              <Loader2 size={11} className="animate-spin" /> 执行中
            </span>
          )}
          <button onClick={() => setShowTemplates(!showTemplates)} className="h-7 px-2 rounded-md text-[10px] text-text-tertiary hover:text-text-secondary bg-white/5 hover:bg-white/8 transition-colors">
            <Plus size={12} />
          </button>
        </div>
      </div>

      {/* 模板选择 */}
      {showTemplates && (
        <div className="flex-shrink-0 px-3 py-2 border-b border-border-subtle space-y-2">
          <p className="text-[10px] text-text-disabled">任务模板</p>
          {taskTemplates.map((tpl) => (
            <button
              key={tpl.name}
              onClick={() => handleAddFromTemplate(tpl)}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left bg-white/[0.02] hover:bg-white/5 border border-border-subtle transition-colors"
            >
              <ClipboardList size={12} className="text-orange-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] text-text-secondary">{tpl.name}</div>
                <div className="text-[10px] text-text-disabled">{tpl.description} · {tpl.tasks.length} 个子任务</div>
              </div>
              <ChevronRight size={12} className="text-text-disabled" />
            </button>
          ))}
          <button
            onClick={() => { setShowCustomInput(true); setShowTemplates(false) }}
            className="w-full text-[10px] text-text-disabled hover:text-text-secondary text-center py-1"
          >
            或自定义任务...
          </button>
        </div>
      )}

      {/* 自定义任务输入 */}
      {showCustomInput && (
        <div className="flex-shrink-0 px-3 py-2 border-b border-border-subtle">
          <textarea
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="输入需要执行的任务，AI 会自动拆分..."
            rows={2}
            className="form-input resize-none text-xs mb-2"
            autoFocus
          />
          <div className="flex justify-end gap-1.5">
            <button onClick={() => setShowCustomInput(false)} className="btn-secondary text-[10px] h-7">取消</button>
            <button onClick={handleAddCustom} className="btn-primary text-[10px] h-7">添加任务</button>
          </div>
        </div>
      )}

      {/* 任务列表 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-text-disabled">
            <ListTodo size={28} className="mb-2 opacity-30" />
            <p className="text-xs">暂无任务</p>
            <p className="text-[10px] mt-1">添加任务模板或输入自定义需求</p>
          </div>
        )}

        {tasks.map((task) => {
          const config = statusConfig[task.status]
          const StatusIcon = config.icon
          const isActive = task.status === 'running'

          return (
            <div
              key={task.id}
              className={cn(
                'rounded-lg border transition-colors',
                isActive ? 'border-orange-500/30 bg-orange-500/5' :
                task.status === 'completed' ? 'border-success/20 bg-success/[0.02]' :
                task.status === 'failed' ? 'border-error/20 bg-error/[0.02]' :
                'border-border-subtle bg-white/[0.02]'
              )}
            >
              <div className="px-3 py-2">
                <div className="flex items-start gap-2">
                  <StatusIcon
                    size={13}
                    className={cn('flex-shrink-0 mt-0.5', isActive && 'animate-spin')}
                    style={{ color: config.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-text-secondary font-medium truncate">
                        {task.title}
                      </span>
                      <span className="text-[9px] text-text-disabled">{config.label}</span>
                    </div>
                    {task.description && task.status !== 'completed' && (
                      <p className="text-[10px] text-text-disabled mt-0.5 truncate">{task.description}</p>
                    )}
                    {task.currentStep && task.status === 'running' && (
                      <p className="text-[10px] text-orange-400 mt-0.5">{task.currentStep}</p>
                    )}
                    {task.result && task.status === 'completed' && (
                      <p className="text-[10px] text-text-disabled mt-0.5 line-clamp-2">{task.result}</p>
                    )}
                    {task.error && (
                      <p className="text-[10px] text-error mt-0.5">{task.error}</p>
                    )}
                  </div>

                  {/* 操作 */}
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    {task.status === 'pending' && (
                      <button onClick={() => handleRunTask(task)} className="w-5 h-5 flex items-center justify-center text-text-tertiary hover:text-orange-400" title="执行">
                        <Play size={11} />
                      </button>
                    )}
                    {task.status === 'running' && (
                      <button onClick={() => handleCancelTask(task.id)} className="w-5 h-5 flex items-center justify-center text-text-tertiary hover:text-error" title="取消">
                        <X size={11} />
                      </button>
                    )}
                    {task.status === 'completed' && (
                      <button onClick={() => useTaskStore.getState().removeTask(task.id)} className="w-5 h-5 flex items-center justify-center text-text-disabled hover:text-text-secondary" title="移除">
                        <X size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {/* 进度条 */}
                {(task.status === 'running' || task.status === 'completed') && (
                  <div className="mt-1.5 ml-5">
                    <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          task.status === 'completed' ? 'bg-success' : 'bg-gradient-to-r from-orange-500 to-orange-400'
                        )}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* 底部 */}
      {completedTasks.length > 0 && (
        <div className="flex-shrink-0 px-3 py-2 border-t border-border-subtle flex items-center justify-between">
          <span className="text-[10px] text-text-disabled">{completedTasks.length} 个已完成</span>
          <button onClick={clearCompleted} className="text-[10px] text-text-disabled hover:text-text-secondary">
            清除已完成
          </button>
        </div>
      )}
    </div>
  )
}

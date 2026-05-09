import { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/useChatStore'
import { toast } from '@/stores/useToastStore'
import type { Message, ToolCall } from '@/types'
import { User, Bot, Wrench, ChevronDown, ChevronRight, Check, X, Loader2, Copy, RefreshCw } from 'lucide-react'

interface MessageBubbleProps {
  message: Message
  isStreaming?: boolean
}

function ToolCallCard({ toolCall }: { toolCall: ToolCall }) {
  const [expanded, setExpanded] = useState(false)

  const statusIcon = {
    pending: <Loader2 size={12} className="text-text-tertiary" />,
    running: <Loader2 size={12} className="text-orange-500 animate-spin" />,
    done: <Check size={12} className="text-success" />,
    error: <X size={12} className="text-error" />,
  }

  return (
    <div className="mt-1.5">
      <button
        onClick={() => setExpanded(!expanded)}
        className={cn(
          'flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px]',
          'bg-white/5 border border-border-subtle hover:bg-white/8',
          'transition-colors w-full text-left'
        )}
      >
        <Wrench size={11} className="text-text-tertiary flex-shrink-0" />
        <span className="text-text-secondary font-mono">{toolCall.name}</span>
        {statusIcon[toolCall.status]}
        {expanded ? (
          <ChevronDown size={11} className="text-text-disabled ml-auto" />
        ) : (
          <ChevronRight size={11} className="text-text-disabled ml-auto" />
        )}
      </button>

      {expanded && toolCall.result && (
        <div className="mt-1 px-2 py-1.5 rounded-md bg-bg-primary/50 border border-border-subtle">
          {toolCall.result.success ? (
            <pre className="text-[11px] text-text-tertiary font-mono whitespace-pre-wrap break-all">
              {JSON.stringify(toolCall.result.data, null, 2) || '执行成功'}
            </pre>
          ) : (
            <span className="text-[11px] text-error">
              {toolCall.result.error}
            </span>
          )}
          {toolCall.result.metadata && (
            <div className="text-[10px] text-text-disabled mt-1">
              耗时: {toolCall.result.metadata.duration}ms
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function MessageBubble({ message, isStreaming }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const isAssistant = message.role === 'assistant'
  const [copied, setCopied] = useState(false)
  const { messages, setMessages } = useChatStore()

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      toast.success('已复制到剪贴板')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('复制失败')
    }
  }, [message.content])

  const handleRegenerate = useCallback(() => {
    // 移除当前消息及其对应的用户消息
    const idx = messages.findIndex((m) => m.id === message.id)
    if (idx > 0 && messages[idx - 1]?.role === 'user') {
      const userMsg = messages[idx - 1]
      setMessages(messages.slice(0, idx - 1))
      // 将用户消息内容放回输入框
      useChatStore.getState().setInputText(userMsg.content)
      toast.info('已撤销，请重新发送')
    }
  }, [message.id, messages, setMessages])

  // 解析用户消息中的特殊前缀
  const parseUserContent = (content: string) => {
    const lines = content.split('\n')
    const commands: string[] = []
    const files: string[] = []
    const skills: string[] = []
    const textLines: string[] = []

    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.startsWith('/')) {
        commands.push(trimmed)
      } else if (trimmed.startsWith('@')) {
        files.push(trimmed)
      } else if (trimmed.startsWith('#')) {
        skills.push(trimmed)
      } else {
        textLines.push(line)
      }
    }

    return { commands, files, skills, text: textLines.join('\n') }
  }

  if (isUser) {
    const { commands, files, skills, text } = parseUserContent(message.content)
    return (
      <div className="message-enter flex items-start gap-2 px-1 justify-end">
        <div className="max-w-[85%]">
          {/* 结构化展示 */}
          {(commands.length > 0 || files.length > 0 || skills.length > 0) && (
            <div className="flex flex-wrap gap-1 mb-1.5 justify-end">
              {commands.map((c, i) => (
                <span
                  key={`cmd-${i}`}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/15 text-blue-400 border border-blue-500/20"
                >
                  {c}
                </span>
              ))}
              {files.map((f, i) => (
                <span
                  key={`file-${i}`}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-green-500/15 text-green-400 border border-green-500/20"
                >
                  📎 {f}
                </span>
              ))}
              {skills.map((s, i) => (
                <span
                  key={`skill-${i}`}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-purple-500/15 text-purple-400 border border-purple-500/20"
                >
                  ⚡ {s}
                </span>
              ))}
            </div>
          )}

          <div className="px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-orange-500/15 border border-orange-500/10">
            <div className="text-sm text-text-primary whitespace-pre-wrap break-words leading-relaxed">
              {text || message.content}
            </div>
          </div>
          <div className="text-[10px] text-text-disabled mt-1 text-right">
            {new Date(message.createdAt).toLocaleTimeString('zh-CN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>
        <div className="w-7 h-7 rounded-full bg-orange-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
          <User size={14} className="text-orange-400" />
        </div>
      </div>
    )
  }

  if (isAssistant) {
    return (
      <div className="message-enter flex items-start gap-2 px-1">
        <div className="w-7 h-7 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Bot size={14} className="text-orange-400" />
        </div>
        <div className="max-w-[85%] min-w-0">
          {/* 工具调用 */}
          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mb-2">
              {message.toolCalls.map((tc) => (
                <ToolCallCard key={tc.id} toolCall={tc} />
              ))}
            </div>
          )}

          {/* 消息内容 */}
          {(message.content || isStreaming) && (
            <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-bg-tertiary/50 border border-border-subtle">
              <div className="text-sm text-text-primary whitespace-pre-wrap break-words leading-relaxed">
                {message.content || ''}
                {isStreaming && (
                  <span className="inline-block w-1.5 h-4 bg-orange-500 ml-0.5 animate-pulse rounded-sm align-middle" />
                )}
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          {message.content && (
            <div className="flex items-center gap-2 mt-1.5 px-1">
              <button
                onClick={handleCopy}
                className="text-[10px] text-text-tertiary hover:text-text-secondary transition-colors flex items-center gap-1"
              >
                {copied ? <Check size={10} className="text-success" /> : <Copy size={10} />}
                {copied ? '已复制' : '复制'}
              </button>
              {!isStreaming && (
                <button
                  onClick={handleRegenerate}
                  className="text-[10px] text-text-tertiary hover:text-text-secondary transition-colors flex items-center gap-1"
                >
                  <RefreshCw size={10} />
                  重新生成
                </button>
              )}
              {message.tokenCount && (
                <span className="text-[10px] text-text-disabled ml-auto">
                  ~{message.tokenCount} tokens
                </span>
              )}
            </div>
          )}

          <div className="text-[10px] text-text-disabled mt-1">
            {new Date(message.createdAt).toLocaleTimeString('zh-CN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>
      </div>
    )
  }

  return null
}

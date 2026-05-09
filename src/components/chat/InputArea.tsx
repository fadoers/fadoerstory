import { useState, useRef, useCallback, useEffect } from 'react'
import { useChatStore } from '@/stores/useChatStore'
import { useSessionStore } from '@/stores/useSessionStore'
import { useProjectStore } from '@/stores/useProjectStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useSkillStore } from '@/stores/useSkillStore'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { SuggestionPanel } from './SuggestionPanel'
import { agentRuntime, commandHandlers } from '@/agent/runtime'
import { quickClassify } from '@/agent/intent'
import { autoPlanTasks, executeWithProgress } from '@/agent/task-runner'
import { useTaskStore } from '@/stores/useTaskStore'
import { useInputDraft } from '@/hooks/useInputDraft'
import { Send, Smile, Paperclip, X, Square } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SuggestionItem, Message, ToolCall } from '@/types'

// 模拟建议数据
const mockCommands: SuggestionItem[] = [
  { id: 'edit', label: '/edit', description: '切换到编辑模式', type: 'command' },
  { id: 'plan', label: '/plan', description: '切换到规划模式', type: 'command' },
  { id: 'explore', label: '/explore', description: '切换到探索模式', type: 'command' },
  { id: 'summarize', label: '/summarize', description: '总结当前会话', type: 'command' },
  { id: 'init', label: '/init', description: '初始化小说项目', type: 'command' },
  { id: 'character', label: '/character', description: '人物角色设计', type: 'command' },
  { id: 'outline', label: '/outline', description: '大纲生成与管理', type: 'command' },
  { id: 'polish', label: '/polish', description: '文笔润色', type: 'command' },
]

const mockFiles: SuggestionItem[] = [
  { id: 'ch1', label: 'chapters/vol-01/ch-001.md', description: '第1章 穿越异世 (5,234字)', type: 'file' },
  { id: 'ch2', label: 'chapters/vol-01/ch-002.md', description: '第2章 初入江湖 (4,891字)', type: 'file' },
  { id: 'ch3', label: 'chapters/vol-01/ch-003.md', description: '第3章 暗流涌动 (2,100字)', type: 'file' },
  { id: 'outline', label: 'assets/outlines/main.md', description: '主线大纲', type: 'file' },
  { id: 'char1', label: 'assets/characters/李明.md', description: '主角人物设定', type: 'file' },
  { id: 'world', label: 'assets/worldbuilding/setting.md', description: '世界观设定', type: 'file' },
]

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 2)
}

function getRecentMemoriesForContext(): string {
  const memories = useMemoryStore.getState().memories.filter((m) => m.status === 'active')
  if (memories.length === 0) return ''

  const categories: Record<string, string[]> = {}
  for (const m of memories) {
    const cat = m.category === 'character' ? '人物' : m.category === 'worldview' ? '世界观' : m.category === 'foreshadowing' ? '伏笔' : m.category === 'plot' ? '情节' : m.category
    if (!categories[cat]) categories[cat] = []
    categories[cat].push(`- ${m.key}: ${m.value.content.slice(0, 200)}`)
  }

  let result = ''
  for (const [cat, items] of Object.entries(categories)) {
    if (items.length > 5) {
      result += `\n### ${cat}（${items.length}项，展示前5项）\n`
      result += items.slice(0, 5).join('\n')
    } else {
      result += `\n### ${cat}\n`
      result += items.join('\n')
    }
  }

  return result || ''
}

export function InputArea() {
  const {
    inputText,
    referencedFiles,
    activeSkills,
    showSuggestionPanel,
    suggestionType,
    suggestionQuery,
    isStreaming,
    setInputText,
    addMessage,
    updateMessage,
    setIsThinking,
    setIsStreaming,
    addReferencedFile,
    removeReferencedFile,
    addActiveSkill,
    removeActiveSkill,
    setShowSuggestionPanel,
    setSuggestionType,
    setSuggestionQuery,
    clearInput,
  } = useChatStore()

  const { clearDraft } = useInputDraft()

  const clearAll = () => { clearAll(); clearDraft() }

  const activeSessionId = useSessionStore((s) => s.activeSessionId) || 'session-1'
  const updateSessionMode = useSessionStore((s) => s.updateSessionMode)
  const { skills, getActiveSkillPrompts, activateSkill, deactivateSkill } = useSkillStore()

  // 从技能注册表生成建议列表
  const skillSuggestions: SuggestionItem[] = skills.map((sk) => ({
    id: sk.name,
    label: `#${sk.name}`,
    description: sk.description,
    type: 'skill' as const,
    icon: sk.icon,
  }))

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([])

  // 自适应高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [inputText])

  // 处理输入，检测前缀触发
  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value
      setInputText(value)

      // 检测光标位置的前缀
      const cursorPos = e.target.selectionStart
      const textBeforeCursor = value.slice(0, cursorPos)

      // 查找最后一个特殊前缀
      const lastSlash = textBeforeCursor.lastIndexOf('/')
      const lastAt = textBeforeCursor.lastIndexOf('@')
      const lastHash = textBeforeCursor.lastIndexOf('#')

      // 检查是否是空格后的新词
      const spaceBefore = (idx: number) =>
        idx === 0 || textBeforeCursor[idx - 1] === ' ' || textBeforeCursor[idx - 1] === '\n'

      let matchIdx = -1
      let matchType: 'command' | 'file' | 'skill' | null = null

      if (lastSlash > lastAt && lastSlash > lastHash && spaceBefore(lastSlash)) {
        matchIdx = lastSlash
        matchType = 'command'
      } else if (lastAt > lastSlash && lastAt > lastHash && spaceBefore(lastAt)) {
        matchIdx = lastAt
        matchType = 'file'
      } else if (lastHash > lastSlash && lastHash > lastAt && spaceBefore(lastHash)) {
        matchIdx = lastHash
        matchType = 'skill'
      }

      if (matchType) {
        const query = textBeforeCursor.slice(matchIdx + 1).toLowerCase()
        const sourceMap = {
          command: mockCommands,
          file: mockFiles,
          skill: skillSuggestions,
        }
        const filtered = sourceMap[matchType].filter((item) =>
          item.label.slice(1).toLowerCase().includes(query)
        )
        setSuggestions(filtered.slice(0, 8))
        setShowSuggestionPanel(true)
        setSuggestionType(matchType)
        setSuggestionQuery(query)
      } else {
        setShowSuggestionPanel(false)
        setSuggestionType(null)
        setSuggestionQuery('')
      }
    },
    [setInputText, setShowSuggestionPanel, setSuggestionType, setSuggestionQuery]
  )

  // 选择建议项
  const handleSelectSuggestion = (item: SuggestionItem) => {
    const textarea = textareaRef.current
    if (!textarea) return

    const cursorPos = textarea.selectionStart
    const textBeforeCursor = inputText.slice(0, cursorPos)
    const textAfterCursor = inputText.slice(cursorPos)

    // 找到对应前缀位置
    let prefixChar = ''
    if (item.type === 'command') prefixChar = '/'
    else if (item.type === 'file') prefixChar = '@'
    else if (item.type === 'skill') prefixChar = '#'

    const lastPrefix = textBeforeCursor.lastIndexOf(prefixChar)
    const newBefore = textBeforeCursor.slice(0, lastPrefix) + item.label + ' '

    setInputText(newBefore + textAfterCursor)
    setShowSuggestionPanel(false)

    // 记录引用
    if (item.type === 'file') addReferencedFile(item.label)
    if (item.type === 'skill') {
      addActiveSkill(item.label.slice(1))
      activateSkill(item.label.slice(1))
    }

    // 恢复焦点
    setTimeout(() => {
      textarea.focus()
      const newPos = newBefore.length
      textarea.setSelectionRange(newPos, newPos)
    }, 0)
  }

  // 发送消息 - 自动意图识别 + 规划执行
  const handleSend = async () => {
    const text = inputText.trim()
    if (!text) return

    // 检查本地命令
    const firstWord = text.split(/\s+/)[0]
    if (firstWord.startsWith('/') && commandHandlers[firstWord]) {
      const handler = commandHandlers[firstWord]
      const args = text.slice(firstWord.length).trim()
      const result = await handler(args)
      
      if (typeof result === 'string') {
        // 命令有返回值，直接显示（如 /help, /plan 无参数, /summarize）
        addMessage({ id: `msg-${Date.now()}`, sessionId: activeSessionId, role: 'user', content: text, createdAt: new Date().toISOString() })
        clearAll()
        addMessage({ id: `msg-${Date.now() + 1}`, sessionId: activeSessionId, role: 'assistant', content: result, tokenCount: estimateTokens(result), createdAt: new Date().toISOString() })
        return
      }
      
      // 命令无返回值（null），说明带参数：先显示命令消息，再用参数内容继续
      addMessage({ id: `msg-${Date.now()}`, sessionId: activeSessionId, role: 'user', content: text, createdAt: new Date().toISOString() })
      if (args) {
        // 把参数作为实际消息内容继续处理
        await processMessage(args, true)
      } else {
        clearAll()
      }
      return
    }

    await processMessage(text, false)
  }

  const processMessage = async (messageText: string, isCommandFollowUp: boolean) => {
    if (!messageText.trim()) return

    const isConfigured = useSettingsStore.getState().isConfigured
    const intent = quickClassify(messageText)

    // 复杂任务：自动规划 + 执行
    if (intent.type === 'task' && isConfigured) {
      const userMsgId = `msg-${Date.now()}`
      const statusMsgId = `msg-${Date.now() + 1}`

      if (!isCommandFollowUp) {
        addMessage({ id: userMsgId, sessionId: activeSessionId, role: 'user', content: messageText, createdAt: new Date().toISOString() })
        clearAll()
      }
      setIsThinking(true)

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      try {
        const { tasks, planMessage } = await autoPlanTasks(messageText)
        addMessage({ id: statusMsgId, sessionId: activeSessionId, role: 'assistant', content: planMessage, createdAt: new Date().toISOString() })
        setIsThinking(false)
        setIsStreaming(true)

        let progressText = planMessage + '\n\n'
        for await (const progress of executeWithProgress(tasks, controller.signal)) {
          switch (progress.type) {
            case 'task_started':
              progressText += `\n▶ ${progress.taskTitle}`
              updateMessage(statusMsgId, { content: progressText }); break
            case 'task_completed':
              progressText += `\n✅ ${progress.taskTitle}`
              updateMessage(statusMsgId, { content: progressText }); break
            case 'task_failed':
              progressText += `\n❌ ${progress.taskTitle}`
              updateMessage(statusMsgId, { content: progressText }); break
            case 'all_done':
              updateMessage(statusMsgId, { content: progress.message || progressText, tokenCount: estimateTokens(progress.message || '') }); break
          }
        }
      } catch (e) {
        updateMessage(statusMsgId, { content: `任务执行失败: ${(e as Error).message}` })
      } finally {
        setIsStreaming(false)
        abortRef.current = null
      }
      return
    }

    // 未配置 API
    if (!isConfigured) {
      sendMockResponse(messageText, isCommandFollowUp)
      return
    }

    const userMsgId = `msg-${Date.now()}`
    const assistantMsgId = `msg-${Date.now() + 1}`

    if (!isCommandFollowUp) {
      addMessage({ id: userMsgId, sessionId: activeSessionId, role: 'user', content: messageText, createdAt: new Date().toISOString() })
      clearAll()
    }
    setIsThinking(true)

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const { messages, mode } = useChatStore.getState()
    const conversationHistory = messages
      .filter((m) => m.id !== userMsgId)
      .map((m) => ({ role: m.role as 'user' | 'assistant' | 'system', content: m.content }))

    try {
      let fullText = ''
      const toolCalls: ToolCall[] = []

      addMessage({ id: assistantMsgId, sessionId: activeSessionId, role: 'assistant', content: '', createdAt: new Date().toISOString() })
      setIsThinking(false)
      setIsStreaming(true)

      for await (const chunk of agentRuntime.run(messageText, {
        mode,
        projectName: useProjectStore.getState().project?.name,
        projectType: useProjectStore.getState().project?.type,
        skillPrompt: getActiveSkillPrompts(),
        recentMemories: getRecentMemoriesForContext(),
        conversationHistory,
      }, controller.signal)) {
        switch (chunk.type) {
          case 'text': fullText += chunk.content; updateMessage(assistantMsgId, { content: fullText }); break
          case 'tool_start': toolCalls.push({ id: chunk.id, name: chunk.name, arguments: chunk.arguments, status: 'running' }); updateMessage(assistantMsgId, { toolCalls: [...toolCalls] }); break
          case 'tool_end': { const tc = toolCalls.find((t) => t.id === chunk.id); if (tc) { tc.status = chunk.result.success ? 'done' : 'error'; tc.result = chunk.result; updateMessage(assistantMsgId, { toolCalls: [...toolCalls] }) } } break
          case 'done': updateMessage(assistantMsgId, { content: chunk.response.text || fullText, toolCalls: chunk.response.toolCalls.map((t) => ({ id: t.id, name: t.name, arguments: t.arguments, result: t.result, status: t.result.success ? 'done' : 'error' })), tokenCount: chunk.response.usage?.inputTokens }); break
          case 'error': updateMessage(assistantMsgId, { content: fullText || `错误: ${chunk.error}` }); break
        }
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        updateMessage(assistantMsgId, { content: `请求失败: ${(error as Error).message}` })
      }
    } finally {
      setIsStreaming(false)
      abortRef.current = null
    }
  }

  const sendMockResponse = (msgText: string, isFollowUp: boolean) => {
    if (!isFollowUp) {
      addMessage({ id: `msg-${Date.now()}`, sessionId: activeSessionId, role: 'user', content: msgText, createdAt: new Date().toISOString() })
      clearAll()
    }
    setIsThinking(true)

    setTimeout(() => {
      setIsThinking(false)
      addMessage({
        id: `msg-${Date.now() + 1}`,
        sessionId: activeSessionId,
        role: 'assistant',
        content: '目前 API 尚未配置。\n\n请点击标题栏 ⚙️ 设置，配置 LLM API Key 以启用 AI 对话。\n\n支持的 Provider：DeepSeek、OpenAI、或任何 OpenAI 兼容 API。',
        tokenCount: 60,
        createdAt: new Date().toISOString(),
      })
    }, 1000)
  }

  // 取消流式输出
  const handleCancel = () => {
    abortRef.current?.abort()
    setIsStreaming(false)
    setIsThinking(false)
  }

  // 键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (showSuggestionPanel) {
        if (suggestions.length > 0) {
          handleSelectSuggestion(suggestions[0])
          return
        }
      }
      handleSend()
    }
    if (e.key === 'Escape') {
      setShowSuggestionPanel(false)
    }
  }

  return (
    <div className="flex-shrink-0 border-t border-border-subtle bg-bg-secondary/30">
      {/* 引用标签 */}
      {(referencedFiles.length > 0 || activeSkills.length > 0) && (
        <div className="flex flex-wrap gap-1 px-4 pt-2">
          {referencedFiles.map((f) => (
            <span
              key={f}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-green-500/10 text-green-400 border border-green-500/20"
            >
              📎 {f.split('/').pop()}
              <button onClick={() => removeReferencedFile(f)}>
                <X size={10} />
              </button>
            </span>
          ))}
          {activeSkills.map((s) => (
            <span
              key={s}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-purple-500/10 text-purple-400 border border-purple-500/20"
            >
              ⚡ {s}
              <button onClick={() => removeActiveSkill(s)}>
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* 建议面板 */}
      {showSuggestionPanel && suggestions.length > 0 && (
        <SuggestionPanel
          items={suggestions}
          type={suggestionType!}
          onSelect={handleSelectSuggestion}
        />
      )}

      {/* 输入区域 */}
      <div className="flex items-end gap-2 px-4 py-3">
        <button
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors flex-shrink-0"
          title="表情"
        >
          <Smile size={16} />
        </button>
        <button
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors flex-shrink-0"
          title="附件"
        >
          <Paperclip size={16} />
        </button>

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="输入消息... (/ 命令  @ 引用文件  # 激活技能)"
            rows={1}
            className={cn(
              'w-full resize-none rounded-xl px-3.5 py-2.5 text-sm',
              'bg-bg-tertiary/80 border border-border-default',
              'text-text-primary placeholder:text-text-disabled',
              'focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20',
              'transition-colors',
              'max-h-[200px]'
            )}
            style={{ scrollbarWidth: 'thin' }}
          />
        </div>

        {/* 发送/停止按钮 */}
        {isStreaming ? (
          <button
            onClick={handleCancel}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-error/80 text-white hover:bg-error transition-all flex-shrink-0"
            title="停止生成"
          >
            <Square size={13} fill="currentColor" />
          </button>
        ) : (
          <button
            onClick={() => handleSend()}
            disabled={!inputText.trim()}
            className={cn(
              'w-9 h-9 flex items-center justify-center rounded-lg transition-all flex-shrink-0',
              inputText.trim()
                ? 'bg-orange-500 text-white hover:bg-orange-600 shadow-lg shadow-orange-500/20'
                : 'bg-white/5 text-text-disabled cursor-not-allowed'
            )}
          >
            <Send size={15} />
          </button>
        )}
      </div>
    </div>
  )
}

import { useState, useEffect, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'
import type { SearchMatch } from '@/types'
import {
  Search,
  X,
  FileText,
  ChevronRight,
  Regex,
  CaseSensitive,
  Loader2,
  FolderOpen,
  ArrowRight,
} from 'lucide-react'

interface SearchResult {
  file: string
  matches: SearchMatch[]
}

interface SearchResponse {
  results: SearchResult[]
  totalMatches: number
  searchedFiles: number
}

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResponse | null>(null)
  const [searching, setSearching] = useState(false)
  const [useRegex, setUseRegex] = useState(true)
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set())
  const inputRef = useRef<HTMLInputElement>(null)
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>()

  // 快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'F') {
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

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setResults(null)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [isOpen])

  // 执行搜索（防抖）
  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults(null)
      return
    }

    setSearching(true)
    try {
      if (window.electronAPI?.search) {
        const result = await window.electronAPI.search.content({
          pattern: useRegex ? q : escapeRegex(q),
          path: undefined, // 默认搜索当前工作目录
          include: '*.md',
          contextLines: 1,
          caseSensitive,
          maxResults: 200,
        })
        setResults(result)
        // 自动展开有匹配的文件
        setExpandedFiles(new Set(result.results.map((r) => r.file)))
      } else {
        // 浏览器环境：模拟搜索
        simulateSearch(q)
      }
    } finally {
      setSearching(false)
    }
  }, [useRegex, caseSensitive])

  // 模拟搜索（浏览器环境）
  const simulateSearch = (q: string) => {
    // 模拟一些结果
    const mockFiles = [
      'chapters/vol-01/ch-001.md',
      'chapters/vol-01/ch-002.md',
      'assets/worldbuilding/setting.md',
      'assets/characters/李明.md',
    ]
    const results: SearchResult[] = mockFiles
      .filter((f) => f.toLowerCase().includes(q.toLowerCase()))
      .map((f) => ({
        file: f,
        matches: [
          { file: f, line: 12, column: 5, lineContent: `包含 "${q}" 的示例行 #1`, matchStart: 3, matchEnd: 3 + q.length },
          { file: f, line: 45, column: 20, lineContent: `包含 "${q}" 的示例行 #2`, matchStart: 3, matchEnd: 3 + q.length },
        ],
      }))
    setResults({
      results,
      totalMatches: results.reduce((s, r) => s + r.matches.length, 0),
      searchedFiles: 42,
    })
    setExpandedFiles(new Set(results.map((r) => r.file)))
  }

  // 防抖搜索
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(() => doSearch(query), 300)
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current) }
  }, [query, doSearch])

  const toggleFile = (file: string) => {
    setExpandedFiles((prev) => {
      const next = new Set(prev)
      if (next.has(file)) next.delete(file)
      else next.add(file)
      return next
    })
  }

  const getShortPath = (fullPath: string) => {
    const parts = fullPath.split('/')
    return parts.slice(-2).join('/')
  }

  const highlightMatch = (line: string, start: number, end: number) => {
    return (
      <>
        {line.slice(0, start)}
        <mark className="bg-orange-500/30 text-orange-300 rounded-sm px-0.5">
          {line.slice(start, end)}
        </mark>
        {line.slice(end)}
      </>
    )
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]">
      <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />

      <div className="relative glass-panel rounded-xl w-[700px] max-h-[70vh] flex flex-col overflow-hidden animate-fade-in shadow-2xl">
        {/* 搜索栏 */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border-subtle">
          <Search size={16} className="text-text-tertiary flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="正则搜索... (如 主角.*觉醒)"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-disabled outline-none font-mono"
          />
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => setUseRegex(!useRegex)}
              className={cn(
                'w-7 h-7 flex items-center justify-center rounded-md transition-colors',
                useRegex ? 'text-orange-400 bg-orange-500/10' : 'text-text-tertiary hover:text-text-secondary'
              )}
              title="正则表达式"
            >
              <Regex size={14} />
            </button>
            <button
              onClick={() => setCaseSensitive(!caseSensitive)}
              className={cn(
                'w-7 h-7 flex items-center justify-center rounded-md transition-colors',
                caseSensitive ? 'text-orange-400 bg-orange-500/10' : 'text-text-tertiary hover:text-text-secondary'
              )}
              title="大小写敏感"
            >
              <CaseSensitive size={14} />
            </button>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary"
          >
            <X size={15} />
          </button>
        </div>

        {/* 搜索状态 */}
        <div className="px-4 py-1.5 border-b border-border-subtle flex items-center gap-2 text-[10px] text-text-disabled">
          {searching ? (
            <span className="flex items-center gap-1.5">
              <Loader2 size={11} className="animate-spin" />
              搜索中...
            </span>
          ) : results ? (
            <span>
              在 {results.searchedFiles} 个文件中找到 {results.totalMatches} 个匹配
            </span>
          ) : query ? (
            <span>输入搜索模式...</span>
          ) : (
            <span className="flex items-center gap-3">
              <span>支持正则表达式</span>
              <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">↑↓</kbd> 导航
              <kbd className="px-1 py-0.5 rounded bg-white/5 text-[9px]">Esc</kbd> 关闭
            </span>
          )}
        </div>

        {/* 结果列表 */}
        <div className="flex-1 overflow-y-auto py-1">
          {results && results.results.length === 0 && (
            <div className="px-4 py-12 text-center">
              <Search size={24} className="text-text-disabled mx-auto mb-2 opacity-40" />
              <p className="text-sm text-text-disabled">未找到匹配结果</p>
              <p className="text-xs text-text-disabled mt-1">尝试修改搜索模式或路径</p>
            </div>
          )}

          {results?.results.map((result) => (
            <div key={result.file}>
              {/* 文件头 */}
              <button
                onClick={() => toggleFile(result.file)}
                className={cn(
                  'w-full flex items-center gap-2 px-4 py-1.5 text-xs transition-colors hover:bg-white/5'
                )}
              >
                {expandedFiles.has(result.file) ? (
                  <ChevronRight size={11} className="text-text-tertiary rotate-90 transition-transform" />
                ) : (
                  <ChevronRight size={11} className="text-text-tertiary transition-transform" />
                )}
                <FileText size={12} className="text-text-tertiary" />
                <span className="text-text-secondary truncate flex-1 text-left">
                  {getShortPath(result.file)}
                </span>
                <span className="text-[10px] text-text-disabled">
                  {result.matches.length} 个匹配
                </span>
              </button>

              {/* 匹配行 */}
              {expandedFiles.has(result.file) &&
                result.matches.slice(0, 20).map((match, idx) => (
                  <div
                    key={`${match.line}-${idx}`}
                    className="flex items-start gap-2 pl-12 pr-4 py-1 hover:bg-white/5 cursor-pointer group"
                  >
                    <span className="text-[10px] text-text-disabled flex-shrink-0 w-8 text-right font-mono pt-0.5">
                      {match.line}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-text-secondary font-mono leading-relaxed">
                        {highlightMatch(match.lineContent, match.matchStart, match.matchEnd)}
                      </span>
                    </div>
                    <ArrowRight size={11} className="text-text-disabled opacity-0 group-hover:opacity-100 flex-shrink-0 mt-0.5" />
                  </div>
                ))}

              {expandedFiles.has(result.file) && result.matches.length > 20 && (
                <div className="pl-12 pr-4 py-1 text-[10px] text-text-disabled">
                  ... 还有 {result.matches.length - 20} 个匹配未显示
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 底部 */}
        <div className="px-4 py-2 border-t border-border-subtle flex items-center gap-3 text-[10px] text-text-disabled">
          <span className="flex items-center gap-1">
            <FolderOpen size={11} />
            搜索范围：当前项目
          </span>
          <span className="ml-auto">*.md</span>
        </div>
      </div>
    </div>
  )
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

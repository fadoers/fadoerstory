// ============================================================
// 文件搜索模块 - 正则全文检索 + Glob 文件查找
// ============================================================

import { readFileSync, readdirSync, statSync } from 'fs'
import { join, relative, basename } from 'path'

export interface SearchMatch {
  file: string
  line: number
  column: number
  lineContent: string
  matchStart: number
  matchEnd: number
}

export interface SearchResult {
  file: string
  matches: SearchMatch[]
}

export interface SearchOptions {
  pattern: string
  path?: string
  include?: string // glob pattern, e.g. "*.md"
  exclude?: string[]
  contextLines?: number
  caseSensitive?: boolean
  maxResults?: number
  maxFileSize?: number // bytes
}

// 将 glob 模式转为正则
function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.')
  return new RegExp(`^${escaped}$`, 'i')
}

// 递归查找文件
function findFiles(dir: string, includePattern?: string, exclude: string[] = []): string[] {
  const results: string[] = []
  const includeRegex = includePattern ? globToRegex(includePattern) : null

  try {
    const entries = readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      const basename = entry.name

      // 跳过隐藏文件和排除目录
      if (basename.startsWith('.') || basename === 'node_modules') continue
      if (exclude.some((e) => fullPath.includes(e))) continue

      if (entry.isDirectory()) {
        results.push(...findFiles(fullPath, includePattern, exclude))
      } else if (entry.isFile()) {
        if (!includeRegex || includeRegex.test(basename)) {
          results.push(fullPath)
        }
      }
    }
  } catch {
    // 目录不存在或无权限
  }

  return results
}

// 在文件中搜索正则
function searchInFile(
  filePath: string,
  regex: RegExp,
  contextLines: number,
  maxFileSize: number
): SearchMatch[] {
  const matches: SearchMatch[] = []

  try {
    const stats = statSync(filePath)
    if (stats.size > maxFileSize) return matches

    const content = readFileSync(filePath, 'utf-8')
    const lines = content.split('\n')

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      let match: RegExpExecArray | null

      // 重置 regex lastIndex
      regex.lastIndex = 0

      while ((match = regex.exec(line)) !== null) {
        matches.push({
          file: filePath,
          line: i + 1,
          column: match.index + 1,
          lineContent: line,
          matchStart: match.index,
          matchEnd: match.index + match[0].length,
        })
        if (match[0].length === 0) regex.lastIndex++
      }
    }
  } catch {
    // 文件不可读
  }

  return matches
}

// 主搜索函数
export function searchContent(options: SearchOptions): { results: SearchResult[]; totalMatches: number; searchedFiles: number } {
  const {
    pattern,
    path: searchPath = process.cwd(),
    include = '*',
    exclude = [],
    contextLines = 2,
    caseSensitive = false,
    maxResults = 100,
    maxFileSize = 5 * 1024 * 1024, // 5MB
  } = options

  let regex: RegExp
  try {
    regex = new RegExp(pattern, caseSensitive ? 'g' : 'gi')
  } catch {
    return { results: [], totalMatches: 0, searchedFiles: 0 }
  }

  const files = findFiles(searchPath, include, exclude)
  const results: SearchResult[] = []
  let totalMatches = 0

  for (const file of files) {
    if (totalMatches >= maxResults) break

    const matches = searchInFile(file, regex, contextLines, maxFileSize)
    if (matches.length > 0) {
      results.push({ file, matches })
      totalMatches += matches.length
    }
  }

  return {
    results: results.slice(0, maxResults),
    totalMatches,
    searchedFiles: files.length,
  }
}

// Glob 文件查找
export function globSearch(
  dir: string,
  pattern: string,
  exclude: string[] = []
): string[] {
  const regex = globToRegex(pattern)
  const allFiles = findFiles(dir, undefined, exclude)
  return allFiles.filter((f) => regex.test(basename(f)))
}

// 按文件名搜索
export function searchFiles(
  dir: string,
  query: string,
  exclude: string[] = []
): string[] {
  const lowerQuery = query.toLowerCase()
  const allFiles = findFiles(dir, undefined, exclude)
  return allFiles.filter((f) => basename(f).toLowerCase().includes(lowerQuery))
}

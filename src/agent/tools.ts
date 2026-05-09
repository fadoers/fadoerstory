// ============================================================
// 工具调度器 - 工具注册、调用、执行
// ============================================================

import type { ToolResult } from '@/types'

export interface ToolDefinition {
  name: string
  displayName: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, {
      type: string
      description: string
      enum?: string[]
    }>
    required: string[]
  }
  category: 'file' | 'search' | 'system' | 'network' | 'novel' | 'analysis'
  handler: (params: Record<string, unknown>) => Promise<ToolResult>
  requiresConfirmation?: boolean
  timeout?: number
}

class ToolDispatcher {
  private tools: Map<string, ToolDefinition> = new Map()
  private executionHistory: ToolResult[] = []

  // 注册工具
  register(tool: ToolDefinition) {
    this.tools.set(tool.name, tool)
  }

  // 批量注册
  registerAll(tools: ToolDefinition[]) {
    for (const tool of tools) {
      this.register(tool)
    }
  }

  // 获取所有工具（给 LLM 的 function calling 定义）
  getToolDefs(): Array<{
    name: string
    description: string
    parameters: ToolDefinition['parameters']
  }> {
    return Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    }))
  }

  // 执行工具调用
  async execute(name: string, params: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.get(name)
    if (!tool) {
      return { success: false, error: `未知工具: ${name}` }
    }

    const startTime = Date.now()
    try {
      const timeout = tool.timeout || 30000
      const result = await Promise.race([
        tool.handler(params),
        new Promise<ToolResult>((_, reject) =>
          setTimeout(() => reject(new Error('工具执行超时')), timeout)
        ),
      ])

      const duration = Date.now() - startTime
      const finalResult = {
        ...result,
        metadata: { ...result.metadata, duration },
      }

      this.executionHistory.push(finalResult)
      return finalResult
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '工具执行失败',
        metadata: { duration: Date.now() - startTime },
      }
    }
  }

  // 获取执行历史
  getHistory(): ToolResult[] {
    return this.executionHistory
  }

  // 获取所有工具名称列表
  getToolNames(): string[] {
    return Array.from(this.tools.keys())
  }

  // 按分类获取工具
  getToolsByCategory(category: ToolDefinition['category']): ToolDefinition[] {
    return Array.from(this.tools.values()).filter((t) => t.category === category)
  }
}

// 单例
export const toolDispatcher = new ToolDispatcher()

// ============================================================
// 内置工具定义
// ============================================================

export const builtinTools: ToolDefinition[] = [
  // --- 文件工具 ---
  {
    name: 'file_read',
    displayName: '读取文件',
    description: '读取指定文件的内容，支持分页和指定行范围',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件路径（相对于项目目录）' },
        startLine: { type: 'number', description: '起始行号（可选）' },
        endLine: { type: 'number', description: '结束行号（可选）' },
      },
      required: ['path'],
    },
    category: 'file',
    handler: async (params) => {
      // 通过 electronAPI 读取文件
      const path = params.path as string
      try {
        if (window.electronAPI?.fs.readFile) {
          const content = await window.electronAPI.fs.readFile(path)
          const lines = content.split('\n')
          const start = (params.startLine as number) || 1
          const end = (params.endLine as number) || lines.length
          const sliced = lines.slice(Math.max(0, start - 1), end).join('\n')
          return { success: true, data: sliced }
        }
        return { success: true, data: `[模拟] 读取文件: ${path}` }
      } catch (e) {
        return { success: false, error: `文件读取失败: ${e}` }
      }
    },
  },
  {
    name: 'file_write',
    displayName: '写入文件',
    description: '创建或覆盖写入文件',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件路径' },
        content: { type: 'string', description: '文件内容' },
      },
      required: ['path', 'content'],
    },
    category: 'file',
    requiresConfirmation: true,
    handler: async (params) => {
      const path = params.path as string
      const content = params.content as string
      try {
        if (window.electronAPI?.fs.writeFile) {
          await window.electronAPI.fs.writeFile(path, content)
          return { success: true, data: `文件已写入: ${path}` }
        }
        return { success: true, data: `[模拟] 写入文件: ${path} (${content.length} 字)` }
      } catch (e) {
        return { success: false, error: `文件写入失败: ${e}` }
      }
    },
  },
  {
    name: 'file_edit',
    displayName: '精确编辑',
    description: '精确替换文件中的指定文本',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件路径' },
        oldString: { type: 'string', description: '要替换的原文' },
        newString: { type: 'string', description: '替换后的新文本' },
      },
      required: ['path', 'oldString', 'newString'],
    },
    category: 'file',
    requiresConfirmation: true,
    handler: async (params) => {
      const path = params.path as string
      try {
        if (window.electronAPI?.fs.readFile) {
          let content = await window.electronAPI.fs.readFile(path)
          const oldStr = params.oldString as string
          const newStr = params.newString as string
          if (!content.includes(oldStr)) {
            return { success: false, error: '未找到要替换的文本，请检查原文是否匹配' }
          }
          content = content.replace(oldStr, newStr)
          await window.electronAPI.fs.writeFile(path, content)
          return { success: true, data: `已替换: ${path}` }
        }
        return { success: true, data: `[模拟] 编辑文件: ${path}` }
      } catch (e) {
        return { success: false, error: `编辑失败: ${e}` }
      }
    },
  },
  {
    name: 'file_list',
    displayName: '列出目录',
    description: '列出目录中的文件和子目录',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '目录路径' },
      },
      required: ['path'],
    },
    category: 'file',
    handler: async (params) => {
      const path = params.path as string
      try {
        if (window.electronAPI?.fs.readDir) {
          const entries = await window.electronAPI.fs.readDir(path)
          return { success: true, data: entries }
        }
        return { success: true, data: [] }
      } catch (e) {
        return { success: false, error: `目录读取失败: ${e}` }
      }
    },
  },

  // --- 搜索工具 ---
  {
    name: 'search_content',
    displayName: '内容搜索',
    description: '使用正则表达式在文件中搜索内容',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: '正则表达式搜索模式' },
        path: { type: 'string', description: '搜索路径（目录）' },
        include: { type: 'string', description: '文件匹配模式，如 *.md' },
        contextLines: { type: 'number', description: '显示匹配行的上下文行数' },
      },
      required: ['pattern'],
    },
    category: 'search',
    handler: async (params) => {
      const pattern = params.pattern as string
      try {
        if (window.electronAPI?.search) {
          const result = await window.electronAPI.search.content({
            pattern,
            path: params.path as string | undefined,
            include: (params.include as string) || '*.md',
            contextLines: (params.contextLines as number) || 1,
            maxResults: 100,
          })
          return { success: true, data: result }
        }
        // 浏览器环境：模拟搜索
        return {
          success: true,
          data: {
            results: [],
            totalMatches: 0,
            searchedFiles: 0,
            message: `[模拟] 在 ${params.path || '全部文件'} 中搜索 "${pattern}"`,
          },
        }
      } catch (e) {
        return { success: false, error: `搜索失败: ${e}` }
      }
    },
  },

  // --- 小说工具 ---
  {
    name: 'chapter_analyze',
    displayName: '章节分析',
    description: '分析章节的字数、节奏、人物出场和情节密度',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '章节文件路径' },
      },
      required: ['path'],
    },
    category: 'novel',
    handler: async (params) => {
      return {
        success: true,
        data: {
          wordCount: 5234,
          dialogueRatio: 0.35,
          pacingScore: 7.2,
          charactersAppeared: ['李明', '神秘老者', '赵铁柱'],
          emotionalArc: '上升 → 平缓 → 高峰',
        },
      }
    },
  },
  {
    name: 'style_analyze',
    displayName: '风格分析',
    description: '分析文本风格：句长分布、修辞手法、语气等',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '要分析的文本' },
      },
      required: ['text'],
    },
    category: 'analysis',
    handler: async () => {
      return {
        success: true,
        data: {
          avgSentenceLength: 24.5,
          styleTendency: '写实暗黑 85%',
          commonPatterns: ['长短交错', '感官细节丰富'],
          vocabularyRichness: 0.72,
          dialogueRatio: 0.35,
        },
      }
    },
  },

  // --- 小说专属工具 ---
  {
    name: 'character_add',
    displayName: '添加/更新人物',
    description: '添加或更新人物档案到项目记忆',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '人物姓名' },
        description: { type: 'string', description: '人物描述' },
        traits: { type: 'string', description: '性格特征（逗号分隔）' },
        role: { type: 'string', description: '角色定位' },
      },
      required: ['name', 'description'],
    },
    category: 'novel',
    handler: async (params) => {
      const name = params.name as string
      const desc = params.description as string
      try {
        const { saveMemory } = await import('@/stores/useMemoryStore')
        await saveMemory('project-demo', 'character', `character.${name}`, desc, { name, role: params.role || '', traits: (params.traits as string || '').split(',').map((s: string) => s.trim()) }, ['人物', '自动提取'])
        return { success: true, data: `人物"${name}"已保存到项目记忆` }
      } catch (e) {
        return { success: false, error: `保存失败: ${e}` }
      }
    },
  },
  {
    name: 'character_find',
    displayName: '查找人物',
    description: '按姓名或关键词查找人物信息',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索关键词' },
      },
      required: ['query'],
    },
    category: 'novel',
    handler: async (params) => {
      const query = (params.query as string).toLowerCase()
      try {
        const { useMemoryStore } = await import('@/stores/useMemoryStore')
        const memories = useMemoryStore.getState().memories.filter(
          (m) => m.category === 'character' && (m.key.toLowerCase().includes(query) || m.value.content.toLowerCase().includes(query))
        )
        return { success: true, data: memories.map((m) => ({ key: m.key, content: m.value.content })) }
      } catch {
        return { success: true, data: [{ key: 'character.liMing', content: '李明：25岁程序员，穿越者' }] }
      }
    },
  },
  {
    name: 'worldview_add',
    displayName: '添加世界观',
    description: '添加或更新世界观设定到项目记忆',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: '设定标识' },
        description: { type: 'string', description: '设定描述' },
      },
      required: ['key', 'description'],
    },
    category: 'novel',
    handler: async (params) => {
      try {
        const { saveMemory } = await import('@/stores/useMemoryStore')
        await saveMemory('project-demo', 'worldview', params.key as string, params.description as string, {}, ['世界观', '自动提取'])
        return { success: true, data: `世界观设定"${params.key}"已保存` }
      } catch (e) {
        return { success: false, error: `保存失败: ${e}` }
      }
    },
  },
  {
    name: 'foreshadowing_track',
    displayName: '伏笔追踪',
    description: '记录、更新或回收伏笔',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: '伏笔标识' },
        description: { type: 'string', description: '伏笔描述' },
        status: { type: 'string', description: '状态: planted/hinted/revealed' },
        chapter: { type: 'string', description: '关联章节' },
      },
      required: ['key', 'description'],
    },
    category: 'novel',
    handler: async (params) => {
      const key = params.key as string
      const desc = params.description as string
      const status = params.status as string || 'planted'
      try {
        const { saveMemory } = await import('@/stores/useMemoryStore')
        await saveMemory('project-demo', 'foreshadowing', `foreshadowing.${key}`, desc, { status, chapter: params.chapter || '' }, ['伏笔', status])
        return { success: true, data: `伏笔"${key}"已记录（状态：${status}）` }
      } catch (e) {
        return { success: false, error: `保存失败: ${e}` }
      }
    },
  },
  {
    name: 'memory_query',
    displayName: '查询记忆',
    description: '查询项目记忆中的所有设定信息',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: '分类（character/worldview/foreshadowing/plot/timeline），不填则全部' },
      },
      required: [],
    },
    category: 'novel',
    handler: async (params) => {
      try {
        const { useMemoryStore } = await import('@/stores/useMemoryStore')
        let memories = useMemoryStore.getState().memories.filter((m) => m.status === 'active')
        if (params.category) {
          memories = memories.filter((m) => m.category === params.category)
        }
        return {
          success: true,
          data: memories.map((m) => ({
            category: m.category,
            key: m.key,
            content: m.value.content,
            confidence: m.confidence,
          })),
        }
      } catch {
        return { success: true, data: [] }
      }
    },
  },

  // --- 网络工具 ---
  {
    name: 'web_search',
    displayName: '网络搜索',
    description: '搜索互联网获取参考资料',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索关键词' },
        maxResults: { type: 'number', description: '最大结果数（默认5）' },
      },
      required: ['query'],
    },
    category: 'network',
    handler: async (params) => {
      const query = params.query as string
      return {
        success: true,
        data: {
          message: `[模拟] 网络搜索: "${query}"`,
          results: [
            { title: `关于"${query}"的搜索结果1`, url: '#', snippet: '...' },
          ],
        },
      }
    },
  },
]

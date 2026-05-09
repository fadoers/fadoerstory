export {}

declare global {
  interface Window {
    electronAPI?: {
      window: {
        minimize: () => Promise<void>
        maximize: () => Promise<void>
        close: () => Promise<void>
        isMaximized: () => Promise<boolean>
      }
      shell: {
        openExternal: (url: string) => Promise<void>
      }
      fs: {
        readFile: (filePath: string) => Promise<string>
        writeFile: (filePath: string, content: string) => Promise<boolean>
        readDir: (dirPath: string) => Promise<{ name: string; isDirectory: boolean; isFile: boolean }[]>
        mkdir: (dirPath: string) => Promise<boolean>
        exists: (p: string) => Promise<boolean>
      }
      db: {
        getSessions: (projectId: string) => Promise<any[]>
        getSession: (id: string) => Promise<any>
        createSession: (data: { id: string; project_id: string; title: string; mode: string }) => Promise<any>
        updateSession: (id: string, updates: Record<string, unknown>) => Promise<any>
        deleteSession: (id: string) => Promise<boolean>
        getMessages: (sessionId: string, limit?: number, offset?: number) => Promise<any[]>
        addMessage: (message: {
          id: string
          session_id: string
          role: string
          content: string
          tool_calls?: string
          tool_call_id?: string
          token_count?: number
        }) => Promise<boolean>
        updateMessage: (id: string, content: string, toolCalls?: string) => Promise<boolean>
        getProjects: () => Promise<any[]>
        createProject: (project: {
          id: string
          name: string
          type?: string
          synopsis?: string
          target_audience?: string
          target_words?: number
        }) => Promise<boolean>
      }
      search: {
        content: (options: {
          pattern: string
          path?: string
          include?: string
          exclude?: string[]
          contextLines?: number
          caseSensitive?: boolean
          maxResults?: number
        }) => Promise<{
          results: { file: string; matches: { file: string; line: number; column: number; lineContent: string; matchStart: number; matchEnd: number }[] }[]
          totalMatches: number
          searchedFiles: number
        }>
        glob: (dir: string, pattern: string) => Promise<string[]>
        files: (dir: string, query: string) => Promise<string[]>
      }
      memory: {
        getAll: (projectId: string) => Promise<any[]>
        getByCategory: (projectId: string, category: string) => Promise<any[]>
        upsert: (memory: {
          id: string
          project_id: string
          category: string
          key: string
          value: string
          confidence?: number
          source_session_id?: string
        }) => Promise<any>
        updateStatus: (id: string, status: string) => Promise<boolean>
        delete: (id: string) => Promise<boolean>
      }
    }
  }
}

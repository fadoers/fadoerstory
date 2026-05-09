import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  },
  fs: {
    readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
    writeFile: (filePath: string, content: string) => ipcRenderer.invoke('fs:writeFile', filePath, content),
    readDir: (dirPath: string) => ipcRenderer.invoke('fs:readDir', dirPath),
    mkdir: (dirPath: string) => ipcRenderer.invoke('fs:mkdir', dirPath),
    exists: (p: string) => ipcRenderer.invoke('fs:exists', p),
  },
  db: {
    getSessions: (projectId: string) => ipcRenderer.invoke('db:getSessions', projectId),
    getSession: (id: string) => ipcRenderer.invoke('db:getSession', id),
    createSession: (data: { id: string; project_id: string; title: string; mode: string }) =>
      ipcRenderer.invoke('db:createSession', data),
    updateSession: (id: string, updates: Record<string, unknown>) =>
      ipcRenderer.invoke('db:updateSession', id, updates),
    deleteSession: (id: string) => ipcRenderer.invoke('db:deleteSession', id),
    getMessages: (sessionId: string, limit?: number, offset?: number) =>
      ipcRenderer.invoke('db:getMessages', sessionId, limit, offset),
    addMessage: (message: {
      id: string
      session_id: string
      role: string
      content: string
      tool_calls?: string
      tool_call_id?: string
      token_count?: number
    }) => ipcRenderer.invoke('db:addMessage', message),
    updateMessage: (id: string, content: string, toolCalls?: string) =>
      ipcRenderer.invoke('db:updateMessage', id, content, toolCalls),
    getProjects: () => ipcRenderer.invoke('db:getProjects'),
    createProject: (project: {
      id: string
      name: string
      type?: string
      synopsis?: string
      target_audience?: string
      target_words?: number
    }) => ipcRenderer.invoke('db:createProject', project),
  },
  memory: {
    getAll: (projectId: string) => ipcRenderer.invoke('memory:getAll', projectId),
    getByCategory: (projectId: string, category: string) => ipcRenderer.invoke('memory:getByCategory', projectId, category),
    upsert: (memory: {
      id: string
      project_id: string
      category: string
      key: string
      value: string
      confidence?: number
      source_session_id?: string
    }) => ipcRenderer.invoke('memory:upsert', memory),
    updateStatus: (id: string, status: string) => ipcRenderer.invoke('memory:updateStatus', id, status),
    delete: (id: string) => ipcRenderer.invoke('memory:delete', id),
  },
  search: {
    content: (options: {
      pattern: string
      path?: string
      include?: string
      exclude?: string[]
      contextLines?: number
      caseSensitive?: boolean
      maxResults?: number
    }) => ipcRenderer.invoke('search:content', options),
    glob: (dir: string, pattern: string) => ipcRenderer.invoke('search:glob', dir, pattern),
    files: (dir: string, query: string) => ipcRenderer.invoke('search:files', dir, query),
  },
})

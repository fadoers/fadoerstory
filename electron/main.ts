import { app, BrowserWindow, ipcMain, shell } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
import {
  initDatabase,
  getAllSessions,
  getSession,
  createSession,
  updateSession,
  deleteSession,
  getSessionMessages,
  addMessage,
  updateMessageContent,
  getAllProjects,
  createProject,
  getAllMemories,
  getMemoriesByCategory,
  upsertMemory,
  updateMemoryStatus,
  deleteMemory,
} from './database'
import { searchContent, globSearch, searchFiles } from './search'

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: 'StoryCode',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0A0A0B',
    vibrancy: 'dark',
    visualEffectState: 'active',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  try {
    initDatabase()
    console.log('数据库初始化成功')
  } catch (e) {
    console.error('数据库初始化失败，将以无持久化模式运行:', e)
  }
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

// IPC handlers
ipcMain.handle('window:minimize', () => mainWindow?.minimize())
ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize()
  } else {
    mainWindow?.maximize()
  }
})
ipcMain.handle('window:close', () => mainWindow?.close())
ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized())

ipcMain.handle('shell:openExternal', (_event, url: string) => {
  shell.openExternal(url)
})

// File system handlers
ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
  const fs = await import('fs/promises')
  return fs.readFile(filePath, 'utf-8')
})

ipcMain.handle('fs:writeFile', async (_event, filePath: string, content: string) => {
  const fs = await import('fs/promises')
  await fs.writeFile(filePath, content, 'utf-8')
  return true
})

ipcMain.handle('fs:readDir', async (_event, dirPath: string) => {
  const fs = await import('fs/promises')
  const entries = await fs.readdir(dirPath, { withFileTypes: true })
  return entries.map((e) => ({
    name: e.name,
    isDirectory: e.isDirectory(),
    isFile: e.isFile(),
  }))
})

ipcMain.handle('fs:mkdir', async (_event, dirPath: string) => {
  const fs = await import('fs/promises')
  await fs.mkdir(dirPath, { recursive: true })
  return true
})

ipcMain.handle('fs:exists', async (_event, p: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
})

// --- Database IPC handlers ---

ipcMain.handle('db:getSessions', (_event, projectId: string) => {
  try { return getAllSessions(projectId) } catch { return [] }
})

ipcMain.handle('db:getSession', (_event, id: string) => {
  try { return getSession(id) } catch { return null }
})

ipcMain.handle('db:createSession', (_event, data: { id: string; project_id: string; title: string; mode: string }) => {
  try { return createSession(data) } catch { return null }
})

ipcMain.handle('db:updateSession', (_event, id: string, updates: Record<string, unknown>) => {
  try { return updateSession(id, updates) } catch { return null }
})

ipcMain.handle('db:deleteSession', (_event, id: string) => {
  try { deleteSession(id) } catch {}
  return true
})

ipcMain.handle('db:getMessages', (_event, sessionId: string, limit?: number, offset?: number) => {
  try { return getSessionMessages(sessionId, limit, offset) } catch { return [] }
})

ipcMain.handle('db:addMessage', (_event, message: {
  id: string
  session_id: string
  role: string
  content: string
  tool_calls?: string
  tool_call_id?: string
  token_count?: number
}) => {
  try { addMessage(message) } catch {}
  return true
})

ipcMain.handle('db:updateMessage', (_event, id: string, content: string, toolCalls?: string) => {
  try { updateMessageContent(id, content, toolCalls) } catch {}
  return true
})

ipcMain.handle('db:getProjects', () => {
  try { return getAllProjects() } catch { return [] }
})

ipcMain.handle('db:createProject', (_event, project: {
  id: string
  name: string
  type?: string
  synopsis?: string
  target_audience?: string
  target_words?: number
}) => {
  try { createProject(project) } catch {}
  return true
})

// --- Search IPC handlers ---

ipcMain.handle('search:content', (_event, options: {
  pattern: string
  path?: string
  include?: string
  exclude?: string[]
  contextLines?: number
  caseSensitive?: boolean
  maxResults?: number
}) => {
  return searchContent(options)
})

ipcMain.handle('search:glob', (_event, dir: string, pattern: string) => {
  return globSearch(dir, pattern)
})

ipcMain.handle('search:files', (_event, dir: string, query: string) => {
  return searchFiles(dir, query)
})

// --- Memory IPC handlers ---

ipcMain.handle('memory:getAll', (_event, projectId: string) => {
  try { return getAllMemories(projectId) } catch { return [] }
})

ipcMain.handle('memory:getByCategory', (_event, projectId: string, category: string) => {
  try { return getMemoriesByCategory(projectId, category) } catch { return [] }
})

ipcMain.handle('memory:upsert', (_event, memory: {
  id: string
  project_id: string
  category: string
  key: string
  value: string
  confidence?: number
  source_session_id?: string
}) => {
  try { return upsertMemory(memory) } catch { return null }
})

ipcMain.handle('memory:updateStatus', (_event, id: string, status: string) => {
  try { updateMemoryStatus(id, status) } catch {}
  return true
})

ipcMain.handle('memory:delete', (_event, id: string) => {
  try { deleteMemory(id) } catch {}
  return true
})

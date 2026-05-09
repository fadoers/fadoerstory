# StoryCode · 小说创作智能体

AI 驱动的桌面端小说写作助手，将 LLM Agent 能力与专业创作工具深度结合。

## 快速开始

```bash
# 安装依赖
npm install

# 重建原生模块（首次或依赖更新后）
npx electron-rebuild -f -w better-sqlite3

# 启动开发模式
npm run dev

# 生产构建
npm run build
```

启动后：
1. 弹出"创建新项目"向导 → 输入小说名称
2. 点击标题栏 ⚙️ → 配置 LLM API Key（支持 DeepSeek / OpenAI / 兼容 API）
3. 开始对话创作

---

## 核心能力

### 智能对话
- 流式 AI 回复，Function Calling 工具调用可视化
- `Cmd+K` 命令面板、`Cmd+P` 快速打开文件、`Cmd+Shift+F` 全文正则搜索
- 三种工作模式：**Plan** 规划 / **Explore** 探索 / **Edit** 编辑
- 输入框支持 `/` 命令、`@` 文件引用、`#` 技能触发（含下拉建议）

### 意图识别 + 自动执行
```
用户："帮我重写前三章，统一人物性格"
  → 意图分类 → 识别为"复杂任务"
  → LLM 自动拆分为 5 个子任务
  → 拓扑排序 → 并行执行 → 聚合报告
```
- 简单对话走普通聊天，复杂任务自动拆解
- 子 Agent 独立上下文并行执行
- 进度实时反馈在聊天面板

### 项目记忆进化
- **记忆自动提取**：每 10 条消息触发 LLM 分析，提取人物/WP/伏笔等结构化信息
- **上下文注入**：每次对话自动附带相关项目记忆
- **冲突检测**：新设定与已有记忆矛盾时标记并通知
- `/summarize` 手动触发记忆提取

### 小说专属工具
| 工具 | 功能 |
|------|------|
| `character_add/find` | 角色档案管理 |
| `worldview_add` | 世界观设定 |
| `foreshadowing_track` | 伏笔追踪 |
| `memory_query` | 记忆检索 |
| `style_analyze` | 风格指纹分析 |
| `chapter_analyze` | 章节节奏评估 |
| `search_content` | 正则全文搜索 |
| `web_search` | 联网搜索 |

### 12 个内置技能
`#character_design` `#worldbuilding` `#outline_creator` `#style_polish` `#dialogue_polish` `#fight_scene` `#emotional_scene` `#hook_design` `#proofread` `#chapter_review` `#synopsis_gen` `#batch_process`

每个技能激活后注入专用 System Prompt，约束 AI 输出格式和深度。

### 内容面板
- 章节目录树（卷/章/节层级）
- 章节编辑器（Markdown + 实时预览 + 自动保存）
- 人物关系图（Canvas 力导向图，拖拽交互）
- 项目记忆管理（分类浏览/编辑/冲突解决）
- 写作统计（每日目标/连续天数/全书进度）
- 风格指纹分析 + 批量替换工具

### 导出
- **Markdown**：正文 + 设定 + 会话完整归档
- **JSON**：全量项目备份
- **TXT**：纯文本投稿
- **EPUB**：.epub 电子书（JSZip 打包）

---

## 技术栈

| 层 | 技术 |
|---|------|
| 桌面框架 | Electron + Vite |
| 前端 | React 18 + TypeScript + Tailwind CSS + Zustand |
| UI 组件 | Radix UI + Lucide Icons |
| 本地存储 | SQLite (better-sqlite3) |
| 编辑器 | 自研 Markdown 编辑器 + 预览 |

## 项目结构

```
src/
├── agent/           # Agent Runtime（LLM/上下文/工具/技能/记忆提取/任务执行）
├── components/
│   ├── layout/      # AppLayout, TitleBar
│   ├── chat/        # ChatPanel, MessageList, MessageBubble, InputArea, SuggestionPanel
│   ├── sidebar/     # SessionSidebar, SessionItem, SessionContextMenu
│   ├── content/     # ContentPanel, ChapterTree, ContentPreview, ChapterWriter
│   ├── memory/      # MemoryPanel, CharacterGraph
│   ├── command/     # CommandPalette (Cmd+K)
│   ├── search/      # GlobalSearch, QuickFileSearch
│   ├── settings/    # SettingsModal
│   ├── project/     # ProjectWizard
│   ├── task/        # TaskPanel
│   ├── analysis/    # StyleFingerprintPanel
│   ├── tools/       # BatchReplacePanel
│   └── ui/          # ToastContainer, ToolConfirmDialog, ErrorBoundary
├── stores/          # Zustand（session/chat/project/settings/theme/memory/task/toast/skill）
├── services/        # persistence, export, epub, wordcount, chapter-tools
├── hooks/           # usePersistence, useInputDraft
├── types/           # TypeScript 类型定义
└── lib/             # 工具函数
electron/            # Electron 主进程（main/preload/database/search）
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Cmd/Ctrl + K` | 命令面板 |
| `Cmd/Ctrl + P` | 快速打开文件 |
| `Cmd/Ctrl + Shift + F` | 全文搜索 |
| `Cmd/Ctrl + ,` | 设置 |
| `Cmd/Ctrl + B` | 切换会话列表 |
| `Enter` | 发送消息 |
| `Shift + Enter` | 换行 |
| `Escape` | 关闭面板 |

## 文档

- [功能设计总览](docs/README.md)
- [系统架构](docs/architecture.md)
- [UI 设计规范](docs/ui-design.md)
- [会话与项目记忆](docs/session-and-project-memory.md)
- [工具与技能系统](docs/tools-and-skills.md)
- [任务编排与子智能体](docs/task-system.md)
- [小说写作功能](docs/novel-writing-features.md)

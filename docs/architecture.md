# StoryCode — 系统架构设计

## 一、架构概览

StoryCode 采用**分层六边形架构**，以 Agent Runtime 为核心，四周通过适配器连接 UI、存储、LLM 服务和外部工具。

```
┌─────────────────────────────────────────────────────────────┐
│                    表现层 (Presentation)                     │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ 聊天面板  │  │ 内容展示面板   │  │ 项目仪表盘 / 设置面板  │ │
│  └──────────┘  └──────────────┘  └────────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│                    应用层 (Application)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────┐ │
│  │ 会话管理器 │  │ 项目管理器 │  │ 任务引擎  │  │ 技能注册中心 │ │
│  └──────────┘  └──────────┘  └──────────┘  └─────────────┘ │
├─────────────────────────────────────────────────────────────┤
│                   智能体层 (Agent Runtime)                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  Agent Runtime Core                   │   │
│  │  ┌────────┐ ┌──────────┐ ┌────────┐ ┌────────────┐  │   │
│  │  │Prompt  │ │上下文引擎 │ │工具调度 │ │子Agent管理 │  │   │
│  │  │编排器  │ │          │ │器      │ │器         │  │   │
│  │  └────────┘ └──────────┘ └────────┘ └────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────┤
│                 基础设施层 (Infrastructure)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ SQLite   │  │ LanceDB  │  │ 文件系统  │  │ LLM Client │ │
│  │(结构化)  │  │(向量)    │  │(文本存储) │  │(多Provider)│ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## 二、进程模型

```
┌────────────────────────────────────────────────┐
│                  Main Process                   │
│            (Rust / Tauri Backend)               │
│  ┌──────────────────────────────────────────┐  │
│  │ • 文件系统操作（读写章节文件、项目配置）    │  │
│  │ • SQLite 数据库管理（会话、项目元数据）     │  │
│  │ • Shell 命令执行（沙箱化）                 │  │
│  │ • 系统托盘 / 全局快捷键                   │  │
│  │ • 自动更新管理                            │  │
│  └──────────────────────────────────────────┘  │
└────────────────────────────────────────────────┘
                      │
                      │ IPC (invoke / event)
                      ▼
┌────────────────────────────────────────────────┐
│              Renderer Process                   │
│         (React + TypeScript + Tailwind)         │
│  ┌──────────────────────────────────────────┐  │
│  │ • UI 渲染与管理                           │  │
│  │ • 状态管理 (Zustand Store)                │  │
│  │ • 编辑器 (TipTap)                         │  │
│  │ • Agent Runtime (JS/TS 实现)              │  │
│  └──────────────────────────────────────────┘  │
└────────────────────────────────────────────────┘
                      │
                      │ Worker Thread
                      ▼
┌────────────────────────────────────────────────┐
│               Web Worker Pool                   │
│         (CPU 密集型任务卸载)                     │
│  ┌──────────────────────────────────────────┐  │
│  │ • 向量嵌入计算 (Transformers.js)           │  │
│  │ • 全文搜索索引构建                         │  │
│  │ • 大文本解析与分块                         │  │
│  └──────────────────────────────────────────┘  │
└────────────────────────────────────────────────┘
```

---

## 三、核心模块设计

### 3.1 Agent Runtime（智能体运行时）

这是系统的"大脑"，负责接收用户输入、组装上下文、调度工具、管理 LLM 交互。

```
Agent Runtime
├── PromptOrchestrator（Prompt 编排器）
│   ├── 分层 Prompt 模板管理
│   ├── 动态变量注入（项目信息、当前上下文）
│   ├── 角色 Prompt 切换（不同模式下的系统 Prompt）
│   └── 历史消息压缩与摘要
│
├── ContextEngine（上下文引擎）
│   ├── 上下文窗口预算管理（Token 计数与分配）
│   ├── 相关记忆检索（LanceDB 向量搜索）
│   ├── 文件引用解析（@ 引用 → 内容注入）
│   └── 上下文优先级排序（当前会话 > 项目记忆 > 技能知识）
│
├── ToolDispatcher（工具调度器）
│   ├── 工具注册表（内置 + 自定义）
│   ├── 工具调用解析（函数签名匹配）
│   ├── 执行沙箱（权限控制、超时管理）
│   └── 结果格式化与注入
│
├── SubAgentManager（子智能体管理器）
│   ├── 子 Agent 创建与销毁
│   ├── 任务分发与结果汇聚
│   ├── 子 Agent 间通信
│   └── 资源隔离与超时控制
│
└── LLMClient（LLM 客户端抽象层）
    ├── 多 Provider 适配（OpenAI / Anthropic / DeepSeek / 本地模型）
    ├── 流式响应处理
    ├── 重试与回退策略
    └── 用量统计与计费
```

### 3.2 Session Manager（会话管理器）

```
Session Manager
├── 会话生命周期管理
│   ├── 创建 / 打开 / 关闭 / 删除
│   ├── 会话切换（保持聊天状态）
│   └── 会话元数据（标题、标签、创建时间）
│
├── 消息存储
│   ├── 消息 CRUD（SQLite）
│   ├── 消息分页加载（虚拟滚动支持）
│   └── 消息导出（Markdown / JSON）
│
└── 上下文状态
    ├── 当前会话上下文窗口快照
    ├── 工具调用历史
    └── 中断/恢复支持
```

### 3.3 Project Manager（项目管理器）

```
Project Manager
├── 项目生命周期
│   ├── 初始化向导（小说类型、世界观、大纲）
│   ├── 项目文件结构管理
│   └── 项目配置读写
│
├── 项目记忆系统
│   ├── 世界观存储与更新
│   ├── 人物档案管理
│   ├── 伏笔追踪
│   ├── 时间线管理
│   └── 风格指纹提取
│
└── 内容管理
    ├── 章节文件树
    ├── 章节版本管理（Git 集成可选）
    └── 字数统计与分析
```

---

## 四、数据流

### 4.1 用户消息处理流程

```
用户输入
    │
    ▼
┌──────────────────┐
│ 输入解析器        │  ← 识别 /命令 @引用 #技能 普通文本
│ (Input Parser)   │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ 上下文组装        │  ← 注入系统 Prompt + 项目记忆 + 引用文件 + 对话历史
│ (Context Builder)│
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ LLM 推理         │  ← 发送到 LLM Provider，流式接收
│ (LLM Inference)  │
└──────┬───────────┘
       │
       ├──→ 文本响应 ──→ 流式渲染到聊天面板
       │
       └──→ 工具调用 ──→ ToolDispatcher ──→ 执行 ──→ 结果注入上下文 ──→ 继续推理
```

### 4.2 项目记忆更新流程

```
触发条件（会话轮次达到阈值 / 用户手动触发 / 章节完成）
    │
    ▼
┌──────────────────────────┐
│ 记忆提取 Agent 启动       │  ← 子 Agent，独立于主会话
│ (Memory Extraction)      │
└──────┬───────────────────┘
       │
       ▼
┌──────────────────────────┐
│ 分析最近会话内容           │  ← 提取：新人物、新设定、情节进展、伏笔、冲突变更
│ (Content Analysis)       │
└──────┬───────────────────┘
       │
       ▼
┌──────────────────────────┐
│ 结构化提取结果             │  ← 输出：结构化 JSON（人物/设定/伏笔/情节节点等）
│ (Structuring)            │
└──────┬───────────────────┘
       │
       ▼
┌──────────────────────────┐
│ 冲突检测                   │  ← 与现有记忆对比，检测设定矛盾
│ (Conflict Detection)     │
└──────┬───────────────────┘
       │
       ├──→ 无冲突 ──→ 更新项目记忆 ──→ 生成向量嵌入 ──→ 存入 LanceDB
       │
       └──→ 有冲突 ──→ 标记冲突 ──→ 通知用户确认 ──→ 用户选择（接受新/保留旧/合并）
```

---

## 五、存储设计

### 5.1 目录结构（用户本地）

```
~/StoryCode/
├── projects/
│   └── {project-id}/
│       ├── project.json          # 项目配置与元数据
│       ├── project.db            # 项目级 SQLite（会话、记忆）
│       ├── vectors/              # LanceDB 向量索引
│       ├── chapters/             # 章节源文件（Markdown）
│       │   ├── vol-01/
│       │   │   ├── ch-001.md
│       │   │   └── ch-002.md
│       │   └── vol-02/
│       │       └── ...
│       ├── assets/               # 项目资产
│       │   ├── characters/       # 人物资料
│       │   ├── worldbuilding/    # 世界观设定
│       │   └── outlines/         # 大纲文件
│       └── skills/               # 项目级自定义技能
│           └── custom-skill.json
│
├── settings.json                 # 全局应用设置
├── skills/                       # 全局技能仓库
│   └── ...
└── logs/                         # 应用日志
    └── ...
```

### 5.2 数据库表设计（SQLite）

```sql
-- 会话表
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT,
    mode TEXT DEFAULT 'explore',  -- plan | explore | edit
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    metadata JSON
);

-- 消息表
CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,           -- user | assistant | system | tool
    content TEXT NOT NULL,
    tool_calls JSON,              -- 工具调用记录
    token_count INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
);

-- 项目记忆表
CREATE TABLE project_memories (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    category TEXT NOT NULL,       -- character | worldview | plot | foreshadowing | timeline | style
    key TEXT NOT NULL,
    value JSON NOT NULL,
    version INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active',  -- active | conflicted | deprecated
    embedding_id TEXT,            -- 关联 LanceDB 向量 ID
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 记忆版本历史表
CREATE TABLE memory_versions (
    id TEXT PRIMARY KEY,
    memory_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    value JSON NOT NULL,
    source_session_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (memory_id) REFERENCES project_memories(id)
);

-- 文件索引表（加速搜索）
CREATE TABLE file_index (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_type TEXT NOT NULL,      -- chapter | character | worldbuilding | outline
    content_hash TEXT,
    word_count INTEGER,
    indexed_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## 六、安全与隐私

| 维度 | 策略 |
|------|------|
| **数据本地化** | 所有项目数据和会话历史默认存储在用户本地磁盘 |
| **API 密钥管理** | 加密存储于系统密钥链（macOS Keychain / Windows Credential Manager） |
| **Shell 沙箱** | 可执行命令白名单制，默认限制文件写入范围到项目目录内 |
| **联网隔离** | 联网搜索为可选项，用户可全局关闭 |
| **隐私模式** | 支持完全离线模式（使用本地 LLM），零数据外传 |
| **数据导出** | 支持一键导出全部项目数据为标准格式 |

---

## 七、可扩展性设计

### 7.1 工具插件接口

```typescript
interface ToolPlugin {
  name: string;
  description: string;
  parameters: JSONSchema;
  execute: (params: any, context: ToolContext) => Promise<ToolResult>;
  permissions: Permission[];
}
```

### 7.2 技能包格式

```json
{
  "name": "character-designer",
  "version": "1.0.0",
  "description": "人物角色深度设计技能",
  "triggers": ["设计角色", "人物设定", "character"],
  "system_prompt": "...",
  "tools": ["file_read", "web_search"],
  "parameters": {
    "name": "string",
    "role": "string",
    "depth": "basic | detailed | comprehensive"
  }
}
```

### 7.3 LLM Provider 适配器

系统通过统一的 `LLMProvider` 接口支持任意 LLM 服务：

```typescript
interface LLMProvider {
  id: string;
  name: string;
  chat(messages: Message[], options: ChatOptions): AsyncGenerator<Chunk>;
  models(): Promise<ModelInfo[]>;
  supportsTools(): boolean;
  maxContextTokens(model: string): number;
}
```

内置 Provider：
- OpenAI (GPT-4o, GPT-4.5)
- Anthropic (Claude Opus 4, Sonnet 4)
- DeepSeek (V3, R1)
- Ollama (本地模型通用接口)
- 自定义 OpenAI-compatible API

---

*最后更新：2026-05-09*

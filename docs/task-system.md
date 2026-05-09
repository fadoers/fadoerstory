# StoryCode — 任务编排与子智能体系统

## 一、任务系统概览

StoryCode 的任务系统允许用户将复杂的创作需求分解为多个可管理、可并行的子任务，由主 Agent 或子 Agent 分别执行，最终汇聚结果。

```
用户需求："重写前三章，统一人物性格，并优化整体节奏"
    │
    ▼
┌─────────────────────────────┐
│       任务编排引擎            │
│  (Task Orchestration Engine) │
├─────────────────────────────┤
│ 分析需求 → 拆分为子任务       │
│ 确定依赖关系                 │
│ 分发到执行单元               │
│ 监控进度                     │
│ 汇聚结果                     │
└─────────────────────────────┘
    │
    ├──→ 子任务1: 分析人物性格一致性 → 子Agent A → 输出性格一致性报告
    ├──→ 子任务2: 重写第1章 → 子Agent B → 新第1章
    ├──→ 子任务3: 重写第2章 → 子Agent C → 新第2章
    └──→ 子任务4: 重写第3章 → 子Agent D → 新第3章
                │
                ├──→ 子任务5: 节奏分析 → 子Agent E → 节奏优化建议
                │         (依赖子任务2,3,4完成)
                │
                ▼
         ┌─────────────┐
         │  结果汇聚     │
         │  生成总结报告 │
         └─────────────┘
```

---

## 二、任务模型

### 2.1 任务结构

```typescript
interface Task {
  id: string;
  parentId?: string;              // 父任务 ID（子任务）
  sessionId: string;              // 所属会话
  projectId: string;              // 所属项目
  
  // 基本信息
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  
  // 执行配置
  mode: SessionMode;              // 执行模式
  agentType: TaskAgentType;       // 执行者类型
  allowedTools: string[];         // 允许使用的工具
  skillId?: string;               // 关联的技能
  
  // 依赖关系
  dependencies: string[];         // 依赖的任务 ID 列表
  dependencyType: DependencyType; // all | any
  
  // 执行结果
  result?: TaskResult;
  error?: string;
  
  // 时间信息
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  estimatedDuration?: number;     // 预估耗时（秒）
  
  // 进度
  progress: TaskProgress;
}

type TaskStatus = 'pending' | 'queued' | 'running' | 'paused' | 
                  'completed' | 'failed' | 'cancelled';

type TaskPriority = 'low' | 'normal' | 'high' | 'critical';

type TaskAgentType = 'main' | 'sub' | 'specialist';

type DependencyType = 'all' | 'any'; // all: 所有依赖完成才执行 | any: 任一完成即执行

interface TaskProgress {
  percentage: number;             // 0-100
  currentStep: string;            // 当前步骤描述
  completedSteps: number;
  totalSteps: number;
}

interface TaskResult {
  summary: string;
  artifacts: TaskArtifact[];      // 产出物列表
  metrics: TaskMetrics;
}

interface TaskArtifact {
  type: 'file' | 'memory_update' | 'analysis_report' | 'generated_text';
  path?: string;                  // 文件路径
  content?: string;               // 直接内容
  metadata: Record<string, any>;
}
```

### 2.2 任务并发配置

```typescript
interface TaskConcurrencyConfig {
  maxParallelTasks: number;       // 最大并行任务数（默认 5）
  maxSubAgents: number;           // 最大子智能体数（默认 10）
  rateLimitPerMinute: number;     // 每分钟最大 LLM 请求数
  queueStrategy: 'fifo' | 'priority'; // 队列策略
}
```

---

## 三、任务编排引擎

### 3.1 任务拆分

任务拆分由 LLM 完成，通过专用的"任务拆分 Prompt"：

```
用户输入："重写前三章，统一人物性格，优化节奏"

LLM 分析后输出：
{
  "tasks": [
    {
      "id": "task-1",
      "title": "分析当前人物性格表现",
      "description": "通读前三章，提取每个主要人物的性格表现、对话风格、行为模式",
      "mode": "explore",
      "priority": "high",
      "dependencies": [],
      "estimatedDuration": 60
    },
    {
      "id": "task-2",
      "title": "重写第一章",
      "description": "基于性格分析结果重写第一章，确保人物性格一致",
      "mode": "edit",
      "priority": "high",
      "dependencies": ["task-1"],
      "estimatedDuration": 180
    },
    // ... task-3, task-4
    {
      "id": "task-5",
      "title": "优化整体节奏",
      "description": "分析三章的节奏分布，提出优化建议并实施",
      "mode": "edit",
      "priority": "normal",
      "dependencies": ["task-2", "task-3", "task-4"],
      "estimatedDuration": 120
    }
  ],
  "estimatedTotalDuration": 420,
  "parallelGroups": [
    ["task-2", "task-3", "task-4"],  // 可并行
    ["task-5"]                         // 需要前面完成
  ]
}
```

### 3.2 任务执行流程

```
┌─────────────────────────────────────────┐
│              任务执行引擎                 │
├─────────────────────────────────────────┤
│                                          │
│  1. 接收任务图                           │
│       │                                  │
│       ▼                                  │
│  2. 拓扑排序（确定执行顺序）              │
│       │                                  │
│       ▼                                  │
│  3. 执行循环                             │
│       │                                  │
│       ├─→ 找出所有「依赖已满足」的任务    │
│       ├─→ 按优先级排序                    │
│       ├─→ 分配执行单元（不超过并发上限）  │
│       │       │                           │
│       │       ├─→ 主 Agent（UI 可见）     │
│       │       ├─→ 子 Agent 1（后台）      │
│       │       ├─→ 子 Agent 2（后台）      │
│       │       └─→ ...                    │
│       │                                   │
│       ├─→ 等待任一任务完成                │
│       ├─→ 更新任务状态                    │
│       └─→ 循环直到全部完成或失败          │
│                                          │
│  4. 结果汇聚与报告                        │
│                                          │
└─────────────────────────────────────────┘
```

### 3.3 任务状态机

```
                    ┌──────────┐
                    │  pending │
                    └────┬─────┘
                         │ 依赖满足
                         ▼
                    ┌──────────┐
               ┌───→│  queued  │
               │    └────┬─────┘
               │         │ 有空闲执行单元
               │         ▼
               │    ┌──────────┐
               │    │ running  │←───┐
               │    └──┬───┬───┘    │
               │       │   │        │
               │       │   └──→ pause ──→ resume
               │       │
               │       ├──→ completed
               │       │
               │       └──→ failed ──→ retry ──→ queued
               │
               └── cancelled
```

### 3.4 任务进度追踪 UI

```
┌─────────────────────────────────────────┐
│ 📋 任务进度                              │
├─────────────────────────────────────────┤
│                                          │
│ ┌─ 重写前三章 ───────────────────────┐  │
│ │ 进度: ████████░░ 80% (4/5 完成)    │  │
│ │                                     │  │
│ │ ✓ 分析人物性格           已完成     │  │
│ │ ✓ 重写第1章              已完成     │  │
│ │ ● 重写第2章              运行中...  │  │ ← 当前执行的
│ │ ◌ 重写第3章              排队中     │  │
│ │ ◌ 优化整体节奏           等待依赖   │  │ ← 依赖未满足
│ │                                     │  │
│ │ [暂停全部] [取消] [查看详情]        │  │
│ └─────────────────────────────────────┘  │
│                                          │
│ 预估剩余时间: 2 分钟                      │
└─────────────────────────────────────────┘
```

---

## 四、子智能体系统

### 4.1 子 Agent 架构

```
                    ┌──────────────┐
                    │  主 Agent     │  ← 与用户交互，显示在聊天面板
                    │ (Main Agent) │     用户可见的执行过程
                    └──────┬───────┘
                           │ 任务分发
          ┌────────────────┼────────────────┐
          │                │                │
          ▼                ▼                ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │ 子Agent 1│    │ 子Agent 2│    │ 子Agent 3│   ← 后台执行
    │(角色分析) │    │(内容重写) │    │(风格优化) │      独立上下文窗口
    └──────────┘    └──────────┘    └──────────┘      不污染主会话
```

### 4.2 子 Agent 类型

| 类型 | 用途 | 示例 |
|------|------|------|
| **通用子 Agent** | 执行通用任务 | 重写章节、搜索信息 |
| **专家子 Agent** | 执行特定领域任务 | 人物性格分析、节奏评估 |
| **工具子 Agent** | 批量执行工具操作 | 批量替换、批量格式化 |
| **探索子 Agent** | 发散探索，不修改内容 | 研究参考资料、创意发散 |
| **记忆子 Agent** | 读写项目记忆 | 提取设定、更新人物档案 |

### 4.3 子 Agent 配置

```typescript
interface SubAgentConfig {
  id: string;
  name: string;
  type: TaskAgentType;
  
  // 模型配置（可与主 Agent 不同）
  model?: string;                  // 使用不同的模型（如用更便宜模型做简单任务）
  maxTokens?: number;
  temperature?: number;
  
  // 上下文配置
  inheritMemory: boolean;          // 是否继承项目记忆
  inheritConversation: boolean;    // 是否继承主会话上下文
  contextBudget: number;           // 上下文 Token 预算
  
  // 工具权限
  allowedTools: string[];          // 允许使用的工具白名单
  deniedTools: string[];           // 禁止使用的工具黑名单
  
  // 执行限制
  maxSteps: number;                // 最大推理步骤数（默认 20）
  timeout: number;                 // 超时时间（ms）
  
  // 结果处理
  resultFormat: 'text' | 'json' | 'file';  // 期望的输出格式
  autoMerge: boolean;              // 是否自动合并结果到主会话
}
```

### 4.4 子 Agent 间通信

```
子 Agent A ──→ 执行结果 ──→ 任务引擎 ──→ 注入到子 Agent B 的上下文
                                              │
                          子 Agent B ←─────────┘
                          "基于 A 的分析结果，执行下一步..."
```

- 子 Agent 不直接通信
- 通过任务引擎进行结果传递
- 传递内容：结构化 JSON 结果
- 支持"流水线"模式：A 的输出 → B 的输入

### 4.5 子 Agent 生命周期

```
创建 ──→ 配置 ──→ 运行 ──→ 完成
                     │
                     ├──→ 超时 → 强制终止 → 返回部分结果
                     ├──→ 错误 → 重试（最多3次）→ 失败
                     └──→ 手动取消
```

---

## 五、三种工作模式详解

### 5.1 模式概览

| 维度 | Plan 规划模式 | Explore 探索模式 | Edit 编辑模式 |
|------|-------------|-----------------|-------------|
| **核心目标** | 制定计划和设计方案 | 发散创意、深入研究 | 修改和优化内容 |
| **输出类型** | 结构化计划、大纲、方案 | 想法、灵感、参考资料 | 修改后的文本、diff |
| **工具倾向** | outline_read/write、worldview | web_search、memory_search | file_read/edit/write |
| **文件修改** | 主要是大纲和设定文件 | 很少修改 | 频繁修改章节文件 |
| **交互风格** | 引导式、结构化 | 对话式、发散式 | 指令式、精确 |
| **Token 消耗** | 中 | 低-中 | 高 |
| **典型场景** | 设计大纲、分卷规划 | 卡文突破、灵感探索 | 文本润色、重写 |

### 5.2 模式切换

```
用户在聊天中：
- 输入 /plan → 切换到规划模式
- 输入 /explore → 切换到探索模式
- 输入 /edit → 切换到编辑模式
- 快捷键 Cmd+Enter → 循环切换模式
- 点击顶部模式指示器 → 弹出模式选择器

模式切换时：
1. 当前会话上下文保留
2. 系统 Prompt 的模式层替换
3. 工具权限根据模式调整
4. UI 的模式指示器更新（颜色、图标变化）
```

### 5.3 模式指示器 UI

```
┌─────────────────────────────────────────┐
│  📋 PLAN  ● EXPLORE  ✏️ EDIT            │  ← 模式切换按钮组
│  [当前模式高亮，橙色调]                   │
│                                          │
│  或                                       │
│                                          │
│  [✏️ 编辑模式 ▾]                         │  ← 下拉切换
└─────────────────────────────────────────┘
```

颜色方案：
- Plan：蓝色系（`#3B82F6`）
- Explore：紫色系（`#8B5CF6`）
- Edit：橙色系（`#F97316`，主题色）

---

## 六、任务模板与预设

### 6.1 常用任务模板

用户可将常用的任务组合保存为模板，一键执行：

```json
{
  "name": "新章节发布前检查",
  "tasks": [
    { "title": "错别字检查", "skill": "proofread", "priority": "high" },
    { "title": "人物一致性检查", "skill": "consistency_check", "priority": "high" },
    { "title": "伏笔标注", "skill": "foreshadowing", "priority": "normal" },
    { "title": "生成章节摘要", "priority": "low" },
    { "title": "优化章节末尾钩子", "skill": "hook_design", "priority": "normal" }
  ],
  "parallelGroups": [["task-1", "task-2"], ["task-3"], ["task-4", "task-5"]]
}
```

### 6.2 自动触发任务

| 触发事件 | 自动执行的任务 |
|---------|--------------|
| 章节保存 | 字数统计 + 错别字快速扫描 |
| 项目打开 | 记忆一致性检查（后台静默） |
| 新角色首次出场 | 自动创建角色档案草稿 |
| 设定首次提及 | 自动添加到世界观记忆 |
| 每日首次启动 | 进度简报（昨日写了多少、下一步计划） |

---

## 七、错误处理与容错

### 7.1 任务失败处理

```
任务失败
    │
    ├─→ 重试（自动）
    │     ├─→ 第1次：使用相同参数重试
    │     ├─→ 第2次：降低复杂度重试（拆分更小步骤）
    │     └─→ 第3次：降级处理（使用简化版本）
    │
    ├─→ 跳过（如果 non-critical）
    │     标记为 "skipped"，任务继续
    │
    └─→ 终止（如果 critical）
          通知用户，保存已完成的任务结果
```

### 7.2 部分结果处理

- 即使子任务失败，已执行的部分也尽可能保留
- 例如：批量重写 10 章，第 7 章失败，前 6 章的结果仍然可用
- 用户可手动修复失败的任务并重试

---

*最后更新：2026-05-09*

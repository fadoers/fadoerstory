# StoryCode — 工具与技能系统 + Prompt 编排

## 第一部分：工具系统

### 一、工具系统架构

工具系统基于 **声明式工具注册 + 运行时调度** 的设计模式，类似于 MCP (Model Context Protocol) 的思想，但针对小说创作场景深度定制。

```
┌─────────────────────────────────────────────────────┐
│                   Tool Registry                      │
│  (全局工具注册表，存储所有可用工具的元信息和处理器)    │
├─────────────────────────────────────────────────────┤
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌──────────┐  │
│  │文件工具│  │搜索工具│  │系统工具│  │网络工具  │  │
│  └────────┘  └────────┘  └────────┘  └──────────┘  │
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌──────────┐  │
│  │小说工具│  │分析工具│  │自定义  │  │扩展工具  │  │
│  └────────┘  └────────┘  └────────┘  └──────────┘  │
└─────────────────────────────────────────────────────┘
```

### 二、工具定义规范

```typescript
interface ToolDefinition {
  // 基本信息
  name: string;                    // 工具名称（英文，给 LLM 的 function name）
  displayName: string;             // 显示名称（中文，给用户看）
  description: string;             // 功能描述（LLM 据此判断何时调用）
  
  // 参数定义（JSON Schema）
  parameters: {
    type: 'object';
    properties: Record<string, ParameterDef>;
    required: string[];
  };
  
  // 执行配置
  handler: (params: any, context: ToolContext) => Promise<ToolResult>;
  permissions: Permission[];       // 所需权限
  timeout?: number;                // 超时时间（ms），默认 30000
  requiresConfirmation?: boolean;  // 是否需要用户确认后执行
  
  // 分类
  category: ToolCategory;
  tags: string[];
}

type ToolCategory = 'file' | 'search' | 'system' | 'network' | 'novel' | 'analysis' | 'custom';

interface ToolResult {
  success: boolean;
  data?: any;                      // 成功时返回的数据
  error?: string;                  // 失败时的错误信息
  metadata?: {
    duration: number;              // 执行耗时
    tokensUsed?: number;           // Token 消耗（如涉及 LLM）
  };
}
```

### 三、内置工具清单

#### 3.1 文件工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `file_read` | 读取文件内容（支持分页、指定行范围） | `read` |
| `file_write` | 创建/覆盖写入文件 | `write` |
| `file_edit` | 精确字符串替换编辑文件（多文件支持） | `write` |
| `file_append` | 追加内容到文件末尾 | `write` |
| `file_delete` | 删除文件（需确认） | `write` |
| `file_list` | 列出目录内容 | `read` |
| `file_move` | 移动/重命名文件 | `write` |
| `file_info` | 获取文件元信息（大小、修改时间、字数） | `read` |

#### 3.2 搜索工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `search_content` | 正则表达式全文搜索（跨文件） | `read` |
| `search_file` | 按文件名/glob 模式搜索文件 | `read` |
| `search_memory` | 搜索项目记忆（语义 + 关键词） | `read` |
| `search_session` | 搜索会话历史记录 | `read` |
| `search_replace` | 全局搜索替换（跨文件，需确认） | `write` |

**search_content 参数示例**：

```json
{
  "pattern": "主角.*觉醒",
  "path": "chapters/",
  "include": "*.md",
  "contextLines": 3,
  "caseSensitive": false
}
```

#### 3.3 系统工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `shell_exec` | 执行 Shell 命令（沙箱限制） | `execute` |
| `env_get` | 获取环境变量 | `read` |
| `timer_set` | 设置定时器/提醒（如"写完500字提醒我"） | `system` |

#### 3.4 网络工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `web_search` | 联网搜索（用户可选开启） | `network` |
| `web_fetch` | 获取指定 URL 内容并转换为 Markdown | `network` |

#### 3.5 小说专属工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `chapter_create` | 创建新章节文件并写入模板 | `write` |
| `chapter_analyze` | 分析章节（字数、节奏、人物出场、情节密度） | `read` |
| `character_add` | 添加/更新人物档案到项目记忆 | `write` |
| `character_find` | 查找人物信息 | `read` |
| `worldview_add` | 添加/更新世界观设定 | `write` |
| `worldview_query` | 查询世界观设定 | `read` |
| `foreshadowing_track` | 记录/更新/回收伏笔 | `write` |
| `foreshadowing_list` | 列出伏笔（按状态分类） | `read` |
| `timeline_add` | 添加时间线事件 | `write` |
| `timeline_query` | 查询时间线 | `read` |
| `outline_read` | 读取大纲结构 | `read` |
| `outline_update` | 更新大纲 | `write` |

#### 3.6 分析工具

| 工具名 | 功能 | 权限 |
|--------|------|------|
| `style_analyze` | 分析文本风格（句子长度分布、修辞、语气） | `read` |
| `consistency_check` | 一致性检查（人物属性、设定是否前后矛盾） | `read` |
| `pacing_analyze` | 节奏分析（按段落标注快慢节奏） | `read` |
| `dialogue_extract` | 提取/分析对话（出场频率、说话风格） | `read` |
| `word_count` | 字数统计（总字/章字/日更） | `read` |

---

## 第二部分：技能系统

### 四、技能系统设计

技能（Skill）是**预编排的 Prompt + 工具组合 + 参数模板**，代表一个完整的写作工作流。

```
Skill = 角色 Prompt + 工作流步骤 + 工具调用策略 + 输出模板
```

### 五、技能定义规范

```typescript
interface SkillDefinition {
  // 基本信息
  name: string;                    // 技能标识符（英文）
  displayName: string;             // 显示名称（中文）
  description: string;             // 描述
  version: string;                 // 语义化版本
  
  // 触发方式
  triggers: {
    commands: string[];            // 命令触发词，如 "/character_design"
    keywords: string[];            // 自然语言触发词，如 ["设计角色", "人物设定"]
  };
  
  // 参数
  parameters: Record<string, SkillParameter>;
  
  // 核心定义
  systemPrompt: string;            // 技能系统 Prompt（支持模板变量）
  workflow: SkillStep[];           // 工作流步骤
  allowedTools: string[];          // 允许调用的工具列表
  
  // 元数据
  category: string;
  tags: string[];
  author?: string;
  icon?: string;                   // 图标（emoji 或 icon name）
}

interface SkillStep {
  name: string;
  description: string;
  prompt?: string;                 // 该步骤的额外 Prompt
  tools?: string[];                // 该步骤需要的工具
  requiresConfirmation?: boolean;  // 是否需要用户确认
  outputFormat?: string;           // 输出格式描述
}

interface SkillParameter {
  type: 'string' | 'number' | 'boolean' | 'enum';
  description: string;
  required: boolean;
  default?: any;
  enum?: string[];                 // type 为 enum 时的可选值
}
```

### 六、内置技能清单

#### 6.1 创作核心技能

| 技能名 | 触发命令 | 功能描述 |
|--------|---------|---------|
| `character_design` | `/character` | 深度人物角色设计（外貌、性格、背景、弧线、对白风格） |
| `worldbuilding` | `/worldbuilding` | 世界观构建（地理、历史、社会、力量体系） |
| `outline_creator` | `/outline` | 大纲生成与编排（主线+支线+章节拆分） |
| `plot_design` | `/plot` | 情节设计（冲突设置、转折点、高潮设计） |
| `foreshadowing` | `/foreshadow` | 伏笔设计与管理（埋设策略、回收时机） |
| `dialogue_polish` | `/dialogue` | 对话润色（角色辨识度、语气、潜台词） |
| `style_polish` | `/polish` | 文笔润色（句式优化、修辞增强、节奏调整） |
| `fight_scene` | `/fight` | 战斗场景设计（动作描写、节奏控制、招式命名） |
| `emotional_scene` | `/emotion` | 情感场景渲染（心理描写、氛围营造、情感递进） |
| `romance_scene` | `/romance` | 感情线描写（暧昧、互动、情感冲突） |

#### 6.2 分析与规划技能

| 技能名 | 触发命令 | 功能描述 |
|--------|---------|---------|
| `chapter_review` | `/review` | 章节评审（剧情逻辑、人物一致性、节奏评估） |
| `pacing_optimize` | `/pacing` | 节奏优化建议（快慢节奏分布、信息密度调整） |
| `hook_design` | `/hook` | 钩子设计（章节开头抓人、结尾悬念、翻页钩子） |
| `reader_analysis` | `/reader` | 读者视角分析（期待管理、爽点密度、情感曲线） |
| `synopsis_gen` | `/synopsis` | 简介/推荐语生成（适合投稿和平台推荐） |

#### 6.3 效率技能

| 技能名 | 触发命令 | 功能描述 |
|--------|---------|---------|
| `batch_process` | `/batch` | 批量处理（批量修改人物名、批量格式调整等） |
| `chapter_split` | `/split` | 章节拆分（将长章节智能拆分为多个章节） |
| `chapter_merge` | `/merge` | 章节合并 |
| `format_convert` | `/format` | 格式转换（Markdown → 各平台格式） |
| `proofread` | `/proofread` | 校对（错别字、标点、语法、前后称谓一致） |

### 七、自定义技能

#### 7.1 创建方式

1. **对话式创建**：
   ```
   用户："帮我创建一个技能，专门用来写玄幻小说的拍卖会场景"
   AI：引导用户定义参数、输出格式、触发词等
   ```

2. **JSON 模板创建**：
   用户编写 JSON 配置文件，放入 `skills/` 目录

3. **从会话提取**：
   将一个成功的对话流程"保存为技能"，自动提取关键 Prompt 和步骤

#### 7.2 技能存储位置

```
技能查找优先级：
1. 项目级技能：~/StoryCode/projects/{project-id}/skills/
2. 全局技能：~/StoryCode/skills/
3. 内置技能：应用安装目录/skills/
```

#### 7.3 技能市场（远期规划）

- 用户可将技能发布到技能市场（类似 VSCode 插件市场）
- 支持评分、评论、Fork
- 技能包格式：`.scskill`（包含 JSON + 可选资源文件）

---

## 第三部分：Prompt 编排引擎

### 八、分层 Prompt 架构

```
总 Prompt = 基础层 + 项目层 + 模式层 + 技能层 + 动态层 + 用户输入
```

```
┌─────────────────────────────────────────┐
│ 基础层 (Foundation)                     │  ← 角色定义、行为规范、安全限制
│ "你是一位专业的网络小说写作助手..."      │     始终存在，不可修改
├─────────────────────────────────────────┤
│ 项目层 (Project)                        │  ← 项目记忆注入（世界观、人物等）
│ "当前小说《大明风云》设定如下..."        │     根据语义搜索动态注入
├─────────────────────────────────────────┤
│ 模式层 (Mode)                           │  ← 当前工作模式的行为约束
│ Plan: "你当前处于规划模式..."     │     模式切换时替换
│ Explore: "你当前处于探索模式..."   │
│ Edit: "你当前处于编辑模式..."     │
├─────────────────────────────────────────┤
│ 技能层 (Skill)                          │  ← 激活的技能 Prompt
│ "使用 character_design 技能..."          │     # 触发或手动激活
├─────────────────────────────────────────┤
│ 动态层 (Dynamic)                        │  ← 引用文件、工具结果、上下文
│ "@chapters/ch3.md 内容如下..."           │     每次调用动态变化
├─────────────────────────────────────────┤
│ 用户消息                                  │  ← 用户的输入
│ "/edit @ch3.md #polish 润色这段"         │
└─────────────────────────────────────────┘
```

### 九、模式 Prompt 设计

#### 9.1 Plan 模式（规划模式）

```markdown
## 角色
你当前处于**规划模式**。你的主要任务是帮助作者进行小说的规划和设计。

## 行为准则
- 优先输出结构化的计划、大纲、设计方案
- 不要直接生成小说正文，而是生成规划和指导
- 使用表格、列表、树形结构等清晰呈现信息
- 主动指出潜在的问题和风险
- 提供替代方案供作者选择

## 输出要求
- 输出应包含：目标 → 方案 → 步骤 → 评估
- 每个步骤应有明确的输入/输出
- 标注方案的优势和劣势

## 适用场景
- 大纲设计
- 情节规划
- 人物设计
- 世界观构建
- 章节拆分
```

#### 9.2 Explore 模式（探索模式）

```markdown
## 角色
你当前处于**探索模式**。你的主要任务是帮助作者拓展思路、发散创意、深入研究。

## 行为准则
- 鼓励发散思维，提供多个创意方向
- 对作者的灵感进行深度展开和延伸
- 可以做"如果...会怎样"的推演
- 提供参考资料和类似案例
- 不做最终决策，而是提供丰富的选项

## 输出要求
- 提供 3-5 个不同方向的思路
- 每个方向标注：有趣程度、可行性、风险
- 可以包含思维导图式的关联
- 欢迎作者继续追问和细化

## 适用场景
- 灵感探索
- 人物关系发散
- 世界观拓展
- "卡文"突破
- 创意脑暴
```

#### 9.3 Edit 模式（编辑模式）

```markdown
## 角色
你当前处于**编辑模式**。你的主要任务是帮助作者打磨和优化已有文本。

## 行为准则
- 聚焦于文本本身的改进（语言、结构、节奏）
- 使用精确编辑（精确替换），而非重写整段
- 每次编辑需说明：改了什么、为什么改
- 尊重作者的原有风格和意图
- 使用 diff 友好的方式提供修改建议

## 输出要求
- 输出格式：原文片段 → 修改版本 → 修改说明
- 优先使用 file_edit 工具进行精确修改
- 不要删除任何原有好的内容
- 提出改进建议时附带原因

## 适用场景
- 文本润色
- 节奏调整
- 对话优化
- 错别字修正
- 风格统一
```

### 十、Prompt 模板系统

#### 10.1 模板变量

```typescript
// 在 systemPrompt 中可使用以下变量
const templateVariables = {
  // 项目信息
  '{{project.name}}': '小说名称',
  '{{project.type}}': '小说类型',
  '{{project.synopsis}}': '一句话简介',
  
  // 会话信息
  '{{session.mode}}': '当前模式',
  '{{session.title}}': '会话标题',
  '{{session.messageCount}}': '消息数量',
  
  // 当前上下文
  '{{context.currentChapter}}': '当前编辑的章节',
  '{{context.recentEvents}}': '最近的情节进展（摘要）',
  
  // 用户信息
  '{{user.preferNarration}}': '用户偏好的叙述视角',
  '{{user.writingStyle}}': '用户的写作风格',
  
  // 动态注入
  '{{memory.characters}}': '相关人物信息',
  '{{memory.worldview}}': '相关世界观信息',
  '{{memory.foreshadowing}}': '相关伏笔信息',
};
```

#### 10.2 模板继承

```
base_prompt (基础模板)
    ├── mode_plan (继承 base，添加规划模式行为)
    ├── mode_explore (继承 base，添加探索模式行为)
    └── mode_edit (继承 base，添加编辑模式行为)
            └── skill_style_polish (继承 mode_edit，添加润色技能行为)
```

### 十一、上下文窗口动态管理

```typescript
class ContextBudgetManager {
  // Token 预算分配
  allocateBudget(totalTokens: number): BudgetAllocation {
    return {
      systemPrompt: Math.floor(totalTokens * 0.05),      // 5%
      projectMemory: Math.floor(totalTokens * 0.15),      // 15%
      skillPrompt: Math.floor(totalTokens * 0.05),        // 5%
      fileReferences: Math.floor(totalTokens * 0.25),     // 25%
      conversationHistory: Math.floor(totalTokens * 0.45), // 45%
      toolResults: Math.floor(totalTokens * 0.05),        // 5%
    };
  }
  
  // 对话历史智能裁剪
  trimHistory(messages: Message[], remainingBudget: number): Message[] {
    // 1. 保留最近 N 轮完整对话
    // 2. 更早的对话生成渐进式摘要
    // 3. 保留所有 system 消息
    // 4. 保留所有包含工具调用的消息
  }
}
```

### 十二、Prompt 版本管理与 A/B 测试

- 所有 Prompt 模板支持版本管理（Git 集成）
- 支持 A/B 测试：同一任务用两个 Prompt 变体执行，对比效果
- Prompt 性能指标追踪：用户采纳率、修改次数、满意度

---

*最后更新：2026-05-09*

// ============================================================
// 技能定义与注册中心
// ============================================================

import type { SkillDefinition } from '@/types'

export const builtinSkills: SkillDefinition[] = [
  {
    name: 'character_design',
    displayName: '人物角色设计',
    description: '深度人物角色设计（外貌、性格、背景、弧线、对白风格）',
    version: '1.0.0',
    triggers: { commands: ['/character'], keywords: ['设计角色', '人物设定', '角色设计'] },
    parameters: {
      name: { type: 'string', description: '角色姓名', required: true },
      role: { type: 'string', description: '角色定位', required: false },
      depth: { type: 'enum', description: '设计深度', required: false, default: 'detailed', enum: ['basic', 'detailed', 'comprehensive'] },
    },
    category: '创作',
    tags: ['人物', '设计'],
    icon: '👤',
  },
  {
    name: 'worldbuilding',
    displayName: '世界观构建',
    description: '世界观构建（地理、历史、社会结构、力量体系）',
    version: '1.0.0',
    triggers: { commands: ['/worldbuilding'], keywords: ['世界观', '设定', '世界构建'] },
    parameters: {
      aspect: { type: 'string', description: '聚焦方面', required: false },
    },
    category: '创作',
    tags: ['世界观', '设定'],
    icon: '🌍',
  },
  {
    name: 'outline_creator',
    displayName: '大纲设计',
    description: '大纲生成与编排（主线+支线+章节拆分）',
    version: '1.0.0',
    triggers: { commands: ['/outline'], keywords: ['大纲', '章节规划', '剧情结构'] },
    parameters: {
      structure: { type: 'enum', description: '结构类型', required: false, enum: ['three-act', 'hero-journey', 'kishotenketsu', 'volume'] },
    },
    category: '创作',
    tags: ['大纲', '规划'],
    icon: '📜',
  },
  {
    name: 'style_polish',
    displayName: '文笔润色',
    description: '文笔润色（句式优化、修辞增强、节奏调整）',
    version: '1.0.0',
    triggers: { commands: ['/polish'], keywords: ['润色', '文笔', '优化', '改写'] },
    parameters: {
      style: { type: 'enum', description: '目标风格', required: false, enum: ['精炼', '华丽', '口语化', '古风', '保持原风格'] },
    },
    category: '编辑',
    tags: ['润色', '风格'],
    icon: '✨',
  },
  {
    name: 'dialogue_polish',
    displayName: '对话润色',
    description: '对话润色（增强角色辨识度、语气、潜台词）',
    version: '1.0.0',
    triggers: { commands: ['/dialogue'], keywords: ['对话', '对白', '台词'] },
    parameters: {
      character: { type: 'string', description: '目标角色', required: false },
    },
    category: '编辑',
    tags: ['对话', '润色'],
    icon: '💬',
  },
  {
    name: 'fight_scene',
    displayName: '战斗场景',
    description: '战斗场景设计（动作描写、节奏控制、招式命名）',
    version: '1.0.0',
    triggers: { commands: ['/fight'], keywords: ['战斗', '打斗', '武打'] },
    parameters: {},
    category: '创作',
    tags: ['战斗', '动作'],
    icon: '⚔️',
  },
  {
    name: 'emotional_scene',
    displayName: '情感场景',
    description: '情感场景渲染（心理描写、氛围营造、情感递进）',
    version: '1.0.0',
    triggers: { commands: ['/emotion'], keywords: ['情感', '感人', '心理描写'] },
    parameters: {
      emotion: { type: 'string', description: '目标情感', required: false },
    },
    category: '创作',
    tags: ['情感', '心理'],
    icon: '💔',
  },
  {
    name: 'hook_design',
    displayName: '钩子设计',
    description: '钩子设计（章节开头抓人、结尾悬念、翻页钩子）',
    version: '1.0.0',
    triggers: { commands: ['/hook'], keywords: ['钩子', '悬念', '开头', '结尾'] },
    parameters: {
      position: { type: 'enum', description: '位置', required: false, enum: ['开头', '结尾', '两者'] },
    },
    category: '创作',
    tags: ['钩子', '悬念'],
    icon: '🪝',
  },
  {
    name: 'proofread',
    displayName: '校对',
    description: '校对检查（错别字、标点、语法、称谓一致）',
    version: '1.0.0',
    triggers: { commands: ['/proofread'], keywords: ['校对', '检查', '错别字'] },
    parameters: {},
    category: '编辑',
    tags: ['校对', '纠错'],
    icon: '🔍',
  },
  {
    name: 'chapter_review',
    displayName: '章节评审',
    description: '章节评审（剧情逻辑、人物一致性、节奏评估）',
    version: '1.0.0',
    triggers: { commands: ['/review'], keywords: ['评审', '评价', '审阅'] },
    parameters: {
      focus: { type: 'enum', description: '评审重点', required: false, enum: ['全面', '剧情', '人物', '节奏', '文笔'] },
    },
    category: '分析',
    tags: ['评审', '分析'],
    icon: '📊',
  },
  {
    name: 'synopsis_gen',
    displayName: '简介生成',
    description: '简介/推荐语生成（适合投稿和平台推荐）',
    version: '1.0.0',
    triggers: { commands: ['/synopsis'], keywords: ['简介', '推荐语', '介绍'] },
    parameters: {
      platform: { type: 'string', description: '目标平台', required: false },
    },
    category: '效率',
    tags: ['简介', '推广'],
    icon: '📝',
  },
  {
    name: 'batch_process',
    displayName: '批量处理',
    description: '批量处理（批量修改人物名、批量格式调整等）',
    version: '1.0.0',
    triggers: { commands: ['/batch'], keywords: ['批量', '替换', '统一'] },
    parameters: {
      operation: { type: 'string', description: '操作描述', required: true },
    },
    category: '效率',
    tags: ['批量', '效率'],
    icon: '⚡',
  },
]

// 技能对应的系统 Prompt 注入
export const skillPrompts: Record<string, string> = {
  character_design: `## 技能：人物角色设计
你正在帮助作者设计角色。请按以下结构输出：
1. 基础信息（姓名、年龄、外貌）
2. 性格特征（MBTI 可选、优点/缺点、习惯）
3. 背景故事（出身、关键经历、动机、目标）
4. 能力体系（技能、特长）
5. 角色弧线（成长轨迹、内心矛盾）
6. 对白风格（说话方式、口头禅）`,

  worldbuilding: `## 技能：世界观构建
你正在帮助作者构建世界观。请从以下维度引导：
- 地理环境与资源分布
- 历史背景与重大事件
- 社会结构与政治体系
- 力量/魔法/科技体系
- 文化习俗与宗教
- 势力/组织关系
优先让作者回答关键问题，再生成结构化设定。`,

  outline_creator: `## 技能：大纲设计
你正在帮助作者设计故事大纲。请输出结构化的章节规划：
- 卷/幕划分及其主题
- 每章的核心冲突和推进点
- 关键转折点和高潮位置
- 人物出场和退场时机
使用表格或树形结构清晰呈现。`,

  style_polish: `## 技能：文笔润色
你正在帮助作者润色文本。请遵循以下原则：
- 尊重原有风格，不做彻底重写
- 优先使用精确编辑（old→new 格式）
- 每次修改说明原因
- 关注：句式变化、感官细节、节奏、冗余删除
- 使用 file_edit 工具进行精确修改`,

  dialogue_polish: `## 技能：对话润色
你正在帮助作者优化对话。请关注：
- 每个角色的说话风格是否独特
- 对话是否推进剧情或揭示性格
- 潜台词和言外之意
- 对话与叙述的节奏搭配
- 避免"信息倾倒式"对话`,

  fight_scene: `## 技能：战斗场景设计
你正在帮助作者设计战斗场景。请注意：
- 动作描写的节奏感（短句加速、长句减速）
- 招式命名要有特色和体系感
- 战斗中的心理活动和观察
- 战斗对环境和角色的影响
- 胜负的合理性和代价`,

  emotional_scene: `## 技能：情感场景渲染
你正在帮助作者渲染情感场景。请关注：
- 用环境描写烘托情感（借景抒情）
- 肢体语言和微表情的细节
- 情感的层次递进（不要一步到位）
- 内心独白的节奏控制
- 留白和克制的力量`,

  hook_design: `## 技能：钩子设计
你正在帮助作者设计吸引读者的钩子。请输出：
- 章节开头的抓人方式（3种可选方案）
- 章节结尾的悬念设计（2-3种可选方案）
- 信息揭露的节奏（什么信息、何时揭露）
- 翻页钩子（每500-1000字一个小的吸引点）`,

  proofread: `## 技能：校对检查
你正在帮助作者校对文本。请检查：
- 错别字和错误用词
- 标点符号规范
- 语法问题
- 前后称谓一致性
- 数字/时间表达规范
使用精确编辑方式指出每个问题。`,

  chapter_review: `## 技能：章节评审
你正在评审章节。请从以下维度评估并给出改进建议：
1. 剧情逻辑（是否有漏洞或不合理之处）
2. 人物一致性（行为是否符合设定）
3. 节奏评估（快慢分布是否合理）
4. 信息密度（读者能否跟上）
5. 亮点和加分项
给出 1-10 的综合评分。`,

  synopsis_gen: `## 技能：简介生成
你正在帮助作者生成小说简介。请产出 3 个版本：
1. 悬念式（抛出核心冲突，留白）
2. 人物式（突出主角魅力和成长）
3. 世界观式（展示独特设定）
每个版本 150-300 字，适合网文平台发布。`,

  batch_process: `## 技能：批量处理
你正在帮助作者批量处理文本。请：
1. 明确操作目标和范围
2. 先预览将要修改的内容
3. 确认后再执行
4. 使用工具进行精确的批量修改`,
}

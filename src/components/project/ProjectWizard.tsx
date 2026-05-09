import { useState } from 'react'
import { useProjectStore } from '@/stores/useProjectStore'
import { persistence, generateId } from '@/services/persistence'
import { cn } from '@/lib/utils'
import { X, ArrowRight, ArrowLeft, Sparkles, BookOpen, Check } from 'lucide-react'

const NOVEL_TYPES = ['玄幻', '都市', '科幻', '历史', '悬疑', '言情', '仙侠', '游戏', '轻小说', '其他']
const AUDIENCES = ['男频', '女频', '全年龄']
const SCOPE_OPTIONS = [
  { value: 'short', label: '短篇', desc: '< 10万字' },
  { value: 'medium', label: '中篇', desc: '10-50万字' },
  { value: 'long', label: '长篇', desc: '50-200万字' },
  { value: 'epic', label: '超长篇', desc: '200万字+' },
]
const OUTLINE_TYPES = [
  { value: 'three-act', label: '三幕结构', desc: '经典叙事结构' },
  { value: 'hero-journey', label: '英雄之旅', desc: '适合成长型主角' },
  { value: 'kishotenketsu', label: '起承转合', desc: '适合短篇' },
  { value: 'volume', label: '分卷式', desc: '适合长篇连载' },
  { value: 'import', label: '导入大纲', desc: '使用已有文件' },
  { value: 'skip', label: '先跳过', desc: '边写边规划' },
]

interface WizardProps {
  onClose: () => void
}

export function ProjectWizard({ onClose }: WizardProps) {
  const [step, setStep] = useState(1)
  const { setProject } = useProjectStore()

  // Step 1
  const [title, setTitle] = useState('')
  const [type, setType] = useState('')
  const [audience, setAudience] = useState('')
  const [scope, setScope] = useState('')
  const [synopsis, setSynopsis] = useState('')

  // Step 2
  const [worldbuildingMode, setWorldbuildingMode] = useState<'ai' | 'manual' | 'skip'>('ai')

  // Step 3
  const [protagonistName, setProtagonistName] = useState('')
  const [protagonistDesc, setProtagonistDesc] = useState('')
  const [characterMode, setCharacterMode] = useState<'ai' | 'manual' | 'skip'>('ai')

  // Step 4
  const [outlineType, setOutlineType] = useState('')

  const totalSteps = 5

  const handleCreate = async () => {
    const projectId = generateId()
    const project = {
      id: projectId,
      name: title || '未命名项目',
      type: type as any || '其他',
      synopsis,
      targetAudience: audience as any || '全年龄',
      targetWords: scope === 'short' ? 100000 : scope === 'medium' ? 500000 : scope === 'long' ? 2000000 : 5000000,
    }

    setProject({
      ...project,
      currentWords: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    // 持久化
    await persistence.createProject(project)

    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative glass-panel rounded-2xl w-[520px] max-h-[80vh] overflow-hidden animate-fade-in">
        {/* 标题 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-orange-400" />
            <h2 className="text-base font-semibold text-text-primary">创建新项目</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5"
          >
            <X size={16} />
          </button>
        </div>

        {/* 步骤指示器 */}
        <div className="px-5 py-3 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            {Array.from({ length: totalSteps }, (_, i) => (
              <div key={i} className="flex items-center gap-2 flex-1">
                <div
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-medium transition-colors',
                    i + 1 <= step
                      ? 'bg-orange-500 text-white'
                      : 'bg-white/5 text-text-disabled'
                  )}
                >
                  {i + 1 < step ? <Check size={12} /> : i + 1}
                </div>
                {i < totalSteps - 1 && (
                  <div
                    className={cn(
                      'flex-1 h-0.5 rounded',
                      i + 1 < step ? 'bg-orange-500' : 'bg-white/5'
                    )}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex mt-2">
            {['基础信息', '世界观', '主角设定', '大纲', '完成'].map((label, i) => (
              <div key={i} className="flex-1 text-center">
                <span
                  className={cn(
                    'text-[10px]',
                    i + 1 === step ? 'text-orange-400' : 'text-text-disabled'
                  )}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 步骤内容 */}
        <div className="p-5 max-h-[45vh] overflow-y-auto">
          {step === 1 && (
            <div className="space-y-4">
              <StepTitle icon="📖" title="基础设定" description="为你的小说起个名字，选择类型和目标读者" />
              <FormField label="小说标题" required>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="输入小说名称..."
                  className="form-input"
                  autoFocus
                />
              </FormField>
              <FormField label="小说类型">
                <div className="flex flex-wrap gap-2">
                  {NOVEL_TYPES.map((t) => (
                    <button
                      key={t}
                      onClick={() => setType(t)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs border transition-colors',
                        type === t
                          ? 'bg-orange-500/15 text-orange-400 border-orange-500/30'
                          : 'bg-white/5 text-text-tertiary border-border-subtle hover:text-text-secondary hover:bg-white/8'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField label="目标读者">
                <div className="flex gap-2">
                  {AUDIENCES.map((a) => (
                    <button
                      key={a}
                      onClick={() => setAudience(a)}
                      className={cn(
                        'px-4 py-1.5 rounded-lg text-xs border transition-colors',
                        audience === a
                          ? 'bg-orange-500/15 text-orange-400 border-orange-500/30'
                          : 'bg-white/5 text-text-tertiary border-border-subtle hover:text-text-secondary hover:bg-white/8'
                      )}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField label="预计篇幅">
                <div className="grid grid-cols-2 gap-2">
                  {SCOPE_OPTIONS.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => setScope(s.value)}
                      className={cn(
                        'px-3 py-2 rounded-lg text-left border transition-colors',
                        scope === s.value
                          ? 'bg-orange-500/15 border-orange-500/30'
                          : 'bg-white/5 border-border-subtle hover:bg-white/8'
                      )}
                    >
                      <div className={cn('text-xs font-medium', scope === s.value ? 'text-orange-400' : 'text-text-secondary')}>
                        {s.label}
                      </div>
                      <div className="text-[10px] text-text-disabled mt-0.5">{s.desc}</div>
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField label="一句话简介">
                <textarea
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  placeholder="用一句话描述你的故事..."
                  rows={2}
                  className="form-input resize-none"
                />
              </FormField>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <StepTitle icon="🌍" title="世界观引导" description="构建故事发生的世界（可以后续补充）" />
              <div className="space-y-3">
                <WizardOption
                  icon="🤖"
                  title="AI 引导构建"
                  desc="回答几个问题，AI 帮你生成详细的世界观设定"
                  selected={worldbuildingMode === 'ai'}
                  onClick={() => setWorldbuildingMode('ai')}
                />
                <WizardOption
                  icon="✍️"
                  title="手动填写"
                  desc="自己填写世界观的基本信息"
                  selected={worldbuildingMode === 'manual'}
                  onClick={() => setWorldbuildingMode('manual')}
                />
                <WizardOption
                  icon="⏭️"
                  title="先跳过"
                  desc="边写边构建，后续随时补充"
                  selected={worldbuildingMode === 'skip'}
                  onClick={() => setWorldbuildingMode('skip')}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <StepTitle icon="👤" title="主角设定" description="先确定主角的基本信息（可选）" />
              <FormField label="主角姓名">
                <input
                  type="text"
                  value={protagonistName}
                  onChange={(e) => setProtagonistName(e.target.value)}
                  placeholder="输入主角姓名..."
                  className="form-input"
                  autoFocus
                />
              </FormField>
              <FormField label="一句话描述">
                <textarea
                  value={protagonistDesc}
                  onChange={(e) => setProtagonistDesc(e.target.value)}
                  placeholder="简单描述主角..."
                  rows={2}
                  className="form-input resize-none"
                />
              </FormField>
              <div className="space-y-3">
                <WizardOption
                  icon="🤖"
                  title="AI 生成详细设定"
                  desc="基于基本信息，AI 生成完整的角色档案"
                  selected={characterMode === 'ai'}
                  onClick={() => setCharacterMode('ai')}
                />
                <WizardOption
                  icon="✍️"
                  title="手动填写"
                  desc="自己填写角色的详细信息"
                  selected={characterMode === 'manual'}
                  onClick={() => setCharacterMode('manual')}
                />
                <WizardOption
                  icon="⏭️"
                  title="先跳过"
                  desc="边写边完善角色"
                  selected={characterMode === 'skip'}
                  onClick={() => setCharacterMode('skip')}
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <StepTitle icon="📜" title="大纲引导" description="选择大纲生成方式" />
              <div className="space-y-2">
                {OUTLINE_TYPES.map((ot) => (
                  <WizardOption
                    key={ot.value}
                    title={ot.label}
                    desc={ot.desc}
                    selected={outlineType === ot.value}
                    onClick={() => setOutlineType(ot.value)}
                  />
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-center py-8">
              <div className="text-4xl mb-4">🎉</div>
              <h3 className="text-lg font-semibold text-text-primary">项目就绪！</h3>
              <p className="text-sm text-text-secondary">
                小说《{title || '未命名'}》已创建
              </p>
              <div className="glass-panel rounded-lg p-4 text-left space-y-2">
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <BookOpen size={13} className="text-orange-400" />
                  <span>项目文件结构已创建</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <Check size={13} className="text-success" />
                  <span>初始会话已创建</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <Check size={13} className="text-success" />
                  <span>项目记忆数据库已初始化</span>
                </div>
                <div className="mt-3 pt-3 border-t border-border-subtle">
                  <p className="text-[10px] text-text-disabled font-mono">
                    📁 chapters/{'\n'}
                    ├── vol-01/{'\n'}
                    └── ...{'\n'}
                    📁 assets/{'\n'}
                    ├── characters/{'\n'}
                    ├── worldbuilding/{'\n'}
                    └── outlines/
                  </p>
                </div>
              </div>
              <p className="text-xs text-text-tertiary mt-3">
                让我们开始创作吧！在聊天框中输入 /help 查看可用命令
              </p>
            </div>
          )}
        </div>

        {/* 底部导航 */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border-subtle">
          <button
            onClick={() => setStep(Math.max(1, step - 1))}
            disabled={step === 1}
            className={cn(
              'h-9 px-4 rounded-lg text-xs flex items-center gap-1.5 transition-colors',
              'bg-white/5 text-text-secondary border border-border-subtle',
              'hover:text-text-primary hover:bg-white/8',
              'disabled:opacity-30 disabled:cursor-not-allowed'
            )}
          >
            <ArrowLeft size={13} />
            上一步
          </button>

          <span className="text-xs text-text-disabled">
            {step} / {totalSteps}
          </span>

          {step < totalSteps ? (
            <button
              onClick={() => setStep(step + 1)}
              className="h-9 px-4 rounded-lg text-xs flex items-center gap-1.5 bg-orange-500 text-white hover:bg-orange-600 transition-colors"
            >
              下一步
              <ArrowRight size={13} />
            </button>
          ) : (
            <button
              onClick={handleCreate}
              className="h-9 px-4 rounded-lg text-xs flex items-center gap-1.5 bg-orange-500 text-white hover:bg-orange-600 transition-colors"
            >
              <Sparkles size={13} />
              开始创作
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function StepTitle({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xl">{icon}</span>
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      </div>
      <p className="text-xs text-text-tertiary">{description}</p>
    </div>
  )
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-text-tertiary mb-1.5">
        {label}
        {required && <span className="text-error ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

function WizardOption({
  icon,
  title,
  desc,
  selected,
  onClick,
}: {
  icon?: string
  title: string
  desc: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left border transition-colors',
        selected
          ? 'bg-orange-500/10 border-orange-500/30'
          : 'bg-white/5 border-border-subtle hover:bg-white/8'
      )}
    >
      {icon && <span className="text-lg mt-0.5">{icon}</span>}
      <div>
        <div className={cn('text-xs font-medium', selected ? 'text-orange-400' : 'text-text-secondary')}>
          {title}
        </div>
        <div className="text-[10px] text-text-disabled mt-0.5">{desc}</div>
      </div>
      <div className="ml-auto mt-1">
        <div
          className={cn(
            'w-4 h-4 rounded-full border-2 flex items-center justify-center',
            selected ? 'border-orange-500' : 'border-text-disabled'
          )}
        >
          {selected && <div className="w-2 h-2 rounded-full bg-orange-500" />}
        </div>
      </div>
    </button>
  )
}

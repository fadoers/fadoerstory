import { useState } from 'react'
import { useSettingsStore, type APISettings } from '@/stores/useSettingsStore'
import { useThemeStore, type Theme } from '@/stores/useThemeStore'
import { X, Check, Eye, EyeOff, Loader2, Sun, Moon, Leaf } from 'lucide-react'
import { cn } from '@/lib/utils'

const PROVIDERS: { id: string; name: string; models: string[]; defaultBaseUrl: string }[] = [
  { id: 'deepseek', name: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'], defaultBaseUrl: 'https://api.deepseek.com/v1' },
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.5'], defaultBaseUrl: 'https://api.openai.com/v1' },
  { id: 'custom', name: '自定义 (OpenAI 兼容)', models: [], defaultBaseUrl: '' },
]

export function SettingsModal() {
  const { isOpen, setOpen, api, updateAPI, saveAndConnect } = useSettingsStore()
  const { theme, setTheme } = useThemeStore()
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null)

  if (!isOpen) return null

  const selectedProvider = PROVIDERS.find((p) => p.id === api.provider)

  const handleProviderChange = (providerId: string) => {
    const provider = PROVIDERS.find((p) => p.id === providerId)
    if (!provider) return
    updateAPI({
      provider: providerId,
      baseUrl: provider.defaultBaseUrl,
      model: provider.models[0] || '',
    })
  }

  const handleTestConnection = async () => {
    setTesting(true)
    setTestResult(null)
    const result = await saveAndConnect()
    setTestResult(result ? 'success' : 'error')
    setTesting(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 遮罩 */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />

      {/* 模态框 */}
      <div className="relative glass-panel rounded-2xl w-[480px] max-h-[80vh] overflow-hidden animate-fade-in">
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h2 className="text-base font-semibold text-text-primary">设置</h2>
          <button
            onClick={() => setOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-secondary hover:bg-white/5 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* 内容 */}
        <div className="p-5 space-y-5 max-h-[55vh] overflow-y-auto">
          {/* API Provider */}
          <SettingsSection title="LLM 配置" description="配置 AI 模型连接">
            <div className="space-y-3">
              {/* Provider */}
              <FormField label="Provider">
                <select
                  value={api.provider}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className={cn(
                    'w-full h-9 px-3 rounded-lg text-sm',
                    'bg-bg-tertiary border border-border-default',
                    'text-text-primary focus:outline-none focus:border-orange-500/50',
                    'appearance-none cursor-pointer'
                  )}
                >
                  {PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </FormField>

              {/* API Key */}
              <FormField label="API Key">
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={api.apiKey}
                    onChange={(e) => updateAPI({ apiKey: e.target.value })}
                    placeholder="sk-..."
                    className={cn(
                      'w-full h-9 pl-3 pr-9 rounded-lg text-sm',
                      'bg-bg-tertiary border border-border-default',
                      'text-text-primary placeholder:text-text-disabled',
                      'focus:outline-none focus:border-orange-500/50'
                    )}
                  />
                  <button
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
                  >
                    {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </FormField>

              {/* Base URL */}
              <FormField label="API Base URL">
                <input
                  type="text"
                  value={api.baseUrl}
                  onChange={(e) => updateAPI({ baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className={cn(
                    'w-full h-9 px-3 rounded-lg text-sm',
                    'bg-bg-tertiary border border-border-default',
                    'text-text-primary placeholder:text-text-disabled',
                    'focus:outline-none focus:border-orange-500/50'
                  )}
                />
              </FormField>

              {/* Model */}
              <FormField label="模型">
                {selectedProvider && selectedProvider.models.length > 0 ? (
                  <select
                    value={api.model}
                    onChange={(e) => updateAPI({ model: e.target.value })}
                    className={cn(
                      'w-full h-9 px-3 rounded-lg text-sm',
                      'bg-bg-tertiary border border-border-default',
                      'text-text-primary focus:outline-none focus:border-orange-500/50',
                      'appearance-none cursor-pointer'
                    )}
                  >
                    {selectedProvider.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={api.model}
                    onChange={(e) => updateAPI({ model: e.target.value })}
                    placeholder="输入模型名称..."
                    className={cn(
                      'w-full h-9 px-3 rounded-lg text-sm',
                      'bg-bg-tertiary border border-border-default',
                      'text-text-primary placeholder:text-text-disabled',
                      'focus:outline-none focus:border-orange-500/50'
                    )}
                  />
                )}
              </FormField>

              {/* Temperature & Max Tokens */}
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Temperature">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={api.temperature}
                      onChange={(e) => updateAPI({ temperature: parseFloat(e.target.value) })}
                      className="flex-1 h-1.5 rounded-full appearance-none bg-bg-tertiary cursor-pointer accent-orange-500"
                    />
                    <span className="text-xs text-text-secondary w-8 text-right">
                      {api.temperature}
                    </span>
                  </div>
                </FormField>
                <FormField label="Max Tokens">
                  <input
                    type="number"
                    value={api.maxTokens}
                    onChange={(e) => updateAPI({ maxTokens: parseInt(e.target.value) || 4096 })}
                    className={cn(
                      'w-full h-9 px-3 rounded-lg text-sm',
                      'bg-bg-tertiary border border-border-default',
                      'text-text-primary focus:outline-none focus:border-orange-500/50'
                    )}
                  />
                </FormField>
              </div>
            </div>
          </SettingsSection>

          {/* 外观设置 */}
          <SettingsSection title="外观" description="界面主题与字体">
            <div className="space-y-3">
              <FormField label="主题">
                <div className="flex gap-2">
                  {[
                    { id: 'dark' as Theme, label: '深色', icon: <Moon size={13} />, desc: '毛玻璃暗黑' },
                    { id: 'black' as Theme, label: '极黑', icon: <Moon size={13} />, desc: '纯黑省电' },
                    { id: 'eyecare' as Theme, label: '护眼', icon: <Leaf size={13} />, desc: '深墨绿底' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTheme(t.id)}
                      className={cn(
                        'flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs border transition-colors',
                        theme === t.id
                          ? 'bg-orange-500/15 text-orange-400 border-orange-500/30'
                          : 'bg-bg-tertiary text-text-tertiary border-border-default hover:text-text-secondary'
                      )}
                    >
                      {t.icon}
                      <span className="font-medium">{t.label}</span>
                      <span className="text-[9px] text-text-disabled">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </FormField>
            </div>
          </SettingsSection>
        </div>

        {/* 底部 */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border-subtle">
          <div>
            {testResult === 'success' && (
              <span className="flex items-center gap-1 text-xs text-success">
                <Check size={13} /> 连接成功
              </span>
            )}
            {testResult === 'error' && (
              <span className="text-xs text-error">连接失败，请检查配置</span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleTestConnection}
              disabled={!api.apiKey.trim() || testing}
              className={cn(
                'h-9 px-4 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5',
                'bg-bg-tertiary text-text-secondary border border-border-default',
                'hover:text-text-primary hover:bg-white/5',
                'disabled:opacity-40 disabled:cursor-not-allowed'
              )}
            >
              {testing ? <Loader2 size={13} className="animate-spin" /> : null}
              测试连接
            </button>
            <button
              onClick={async () => {
                const ok = await saveAndConnect()
                if (ok) setOpen(false)
              }}
              disabled={!api.apiKey.trim()}
              className={cn(
                'h-9 px-4 rounded-lg text-xs font-medium transition-colors',
                'bg-orange-500 text-white hover:bg-orange-600',
                'disabled:opacity-40 disabled:cursor-not-allowed'
              )}
            >
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-3">
        <h3 className="text-sm font-medium text-text-primary">{title}</h3>
        <p className="text-xs text-text-disabled mt-0.5">{description}</p>
      </div>
      {children}
    </div>
  )
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-text-tertiary mb-1.5">{label}</label>
      {children}
    </div>
  )
}

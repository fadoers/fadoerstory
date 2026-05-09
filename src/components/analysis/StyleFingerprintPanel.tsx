import { useState } from 'react'
import { analyzeStyleFingerprint, type StyleFingerprint } from '@/services/chapter-tools'
import { cn } from '@/lib/utils'
import { BarChart3, Activity, MessageSquare, BookOpen, Zap } from 'lucide-react'

const demoText = `李明从来没有想过，加班到凌晨三点会是他人生最大的转折点。

当他按下保存代码时，显示器突然爆发出刺眼的白光。他还来不及喊出声，整个人就像被一只无形的大手拽进了屏幕里。

失重感持续了大概三秒。然后就是脸先着地。

"呸——" 他吐掉嘴里的草屑，翻过身。头顶是一片完全陌生的天空，两颗月亮正诡异地悬挂在暮色中。

空气中弥漫着一种说不清的甜腻味道，像是混合了桂花和某种金属的气息。

"检测到宿主意识激活，修真辅助系统启动中……"一个机械女声在他脑海中响起。

他愣了三秒，然后职业本能让他脱口而出："什么架构的？有文档吗？"

老者笑而不语，只是抬手在虚空中一划——一道半透明的蓝色面板浮现出来。`

export function StyleFingerprintPanel() {
  const [text, setText] = useState(demoText)
  const [result, setResult] = useState<StyleFingerprint | null>(null)

  const handleAnalyze = () => {
    setResult(analyzeStyleFingerprint(text))
  }

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Activity size={13} className="text-text-tertiary" />
          <h4 className="text-[11px] text-text-secondary font-medium">风格分析</h4>
        </div>
        <button onClick={handleAnalyze} className="h-6 px-2.5 rounded-md text-[10px] bg-orange-500 text-white hover:bg-orange-600 transition-colors">
          分析
        </button>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        className="form-input resize-none text-[11px] font-serif"
        placeholder="粘贴文本进行分析..."
      />

      {result && (
        <div className="space-y-2">
          <div className="glass-panel rounded-lg p-2.5 space-y-1.5">
            <MetricRow icon={<BookOpen size={10} />} label="总字数" value={result.totalWords.toLocaleString()} />
            <MetricRow icon={<MessageSquare size={10} />} label="句子数" value={result.totalSentences.toString()} />
            <MetricRow icon={<Activity size={10} />} label="平均句长" value={`${result.avgSentenceLength} 字`} />
            <MetricRow icon={<Zap size={10} />} label="对话占比" value={`${result.dialogueRatio}%`} />
          </div>

          <div className="glass-panel rounded-lg p-2.5 space-y-1.5">
            <h5 className="text-[10px] text-text-disabled">句长分布</h5>
            <div className="flex gap-1 h-3 rounded-full overflow-hidden">
              {result.totalSentences > 0 && (
                <>
                  <div className="bg-green-500/60 h-full" style={{ width: `${(result.sentenceLengthDistribution.short / result.totalSentences) * 100}%` }} title={`短句: ${result.sentenceLengthDistribution.short}`} />
                  <div className="bg-yellow-500/60 h-full" style={{ width: `${(result.sentenceLengthDistribution.medium / result.totalSentences) * 100}%` }} title={`中句: ${result.sentenceLengthDistribution.medium}`} />
                  <div className="bg-red-500/60 h-full" style={{ width: `${(result.sentenceLengthDistribution.long / result.totalSentences) * 100}%` }} title={`长句: ${result.sentenceLengthDistribution.long}`} />
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-[9px] text-text-disabled">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-green-500/60" />短句({result.sentenceLengthDistribution.short})</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-yellow-500/60" />中句({result.sentenceLengthDistribution.medium})</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-red-500/60" />长句({result.sentenceLengthDistribution.long})</span>
            </div>
          </div>

          <div className="text-[10px] text-text-disabled">
            段落: {result.totalParagraphs} · 平均段长: {result.avgParagraphLength}字 · 副词密度: {result.adverbFrequency}/千字
          </div>
        </div>
      )}
    </div>
  )
}

function MetricRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-1.5 text-[10px] text-text-tertiary">
        {icon}{label}
      </span>
      <span className="text-[10px] text-text-secondary font-mono">{value}</span>
    </div>
  )
}

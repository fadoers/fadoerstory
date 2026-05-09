import { useEffect, useRef, useState } from 'react'
import { useMemoryStore } from '@/stores/useMemoryStore'
import { cn } from '@/lib/utils'

interface CharacterNode {
  id: string
  name: string
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  color: string
  description: string
}

interface RelationEdge {
  source: string
  target: string
  type: string
  color: string
}

// 从角色记忆中提取人物和关系
function extractGraphData(memories: ReturnType<typeof useMemoryStore.getState>['memories']): {
  nodes: CharacterNode[]
  edges: RelationEdge[]
} {
  const characters = memories.filter((m) => m.category === 'character')
  const colors = ['#F97316', '#3B82F6', '#22C55E', '#8B5CF6', '#EC4899', '#F59E0B', '#06B6D4']

  const nodes: CharacterNode[] = characters.map((c, i) => ({
    id: c.key,
    name: c.value.structured?.name as string || c.key.replace('character.', ''),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 20 + Math.random() * 20,
    color: colors[i % colors.length],
    description: c.value.content.slice(0, 100),
  }))

  // 从描述中提取关系
  const relationshipKeywords: Record<string, { label: string; color: string }> = {
    '兄弟': { label: '兄弟', color: '#3B82F6' },
    '师徒': { label: '师徒', color: '#22C55E' },
    '恋人': { label: '恋人', color: '#EC4899' },
    '朋友': { label: '朋友', color: '#06B6D4' },
    '对手': { label: '对手', color: '#EF4444' },
    '敌人': { label: '敌人', color: '#EF4444' },
    '父': { label: '父子', color: '#F97316' },
    '母': { label: '母子', color: '#F97316' },
    '盟友': { label: '盟友', color: '#22C55E' },
    '主人': { label: '主从', color: '#F59E0B' },
  }

  const edges: RelationEdge[] = []
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const ci = characters[i]
      const desc = ci.value.content
      const otherName = nodes[j].name
      for (const [keyword, rel] of Object.entries(relationshipKeywords)) {
        if (desc.includes(otherName) && desc.includes(keyword)) {
          edges.push({ source: nodes[i].id, target: nodes[j].id, type: rel.label, color: rel.color })
          break
        }
      }
    }
  }

  // 如果没有检测到关系，创建默认关系
  if (edges.length === 0 && nodes.length >= 2) {
    edges.push({ source: nodes[0].id, target: nodes[1].id, type: '关联', color: '#71717A' })
  }

  return { nodes, edges }
}

export function CharacterGraph() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const memories = useMemoryStore((s) => s.memories)
  const [hovered, setHovered] = useState<CharacterNode | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const animRef = useRef<number>()

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')!
    const { nodes, edges } = extractGraphData(memories)

    if (nodes.length === 0) return

    // 设置 canvas 尺寸
    const resize = () => {
      const rect = container.getBoundingClientRect()
      canvas.width = rect.width * window.devicePixelRatio
      canvas.height = rect.height * window.devicePixelRatio
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
    }
    resize()
    window.addEventListener('resize', resize)

    const w = () => canvas.width / window.devicePixelRatio
    const h = () => canvas.height / window.devicePixelRatio

    // 初始化位置
    for (const node of nodes) {
      node.x = w() * 0.3 + Math.random() * w() * 0.4
      node.y = h() * 0.3 + Math.random() * h() * 0.4
    }

    const centerX = w() / 2
    const centerY = h() / 2

    // 鼠标交互
    let mouseX = 0, mouseY = 0
    const getMousePos = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouseX = e.clientX - rect.left
      mouseY = e.clientY - rect.top
    }

    canvas.addEventListener('mousemove', (e) => {
      getMousePos(e)
      if (dragging) {
        const node = nodes.find((n) => n.id === dragging)
        if (node) { node.x = mouseX; node.y = mouseY }
      }
      // 检测 hover
      let found: CharacterNode | null = null
      for (const node of nodes) {
        const dx = mouseX - node.x
        const dy = mouseY - node.y
        if (Math.sqrt(dx * dx + dy * dy) < node.radius) {
          found = node; break
        }
      }
      setHovered(found)
    })

    canvas.addEventListener('mousedown', (e) => {
      getMousePos(e)
      for (const node of nodes) {
        const dx = mouseX - node.x
        const dy = mouseY - node.y
        if (Math.sqrt(dx * dx + dy * dy) < node.radius) {
          setDragging(node.id); break
        }
      }
    })

    canvas.addEventListener('mouseup', () => setDragging(null))
    canvas.addEventListener('mouseleave', () => { setDragging(null); setHovered(null) })

    // 力导向模拟
    const animate = () => {
      ctx.clearRect(0, 0, w(), h())

      // 力计算
      for (const node of nodes) {
        if (node.id === dragging) continue

        // 中心引力
        node.vx += (centerX - node.x) * 0.001
        node.vy += (centerY - node.y) * 0.001

        // 节点间斥力
        for (const other of nodes) {
          if (other === node) continue
          const dx = node.x - other.x
          const dy = node.y - other.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const force = 500 / (dist * dist)
          node.vx += (dx / dist) * force * 0.1
          node.vy += (dy / dist) * force * 0.1
        }

        // 阻尼
        node.vx *= 0.9
        node.vy *= 0.9

        node.x += node.vx
        node.y += node.vy

        // 边界
        node.x = Math.max(node.radius, Math.min(w() - node.radius, node.x))
        node.y = Math.max(node.radius, Math.min(h() - node.radius, node.y))
      }

      // 边吸引力
      for (const node of nodes) {
        if (node.id === dragging) continue
        const connectedEdges = edges.filter((e) => e.source === node.id || e.target === node.id)
        for (const edge of connectedEdges) {
          const otherId = edge.source === node.id ? edge.target : edge.source
          const other = nodes.find((n) => n.id === otherId)
          if (!other) continue
          const dx = other.x - node.x
          const dy = other.y - node.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const idealDist = 120
          const force = (dist - idealDist) * 0.01
          node.vx += (dx / dist) * force
          node.vy += (dy / dist) * force
        }
      }

      // 绘制边
      for (const edge of edges) {
        const source = nodes.find((n) => n.id === edge.source)
        const target = nodes.find((n) => n.id === edge.target)
        if (!source || !target) continue

        ctx.beginPath()
        ctx.moveTo(source.x, source.y)
        ctx.lineTo(target.x, target.y)
        ctx.strokeStyle = edge.color + '40'
        ctx.lineWidth = 1.5
        ctx.stroke()

        // 边的标签
        if (edge.type !== '关联') {
          const mx = (source.x + target.x) / 2
          const my = (source.y + target.y) / 2
          ctx.fillStyle = edge.color
          ctx.font = '9px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(edge.type, mx, my - 4)
        }
      }

      // 绘制节点
      for (const node of nodes) {
        // 光晕
        const isHovered = hovered?.id === node.id
        if (isHovered) {
          const grad = ctx.createRadialGradient(node.x, node.y, node.radius, node.x, node.y, node.radius + 15)
          grad.addColorStop(0, node.color + '30')
          grad.addColorStop(1, 'transparent')
          ctx.beginPath()
          ctx.arc(node.x, node.y, node.radius + 15, 0, Math.PI * 2)
          ctx.fillStyle = grad
          ctx.fill()
        }

        // 节点圆
        ctx.beginPath()
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2)
        ctx.fillStyle = node.color + '20'
        ctx.fill()
        ctx.strokeStyle = node.color
        ctx.lineWidth = 2
        ctx.stroke()

        // 名字
        ctx.fillStyle = '#FAFAFA'
        ctx.font = `${isHovered ? 'bold ' : ''}11px sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(node.name, node.x, node.y)
      }

      animRef.current = requestAnimationFrame(animate)
    }

    animRef.current = requestAnimationFrame(animate)

    return () => {
      window.removeEventListener('resize', resize)
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [memories])

  const characterCount = memories.filter((m) => m.category === 'character').length

  if (characterCount === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-text-disabled">
        <span className="text-3xl mb-2 opacity-50">🔗</span>
        <p className="text-xs">暂无人物数据</p>
        <p className="text-[10px] mt-1">在对话中讨论角色后会自动出现在这里</p>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="h-full w-full relative">
      <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing" />

      {/* Tooltip */}
      {hovered && (
        <div className="absolute bottom-3 left-3 right-3 glass-panel rounded-lg p-3 pointer-events-none">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hovered.color }} />
            <span className="text-xs font-medium text-text-primary">{hovered.name}</span>
          </div>
          <p className="text-[10px] text-text-tertiary leading-relaxed">{hovered.description}</p>
        </div>
      )}

      <div className="absolute top-2 right-2 text-[10px] text-text-disabled glass-panel rounded-md px-2 py-1">
        {characterCount} 个角色 · 拖拽移动
      </div>
    </div>
  )
}

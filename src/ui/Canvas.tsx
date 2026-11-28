import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { listNodes } from '../core'
import { Edges, type NodeSizeMap } from './Edges'
import { NodeCard } from './NodeCard'
import type { FlowController } from './useFlow'

interface Props {
  flow: FlowController
}

type DragState =
  | {
      kind: 'nodes'
      ids: string[]
      startX: number
      startY: number
      origins: Record<string, { x: number; y: number }>
      lastPositions: Record<string, { x: number; y: number }>
      moved: boolean
    }
  | {
      kind: 'marquee'
      startClientX: number
      startClientY: number
      currentClientX: number
      currentClientY: number
      additive: boolean
    }
  | {
      kind: 'pan'
      startX: number
      startY: number
      originX: number
      originY: number
    }

function rectsIntersect(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function Canvas({ flow }: Props) {
  const { doc, selectedId, selectedIds, connectFrom } = flow
  const surfaceRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const [pan, setPan] = useState({ x: 40, y: 40 })
  const [scale, setScale] = useState(1)
  const [sizes, setSizes] = useState<NodeSizeMap>({})
  const [marqueeScreen, setMarqueeScreen] = useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const selectedIdsRef = useRef(selectedIds)
  selectedIdsRef.current = selectedIds
  const panRef = useRef(pan)
  const scaleRef = useRef(scale)
  const sizesRef = useRef(sizes)
  panRef.current = pan
  scaleRef.current = scale
  sizesRef.current = sizes

  useLayoutEffect(() => {
    const world = worldRef.current
    if (!world) return

    const measure = () => {
      const next: NodeSizeMap = {}
      world.querySelectorAll<HTMLElement>('[data-node-id]').forEach((el) => {
        const id = el.dataset.nodeId
        if (!id) return
        next[id] = { w: el.offsetWidth, h: el.offsetHeight }
      })
      setSizes(next)
    }

    measure()
    const ro = new ResizeObserver(() => measure())
    world.querySelectorAll('[data-node-id]').forEach((el) => ro.observe(el))
    return () => ro.disconnect()
  }, [doc])

  useEffect(() => {
    const el = surfaceRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.0015)
        setScale((s) => Math.min(1.8, Math.max(0.45, s * factor)))
      } else {
        setPan((p) => ({
          x: p.x - e.deltaX,
          y: p.y - e.deltaY,
        }))
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const clientToWorld = (clientX: number, clientY: number) => {
    const surface = surfaceRef.current
    if (!surface) return { x: 0, y: 0 }
    const rect = surface.getBoundingClientRect()
    return {
      x: (clientX - rect.left - panRef.current.x) / scaleRef.current,
      y: (clientY - rect.top - panRef.current.y) / scaleRef.current,
    }
  }

  const onNodePointerDown = (nodeId: string, e: ReactPointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const node = doc.nodes[nodeId]
    if (!node) return

    const additive = e.shiftKey || e.metaKey || e.ctrlKey
    let ids = selectedIdsRef.current

    if (additive) {
      flow.toggleSelect(nodeId)
      ids = ids.includes(nodeId) ? ids.filter((id) => id !== nodeId) : [...ids, nodeId]
    } else if (!ids.includes(nodeId)) {
      flow.selectOnly(nodeId)
      ids = [nodeId]
    }

    if (!ids.length) return

    const origins: Record<string, { x: number; y: number }> = {}
    for (const id of ids) {
      const n = doc.nodes[id]
      if (n) origins[id] = { ...n.position }
    }

    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    dragRef.current = {
      kind: 'nodes',
      ids,
      startX: e.clientX,
      startY: e.clientY,
      origins,
      lastPositions: { ...origins },
      moved: false,
    }
  }

  const onSurfacePointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('.node-card')) return

    flow.cancelConnect()

    // Space / middle-button style pan via Alt; default empty drag = marquee.
    if (e.altKey) {
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        originX: panRef.current.x,
        originY: panRef.current.y,
      }
      return
    }

    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    dragRef.current = {
      kind: 'marquee',
      startClientX: e.clientX,
      startClientY: e.clientY,
      currentClientX: e.clientX,
      currentClientY: e.clientY,
      additive: e.shiftKey || e.metaKey || e.ctrlKey,
    }
    setMarqueeScreen({ left: e.clientX, top: e.clientY, width: 0, height: 0 })
    if (!(e.shiftKey || e.metaKey || e.ctrlKey)) {
      flow.selectOnly(null)
    }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current
    if (!drag) return

    if (drag.kind === 'pan') {
      setPan({
        x: drag.originX + (e.clientX - drag.startX),
        y: drag.originY + (e.clientY - drag.startY),
      })
      return
    }

    if (drag.kind === 'marquee') {
      drag.currentClientX = e.clientX
      drag.currentClientY = e.clientY
      const surface = surfaceRef.current
      if (!surface) return
      const rect = surface.getBoundingClientRect()
      const x1 = Math.min(drag.startClientX, e.clientX) - rect.left
      const y1 = Math.min(drag.startClientY, e.clientY) - rect.top
      const x2 = Math.max(drag.startClientX, e.clientX) - rect.left
      const y2 = Math.max(drag.startClientY, e.clientY) - rect.top
      setMarqueeScreen({
        left: x1,
        top: y1,
        width: x2 - x1,
        height: y2 - y1,
      })
      return
    }

    const dx = (e.clientX - drag.startX) / scaleRef.current
    const dy = (e.clientY - drag.startY) / scaleRef.current
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true

    const positions: Record<string, { x: number; y: number }> = {}
    for (const id of drag.ids) {
      const origin = drag.origins[id]
      if (!origin) continue
      positions[id] = { x: origin.x + dx, y: origin.y + dy }
    }
    drag.lastPositions = positions
    flow.moveMany(positions, false)
  }

  const finishMarquee = (drag: Extract<DragState, { kind: 'marquee' }>) => {
    const w0 = clientToWorld(drag.startClientX, drag.startClientY)
    const w1 = clientToWorld(drag.currentClientX, drag.currentClientY)
    const box = {
      x: Math.min(w0.x, w1.x),
      y: Math.min(w0.y, w1.y),
      w: Math.abs(w1.x - w0.x),
      h: Math.abs(w1.y - w0.y),
    }

    // Tiny click on empty canvas: clear (already cleared unless additive)
    if (box.w < 4 && box.h < 4) {
      setMarqueeScreen(null)
      return
    }

    const hit: string[] = []
    for (const node of listNodes(doc)) {
      const size = sizesRef.current[node.id] ?? { w: 220, h: 88 }
      if (
        rectsIntersect(box, {
          x: node.position.x,
          y: node.position.y,
          w: size.w,
          h: size.h,
        })
      ) {
        hit.push(node.id)
      }
    }

    if (drag.additive) {
      const merged = new Set([...selectedIdsRef.current, ...hit])
      flow.setSelection([...merged])
    } else {
      flow.setSelection(hit)
    }
    setMarqueeScreen(null)
  }

  const onPointerUp = () => {
    const drag = dragRef.current
    dragRef.current = null

    if (!drag) return

    if (drag.kind === 'marquee') {
      finishMarquee(drag)
      return
    }

    if (drag.kind === 'nodes' && drag.moved) {
      flow.moveMany(drag.lastPositions, true)
    }

    setMarqueeScreen(null)
  }

  return (
    <div
      className="canvas-shell"
      ref={surfaceRef}
      onPointerDown={onSurfacePointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className="canvas-world"
        ref={worldRef}
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}
      >
        <Edges doc={doc} sizes={sizes} />
        {listNodes(doc).map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            selected={selectedIds.includes(node.id)}
            primary={selectedId === node.id && selectedIds.length > 1}
            connectSource={connectFrom === node.id}
            connectTargetHint={Boolean(connectFrom && connectFrom !== node.id)}
            onPointerDown={(e) => onNodePointerDown(node.id, e)}
            onCompleteConnect={() => flow.completeConnect(node.id)}
          />
        ))}
      </div>
      {marqueeScreen ? (
        <div
          className="marquee-rect"
          style={{
            left: marqueeScreen.left,
            top: marqueeScreen.top,
            width: marqueeScreen.width,
            height: marqueeScreen.height,
          }}
        />
      ) : null}
      <div className="canvas-hint">
        空白拖拽框选 · Shift/⌘ 点选叠加 · 拖动任一已选节点可成组移动 · Alt+拖空白平移 ·
        ⌘/Ctrl+滚轮缩放
        {selectedIds.length > 1 ? ` · 已选 ${selectedIds.length} 个` : ''}
        {connectFrom ? ' · 点击目标节点完成连线' : ''}
      </div>
    </div>
  )
}

import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import { listNodes } from '../core'
import { Edges } from './Edges'
import { NodeCard } from './NodeCard'
import type { FlowController } from './useFlow'

interface Props {
  flow: FlowController
}

export function Canvas({ flow }: Props) {
  const { doc, selectedId, connectFrom } = flow
  const surfaceRef = useRef<HTMLDivElement>(null)
  const [pan, setPan] = useState({ x: 40, y: 40 })
  const [scale, setScale] = useState(1)
  const dragRef = useRef<{
    kind: 'node' | 'pan'
    id?: string
    startX: number
    startY: number
    originX: number
    originY: number
    lastX: number
    lastY: number
    moved: boolean
  } | null>(null)

  const onWheel = useCallback((e: ReactWheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      setScale((s) => Math.min(1.8, Math.max(0.45, s - e.deltaY * 0.0015)))
    } else {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }))
    }
  }, [])

  const onNodePointerDown = (nodeId: string, e: ReactPointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const node = doc.nodes[nodeId]
    if (!node) return
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    dragRef.current = {
      kind: 'node',
      id: nodeId,
      startX: e.clientX,
      startY: e.clientY,
      originX: node.position.x,
      originY: node.position.y,
      lastX: node.position.x,
      lastY: node.position.y,
      moved: false,
    }
    flow.setSelectedId(nodeId)
  }

  const onSurfacePointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('.node-card')) return
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      lastX: pan.x,
      lastY: pan.y,
      moved: false,
    }
    flow.setSelectedId(null)
    flow.cancelConnect()
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    const dx = (e.clientX - drag.startX) / scale
    const dy = (e.clientY - drag.startY) / scale
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true

    if (drag.kind === 'pan') {
      setPan({ x: drag.originX + (e.clientX - drag.startX), y: drag.originY + (e.clientY - drag.startY) })
    } else if (drag.id) {
      drag.lastX = drag.originX + dx
      drag.lastY = drag.originY + dy
      flow.move(drag.id, { x: drag.lastX, y: drag.lastY }, false)
    }
  }

  const onPointerUp = () => {
    const drag = dragRef.current
    if (drag?.kind === 'node' && drag.id && drag.moved) {
      flow.move(drag.id, { x: drag.lastX, y: drag.lastY }, true)
    }
    dragRef.current = null
  }

  return (
    <div
      className="canvas-shell"
      ref={surfaceRef}
      onWheel={onWheel}
      onPointerDown={onSurfacePointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <div
        className="canvas-world"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}
      >
        <Edges doc={doc} />
        {listNodes(doc).map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            selected={selectedId === node.id}
            connectSource={connectFrom === node.id}
            connectTargetHint={Boolean(connectFrom && connectFrom !== node.id)}
            onSelect={() => flow.setSelectedId(node.id)}
            onPointerDown={(e) => onNodePointerDown(node.id, e)}
            onCompleteConnect={() => flow.completeConnect(node.id)}
          />
        ))}
      </div>
      <div className="canvas-hint">
        拖拽节点移动 · 空白处拖拽平移 · ⌘/Ctrl+滚轮缩放
        {connectFrom ? ' · 点击目标节点完成连线，或点空白取消' : ''}
      </div>
    </div>
  )
}

import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { NODE_TYPE_META, type FlowNode } from '../core'

const BASE_WIDTH = 220
const MAX_WIDTH = 340
/** Only widen after content grows past this many characters. */
const WIDTH_EXPAND_AFTER = 72
const WIDTH_PER_EXTRA_CHARS = 18

interface Props {
  node: FlowNode
  selected: boolean
  connectSource: boolean
  connectTargetHint: boolean
  onSelect: () => void
  onPointerDown: (e: ReactPointerEvent) => void
  onCompleteConnect: () => void
}

function cardWidthFor(node: FlowNode): number {
  const chars = node.title.length + node.body.length
  if (chars <= WIDTH_EXPAND_AFTER) return BASE_WIDTH
  const extra = Math.ceil((chars - WIDTH_EXPAND_AFTER) / WIDTH_PER_EXTRA_CHARS) * 16
  return Math.min(MAX_WIDTH, BASE_WIDTH + extra)
}

export function NodeCard({
  node,
  selected,
  connectSource,
  connectTargetHint,
  onSelect,
  onPointerDown,
  onCompleteConnect,
}: Props) {
  const meta = NODE_TYPE_META[node.type]
  const style: CSSProperties = {
    transform: `translate(${node.position.x}px, ${node.position.y}px)`,
    width: cardWidthFor(node),
  }

  return (
    <article
      className={[
        'node-card',
        `node-${node.type}`,
        selected ? 'is-selected' : '',
        connectSource ? 'is-connect-source' : '',
        connectTargetHint ? 'is-connect-target' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      onPointerDown={onPointerDown}
      onClick={(e) => {
        e.stopPropagation()
        if (connectTargetHint) onCompleteConnect()
        else onSelect()
      }}
      data-node-id={node.id}
    >
      <header className="node-card-head">
        <span className="node-type">{meta.label}</span>
        {node.type === 'decision' && <span className="node-hint">多分支</span>}
      </header>
      <h3 className="node-title">{node.title || '（无标题）'}</h3>
      {node.body ? <p className="node-body">{node.body}</p> : null}
    </article>
  )
}

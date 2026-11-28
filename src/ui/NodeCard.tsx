import type { PointerEvent as ReactPointerEvent } from 'react'
import { NODE_TYPE_META, type FlowNode } from '../core'

interface Props {
  node: FlowNode
  selected: boolean
  connectSource: boolean
  connectTargetHint: boolean
  onSelect: () => void
  onPointerDown: (e: ReactPointerEvent) => void
  onCompleteConnect: () => void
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
      style={{ transform: `translate(${node.position.x}px, ${node.position.y}px)` }}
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

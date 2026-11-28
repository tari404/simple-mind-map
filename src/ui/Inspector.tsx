import {
  NODE_TYPE_META,
  outgoingEdges,
  type NodeType,
} from '../core'
import type { FlowController } from './useFlow'

interface Props {
  flow: FlowController
}

const CHILD_TYPES: NodeType[] = ['decision', 'info', 'output']

export function Inspector({ flow }: Props) {
  const { doc, selectedId, selectedIds, connectFrom } = flow
  const node = selectedId ? doc.nodes[selectedId] : null
  const edges = node ? outgoingEdges(doc, node.id) : []
  const multiCount = selectedIds.length

  if (!node) {
    return (
      <aside className="inspector">
        <h2>属性</h2>
        <p className="muted">
          选中节点以编辑。可在画布空白处拖拽框选，或按住 Shift/⌘ 点选多个。
        </p>
      </aside>
    )
  }

  const meta = NODE_TYPE_META[node.type]
  const canAddChild = meta.maxOutgoing === null || edges.length < meta.maxOutgoing
  const isEntry = node.id === doc.entryId

  return (
    <aside className="inspector">
      <h2>属性</h2>
      {multiCount > 1 ? (
        <p className="multi-select-banner">
          已选 {multiCount} 个节点 · 下方编辑的是主选中项 · 拖动可成组移动
        </p>
      ) : null}

      <label className="field">
        <span>类型</span>
        <select
          value={node.type}
          disabled={isEntry}
          onChange={(e) =>
            flow.patchNode(node.id, { type: e.target.value as NodeType })
          }
        >
          {(Object.keys(NODE_TYPE_META) as NodeType[]).map((t) => (
            <option key={t} value={t}>
              {NODE_TYPE_META[t].label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>标题</span>
        <input
          value={node.title}
          onChange={(e) => flow.patchNode(node.id, { title: e.target.value })}
        />
      </label>

      <label className="field">
        <span>内容</span>
        <textarea
          rows={5}
          value={node.body}
          onChange={(e) => flow.patchNode(node.id, { body: e.target.value })}
        />
      </label>

      <p className="meta-line">{meta.description}</p>

      <section className="inspector-section">
        <h3>出边 / 分支</h3>
        {edges.length === 0 ? (
          <p className="muted">暂无出边</p>
        ) : (
          <ul className="edge-list">
            {edges.map((edge) => {
              const target = doc.nodes[edge.target]
              return (
                <li key={edge.id}>
                  <input
                    className="edge-label-input"
                    value={edge.label}
                    placeholder="分支标签"
                    onChange={(e) => flow.setEdgeLabel(edge.id, e.target.value)}
                  />
                  <span className="edge-target">→ {target?.title ?? '?'}</span>
                  <button
                    type="button"
                    className="ghost danger"
                    onClick={() => flow.disconnectEdge(edge.id)}
                    title="断开连线"
                  >
                    断
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="inspector-section">
        <h3>操作</h3>
        <div className="action-grid">
          {canAddChild &&
            CHILD_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => flow.addChild(node.id, t)}
              >
                + {NODE_TYPE_META[t].label}
              </button>
            ))}
          {node.type === 'decision' && (
            <button type="button" onClick={() => flow.addBranch(node.id)}>
              + 分支
            </button>
          )}
          <button
            type="button"
            className={connectFrom === node.id ? 'primary' : ''}
            onClick={() =>
              connectFrom === node.id
                ? flow.cancelConnect()
                : flow.startConnect(node.id)
            }
          >
            {connectFrom === node.id ? '取消连线' : '连到已有节点'}
          </button>
          {(multiCount > 1 || !isEntry) && (
            <button
              type="button"
              className="danger"
              onClick={() => flow.removeSelected(true)}
            >
              {multiCount > 1 ? `删除选中（${multiCount}）` : '删除（含子树）'}
            </button>
          )}
        </div>
      </section>
    </aside>
  )
}

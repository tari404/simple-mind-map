import { validateFlow } from '../core'
import { Canvas } from './Canvas'
import { Inspector } from './Inspector'
import { Toolbar } from './Toolbar'
import { useFlow } from './useFlow'
import './flow-editor.css'

export function FlowEditor() {
  const flow = useFlow()
  const issues = validateFlow(flow.doc)
  const errors = issues.filter((i) => i.level === 'error')
  const warnings = issues.filter((i) => i.level === 'warning')

  return (
    <div className="flow-app">
      <Toolbar flow={flow} />
      <div className="flow-main">
        <Canvas flow={flow} />
        <Inspector flow={flow} />
      </div>
      <footer className="status-bar">
        <span>
          {Object.keys(flow.doc.nodes).length} 节点 · {flow.doc.edges.length} 边
        </span>
        {flow.error ? <span className="status-error">{flow.error}</span> : null}
        {errors.length > 0 ? (
          <span className="status-error">{errors[0].message}</span>
        ) : warnings.length > 0 ? (
          <span className="status-warn">{warnings[0].message}</span>
        ) : (
          <span className="status-ok">结构正常</span>
        )}
      </footer>
    </div>
  )
}

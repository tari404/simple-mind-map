import { useEffect, useRef } from 'react'
import { validateFlow } from '../core'
import { Canvas } from './Canvas'
import { Inspector } from './Inspector'
import { Toolbar } from './Toolbar'
import { useFlow } from './useFlow'
import './flow-editor.css'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

export function FlowEditor() {
  const flow = useFlow()
  const flowRef = useRef(flow)
  flowRef.current = flow
  const issues = validateFlow(flow.doc)
  const errors = issues.filter((i) => i.level === 'error')
  const warnings = issues.filter((i) => i.level === 'warning')

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const f = flowRef.current
      const key = e.key.toLowerCase()

      if (key === 'escape' && !isEditableTarget(e.target)) {
        f.selectOnly(null)
        f.cancelConnect()
        return
      }

      const mod = e.metaKey || e.ctrlKey
      if (!mod) return

      if (key === 's') {
        e.preventDefault()
        void f.save()
        return
      }

      if (isEditableTarget(e.target)) return

      if (key === 'a') {
        e.preventDefault()
        f.setSelection(Object.keys(f.doc.nodes))
        return
      }

      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        if (f.canUndo) f.undo()
        return
      }

      if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault()
        if (f.canRedo) f.redo()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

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
        <span className="status-hint">
          ⌘/Ctrl+S {flow.canOverwriteSave ? '覆盖保存' : '下载保存'} · ⌘/Ctrl+Z 撤销 · ⌘/Ctrl+⇧Z
          重做
        </span>
        {flow.saveFlash ? <span className="status-ok">{flow.saveFlash}</span> : null}
        {flow.error ? <span className="status-error">{flow.error}</span> : null}
        {errors.length > 0 ? (
          <span className="status-error">{errors[0].message}</span>
        ) : warnings.length > 0 ? (
          <span className="status-warn">{warnings[0].message}</span>
        ) : (
          <span className="status-ok">结构正常 · 已暂存到本页会话</span>
        )}
      </footer>
    </div>
  )
}

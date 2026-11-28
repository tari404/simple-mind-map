import { useCallback, useReducer, useRef, useState } from 'react'
import {
  addBranch,
  addChild,
  autoLayout,
  connect,
  createDemoFlow,
  createEmptyFlow,
  disconnect,
  downloadFlow,
  importFlow,
  ImportError,
  moveNode,
  removeNode,
  setFlowName,
  updateEdgeLabel,
  updateNode,
  type FlowDocument,
  type NodePatch,
  type NodeType,
  type Position,
} from '../core'

type HistoryState = {
  past: FlowDocument[]
  present: FlowDocument
  future: FlowDocument[]
  /** Document before a streak of ephemeral (record:false) updates */
  ephemeralBase: FlowDocument | null
}

type Action =
  | { type: 'replace'; doc: FlowDocument; record?: boolean }
  | { type: 'undo' }
  | { type: 'redo' }

const MAX_HISTORY = 50

function historyReducer(state: HistoryState, action: Action): HistoryState {
  switch (action.type) {
    case 'replace': {
      if (action.record === false) {
        return {
          ...state,
          ephemeralBase: state.ephemeralBase ?? state.present,
          present: action.doc,
        }
      }
      const base = state.ephemeralBase ?? state.present
      if (base === action.doc) {
        return { ...state, ephemeralBase: null }
      }
      const past = [...state.past, base].slice(-MAX_HISTORY)
      return { past, present: action.doc, future: [], ephemeralBase: null }
    }
    case 'undo': {
      if (!state.past.length) return state
      const previous = state.past[state.past.length - 1]
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        ephemeralBase: null,
      }
    }
    case 'redo': {
      if (!state.future.length) return state
      const next = state.future[0]
      return {
        past: [...state.past, state.present],
        present: next,
        future: state.future.slice(1),
        ephemeralBase: null,
      }
    }
    default:
      return state
  }
}

export function useFlow(initial: FlowDocument = createDemoFlow()) {
  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    present: initial,
    future: [],
    ephemeralBase: null,
  })
  const [selectedId, setSelectedId] = useState<string | null>(initial.entryId)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const doc = history.present

  const commit = useCallback((next: FlowDocument, record = true) => {
    dispatch({ type: 'replace', doc: next, record })
    setError(null)
  }, [])

  const apply = useCallback(
    (fn: (d: FlowDocument) => FlowDocument, record = true) => {
      try {
        commit(fn(doc), record)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [commit, doc],
  )

  return {
    doc,
    selectedId,
    setSelectedId,
    connectFrom,
    setConnectFrom,
    error,
    setError,
    fileInputRef,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),

    rename: (name: string) => apply((d) => setFlowName(d, name)),

    patchNode: (nodeId: string, patch: NodePatch) =>
      apply((d) => updateNode(d, nodeId, patch)),

    move: (nodeId: string, position: Position, record = false) =>
      apply((d) => moveNode(d, nodeId, position), record),

    addChild: (parentId: string, childType: NodeType, edgeLabel?: string) => {
      const { doc: next, node } = addChild(doc, parentId, childType, { edgeLabel })
      commit(next)
      setSelectedId(node.id)
    },

    addBranch: (decisionId: string) => {
      const { doc: next, node } = addBranch(doc, decisionId)
      commit(next)
      setSelectedId(node.id)
    },

    removeSelected: (cascade = true) => {
      if (!selectedId) return
      apply((d) => removeNode(d, selectedId, { cascade }))
      setSelectedId(doc.entryId)
    },

    setEdgeLabel: (edgeId: string, label: string) =>
      apply((d) => updateEdgeLabel(d, edgeId, label)),

    disconnectEdge: (edgeId: string) => apply((d) => disconnect(d, edgeId)),

    startConnect: (nodeId: string) => setConnectFrom(nodeId),

    completeConnect: (targetId: string) => {
      if (!connectFrom || connectFrom === targetId) {
        setConnectFrom(null)
        return
      }
      apply((d) => connect(d, connectFrom, targetId))
      setConnectFrom(null)
    },

    cancelConnect: () => setConnectFrom(null),

    layout: () => apply((d) => autoLayout(d)),

    newEmpty: () => {
      const next = createEmptyFlow()
      commit(next)
      setSelectedId(next.entryId)
    },

    loadDemo: () => {
      const next = createDemoFlow()
      commit(next)
      setSelectedId(next.entryId)
    },

    exportJson: () => downloadFlow(doc),

    triggerImport: () => fileInputRef.current?.click(),

    handleImportFile: async (file: File) => {
      try {
        const next = importFlow(await file.text())
        commit(next)
        setSelectedId(next.entryId)
      } catch (e) {
        setError(e instanceof ImportError ? e.message : '导入失败')
      }
    },
  }
}

export type FlowController = ReturnType<typeof useFlow>

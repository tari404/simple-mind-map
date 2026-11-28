import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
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
  moveNodes,
  removeNode,
  setFlowName,
  updateEdgeLabel,
  updateNode,
  type FlowDocument,
  type NodePatch,
  type NodeType,
  type Position,
} from '../core'
import {
  clearSaveFileHandle,
  saveFlowToDisk,
  supportsOverwriteSave,
} from './fileSave'
import { loadSessionDraft, saveSessionDraft } from './persist'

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

/** Keep undo stack short to limit memory. */
const MAX_HISTORY = 12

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
        future: [state.present, ...state.future].slice(0, MAX_HISTORY),
        ephemeralBase: null,
      }
    }
    case 'redo': {
      if (!state.future.length) return state
      const next = state.future[0]
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present: next,
        future: state.future.slice(1),
        ephemeralBase: null,
      }
    }
    default:
      return state
  }
}

function getInitialDoc(): { doc: FlowDocument; selectedId: string | null } {
  const draft = loadSessionDraft()
  if (draft) return { doc: draft.doc, selectedId: draft.selectedId }
  const doc = createDemoFlow()
  return { doc, selectedId: doc.entryId }
}

export function useFlow() {
  const boot = useRef(getInitialDoc()).current
  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    present: boot.doc,
    future: [],
    ephemeralBase: null,
  })
  const [selectedIds, setSelectedIds] = useState<string[]>(
    boot.selectedId ? [boot.selectedId] : [],
  )
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveFlash, setSaveFlash] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const doc = history.present
  /** Primary selection for the inspector (last clicked / last in list). */
  const selectedId = selectedIds[selectedIds.length - 1] ?? null

  const selectOnly = useCallback((id: string | null) => {
    setSelectedIds(id ? [id] : [])
  }, [])

  const setSelectedId = selectOnly

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id)
        return next
      }
      return [...prev, id]
    })
  }, [])

  const setSelection = useCallback((ids: string[]) => {
    setSelectedIds(ids)
  }, [])

  useEffect(() => {
    saveSessionDraft(doc, selectedId)
  }, [doc, selectedId])

  useEffect(() => {
    if (!saveFlash) return
    const t = window.setTimeout(() => setSaveFlash(null), 1600)
    return () => window.clearTimeout(t)
  }, [saveFlash])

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

  const save = useCallback(async () => {
    saveSessionDraft(doc, selectedId)
    const result = await saveFlowToDisk(doc)
    if (result.mode === 'cancelled') return
    if (result.mode === 'overwrite') {
      setSaveFlash(`已覆盖保存：${result.name}`)
    } else if (result.mode === 'file') {
      setSaveFlash(`已保存到：${result.name}`)
    } else {
      setSaveFlash(
        supportsOverwriteSave()
          ? '已改为下载保存'
          : '已下载（当前浏览器不支持覆盖写入）',
      )
    }
  }, [doc, selectedId])

  const saveAs = useCallback(async () => {
    saveSessionDraft(doc, selectedId)
    const result = await saveFlowToDisk(doc, { forcePicker: true })
    if (result.mode === 'cancelled') return
    if (result.mode === 'file' || result.mode === 'overwrite') {
      setSaveFlash(`已另存为：${result.name}`)
    } else {
      setSaveFlash('已下载导出')
    }
  }, [doc, selectedId])

  return {
    doc,
    selectedId,
    selectedIds,
    setSelectedId,
    selectOnly,
    toggleSelect,
    setSelection,
    connectFrom,
    setConnectFrom,
    error,
    setError,
    saveFlash,
    fileInputRef,
    canOverwriteSave: supportsOverwriteSave(),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
    save,
    saveAs,

    rename: (name: string) => apply((d) => setFlowName(d, name)),

    patchNode: (nodeId: string, patch: NodePatch) =>
      apply((d) => updateNode(d, nodeId, patch)),

    move: (nodeId: string, position: Position, record = false) =>
      apply((d) => moveNode(d, nodeId, position), record),

    moveMany: (positions: Record<string, Position>, record = false) =>
      apply((d) => moveNodes(d, positions), record),

    addChild: (parentId: string, childType: NodeType, edgeLabel?: string) => {
      const { doc: next, node } = addChild(doc, parentId, childType, { edgeLabel })
      commit(next)
      selectOnly(node.id)
    },

    addBranch: (decisionId: string) => {
      const { doc: next, node } = addBranch(doc, decisionId)
      commit(next)
      selectOnly(node.id)
    },

    removeSelected: (cascade = true) => {
      if (!selectedIds.length) return
      const toRemove = selectedIds.filter((id) => id !== doc.entryId)
      if (!toRemove.length) return
      apply((d) => {
        let next = d
        for (const id of toRemove) {
          if (!next.nodes[id]) continue
          try {
            next = removeNode(next, id, { cascade })
          } catch {
            // skip undeletable
          }
        }
        return next
      })
      selectOnly(doc.entryId)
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
      clearSaveFileHandle()
      const next = createEmptyFlow()
      commit(next)
      selectOnly(next.entryId)
    },

    loadDemo: () => {
      clearSaveFileHandle()
      const next = createDemoFlow()
      commit(next)
      selectOnly(next.entryId)
    },

    exportJson: () => {
      downloadFlow(doc)
      setSaveFlash('已下载导出')
    },

    triggerImport: () => fileInputRef.current?.click(),

    handleImportFile: async (file: File) => {
      try {
        clearSaveFileHandle()
        const next = importFlow(await file.text())
        commit(next)
        selectOnly(next.entryId)
      } catch (e) {
        setError(e instanceof ImportError ? e.message : '导入失败')
      }
    },
  }
}

export type FlowController = ReturnType<typeof useFlow>

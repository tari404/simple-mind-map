import { createNode } from './create'
import { createId } from './id'
import { childrenOf, incomingEdges, outgoingEdges } from './queries'
import type { FlowDocument, FlowEdge, FlowNode, NodePatch, NodeType, Position } from './types'

function cloneDoc(doc: FlowDocument): FlowDocument {
  return {
    ...doc,
    nodes: { ...doc.nodes },
    edges: doc.edges.map((e) => ({ ...e })),
  }
}

export function setFlowName(doc: FlowDocument, name: string): FlowDocument {
  return { ...doc, name }
}

export function updateNode(doc: FlowDocument, nodeId: string, patch: NodePatch): FlowDocument {
  const node = doc.nodes[nodeId]
  if (!node) return doc
  const next = cloneDoc(doc)
  next.nodes[nodeId] = {
    ...node,
    ...patch,
    position: patch.position ? { ...patch.position } : node.position,
  }
  return next
}

export function moveNode(doc: FlowDocument, nodeId: string, position: Position): FlowDocument {
  return updateNode(doc, nodeId, { position })
}

/** Move many nodes in one document revision (for group drag / history). */
export function moveNodes(
  doc: FlowDocument,
  positions: Record<string, Position>,
): FlowDocument {
  const ids = Object.keys(positions)
  if (!ids.length) return doc
  const next = cloneDoc(doc)
  for (const id of ids) {
    const node = next.nodes[id]
    if (!node) continue
    next.nodes[id] = { ...node, position: { ...positions[id] } }
  }
  return next
}

/**
 * Attach a new child under `parentId`.
 * For decision parents, `edgeLabel` becomes the branch label.
 */
export function addChild(
  doc: FlowDocument,
  parentId: string,
  childType: NodeType,
  options: {
    edgeLabel?: string
    title?: string
    body?: string
    position?: Position
  } = {},
): { doc: FlowDocument; node: FlowNode; edge: FlowEdge } {
  const parent = doc.nodes[parentId]
  if (!parent) throw new Error(`Parent not found: ${parentId}`)

  const siblings = outgoingEdges(doc, parentId)
  const offsetY = siblings.length * 120
  const node = createNode(childType, {
    title: options.title,
    body: options.body,
    position: options.position ?? {
      x: parent.position.x + 240,
      y: parent.position.y + offsetY - (siblings.length * 60),
    },
  })

  const edge: FlowEdge = {
    id: createId('e'),
    source: parentId,
    target: node.id,
    label: options.edgeLabel ?? (parent.type === 'decision' ? `分支 ${siblings.length + 1}` : ''),
    order: siblings.length,
  }

  const next = cloneDoc(doc)
  next.nodes[node.id] = node
  next.edges.push(edge)
  return { doc: next, node, edge }
}

/** Add a sibling branch under the same parent as `nodeId` (useful for decisions). */
export function addBranch(
  doc: FlowDocument,
  decisionId: string,
  options: {
    edgeLabel?: string
    childType?: NodeType
    title?: string
  } = {},
): { doc: FlowDocument; node: FlowNode; edge: FlowEdge } {
  return addChild(doc, decisionId, options.childType ?? 'info', {
    edgeLabel: options.edgeLabel,
    title: options.title,
  })
}

export function updateEdgeLabel(doc: FlowDocument, edgeId: string, label: string): FlowDocument {
  const next = cloneDoc(doc)
  next.edges = next.edges.map((e) => (e.id === edgeId ? { ...e, label } : e))
  return next
}

export function reorderOutgoing(
  doc: FlowDocument,
  sourceId: string,
  orderedEdgeIds: string[],
): FlowDocument {
  const next = cloneDoc(doc)
  const orderMap = new Map(orderedEdgeIds.map((id, i) => [id, i]))
  next.edges = next.edges.map((e) => {
    if (e.source !== sourceId) return e
    const order = orderMap.get(e.id)
    return order === undefined ? e : { ...e, order }
  })
  return next
}

/**
 * Remove a node. By default orphans its subtree (nodes stay, edges from this node go).
 * When `cascade` is true, removes the whole reachable subtree exclusive of other parents.
 */
export function removeNode(
  doc: FlowDocument,
  nodeId: string,
  options: { cascade?: boolean } = {},
): FlowDocument {
  if (nodeId === doc.entryId) {
    throw new Error('不能删除入口节点')
  }
  if (!doc.nodes[nodeId]) return doc

  const next = cloneDoc(doc)
  const toRemove = new Set<string>([nodeId])

  if (options.cascade) {
    const queue = [...childrenOf(doc, nodeId).map((n) => n.id)]
    while (queue.length) {
      const id = queue.shift()!
      if (toRemove.has(id) || id === doc.entryId) continue
      // Only cascade if all parents are already marked for removal
      const parents = incomingEdges(doc, id).map((e) => e.source)
      if (parents.every((p) => toRemove.has(p))) {
        toRemove.add(id)
        for (const child of childrenOf(doc, id)) queue.push(child.id)
      }
    }
  }

  for (const id of toRemove) delete next.nodes[id]
  next.edges = next.edges.filter(
    (e) => !toRemove.has(e.source) && !toRemove.has(e.target),
  )
  return next
}

/** Connect an existing target under a source (e.g. merge paths). */
export function connect(
  doc: FlowDocument,
  sourceId: string,
  targetId: string,
  label = '',
): FlowDocument {
  if (!doc.nodes[sourceId] || !doc.nodes[targetId]) return doc
  if (sourceId === targetId) return doc
  const exists = doc.edges.some((e) => e.source === sourceId && e.target === targetId)
  if (exists) return doc

  const next = cloneDoc(doc)
  next.edges.push({
    id: createId('e'),
    source: sourceId,
    target: targetId,
    label,
    order: outgoingEdges(doc, sourceId).length,
  })
  return next
}

export function disconnect(doc: FlowDocument, edgeId: string): FlowDocument {
  const next = cloneDoc(doc)
  const edge = next.edges.find((e) => e.id === edgeId)
  if (!edge) return doc
  next.edges = next.edges.filter((e) => e.id !== edgeId)
  // Re-pack order for remaining siblings
  const siblings = next.edges
    .filter((e) => e.source === edge.source)
    .sort((a, b) => a.order - b.order)
  siblings.forEach((e, i) => {
    e.order = i
  })
  return next
}

export function replaceDocument(_prev: FlowDocument, next: FlowDocument): FlowDocument {
  return next
}

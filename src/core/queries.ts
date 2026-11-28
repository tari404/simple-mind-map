import type { FlowDocument, FlowEdge, FlowNode, ValidationIssue } from './types'
import { NODE_TYPE_META } from './types'

export function getNode(doc: FlowDocument, id: string): FlowNode | undefined {
  return doc.nodes[id]
}

export function listNodes(doc: FlowDocument): FlowNode[] {
  return Object.values(doc.nodes)
}

export function outgoingEdges(doc: FlowDocument, nodeId: string): FlowEdge[] {
  return doc.edges
    .filter((e) => e.source === nodeId)
    .slice()
    .sort((a, b) => a.order - b.order)
}

export function incomingEdges(doc: FlowDocument, nodeId: string): FlowEdge[] {
  return doc.edges.filter((e) => e.target === nodeId)
}

export function childrenOf(doc: FlowDocument, nodeId: string): FlowNode[] {
  return outgoingEdges(doc, nodeId)
    .map((e) => doc.nodes[e.target])
    .filter((n): n is FlowNode => Boolean(n))
}

export function parentsOf(doc: FlowDocument, nodeId: string): FlowNode[] {
  return incomingEdges(doc, nodeId)
    .map((e) => doc.nodes[e.source])
    .filter((n): n is FlowNode => Boolean(n))
}

/** Depth-first reachable set from entry. */
export function reachableFromEntry(doc: FlowDocument): Set<string> {
  const seen = new Set<string>()
  const stack = [doc.entryId]
  while (stack.length) {
    const id = stack.pop()!
    if (seen.has(id)) continue
    seen.add(id)
    for (const edge of outgoingEdges(doc, id)) {
      if (!seen.has(edge.target)) stack.push(edge.target)
    }
  }
  return seen
}

export function validateFlow(doc: FlowDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = []

  if (!doc.nodes[doc.entryId]) {
    issues.push({
      level: 'error',
      code: 'missing_entry',
      message: '缺少入口节点',
      nodeId: doc.entryId,
    })
    return issues
  }

  const entry = doc.nodes[doc.entryId]
  if (entry.type !== 'input') {
    issues.push({
      level: 'warning',
      code: 'entry_not_input',
      message: '入口节点建议为「输入」类型',
      nodeId: entry.id,
    })
  }

  const inputs = listNodes(doc).filter((n) => n.type === 'input')
  if (inputs.length > 1) {
    issues.push({
      level: 'warning',
      code: 'multiple_inputs',
      message: `存在 ${inputs.length} 个输入节点，通常只需一个`,
    })
  }

  for (const node of listNodes(doc)) {
    const outs = outgoingEdges(doc, node.id)
    const meta = NODE_TYPE_META[node.type]

    if (meta.maxOutgoing !== null && outs.length > meta.maxOutgoing) {
      issues.push({
        level: 'warning',
        code: 'too_many_outgoing',
        message: `「${node.title}」(${meta.label}) 出边数量为 ${outs.length}，建议不超过 ${meta.maxOutgoing}`,
        nodeId: node.id,
      })
    }

    if (node.type === 'decision' && outs.length < 2) {
      issues.push({
        level: 'warning',
        code: 'decision_few_branches',
        message: `抉择节点「${node.title}」分支少于 2 个`,
        nodeId: node.id,
      })
    }

    if (node.type === 'output' && outs.length > 0) {
      issues.push({
        level: 'error',
        code: 'output_has_outgoing',
        message: `输出节点「${node.title}」不应有出边`,
        nodeId: node.id,
      })
    }
  }

  for (const edge of doc.edges) {
    if (!doc.nodes[edge.source]) {
      issues.push({
        level: 'error',
        code: 'dangling_source',
        message: '边的起点不存在',
        edgeId: edge.id,
      })
    }
    if (!doc.nodes[edge.target]) {
      issues.push({
        level: 'error',
        code: 'dangling_target',
        message: '边的终点不存在',
        edgeId: edge.id,
      })
    }
  }

  const reachable = reachableFromEntry(doc)
  for (const node of listNodes(doc)) {
    if (!reachable.has(node.id)) {
      issues.push({
        level: 'warning',
        code: 'unreachable',
        message: `节点「${node.title}」从入口不可达`,
        nodeId: node.id,
      })
    }
  }

  return issues
}

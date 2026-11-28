import type { FlowDocument, FlowEdge, FlowNode, NodeType, Position } from './types'

const NODE_TYPES: NodeType[] = ['input', 'decision', 'info', 'output']

function isPosition(v: unknown): v is Position {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as Position).x === 'number' &&
    typeof (v as Position).y === 'number'
  )
}

function isNode(v: unknown): v is FlowNode {
  if (typeof v !== 'object' || v === null) return false
  const n = v as FlowNode
  return (
    typeof n.id === 'string' &&
    NODE_TYPES.includes(n.type) &&
    typeof n.title === 'string' &&
    typeof n.body === 'string' &&
    isPosition(n.position)
  )
}

function isEdge(v: unknown): v is FlowEdge {
  if (typeof v !== 'object' || v === null) return false
  const e = v as FlowEdge
  return (
    typeof e.id === 'string' &&
    typeof e.source === 'string' &&
    typeof e.target === 'string' &&
    typeof e.label === 'string' &&
    typeof e.order === 'number'
  )
}

export function exportFlow(doc: FlowDocument): string {
  return JSON.stringify(doc, null, 2)
}

export function downloadFlow(doc: FlowDocument, filename?: string): void {
  const blob = new Blob([exportFlow(doc)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename ?? `${doc.name || 'flow'}.openpath.json`
  a.click()
  URL.revokeObjectURL(url)
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImportError'
  }
}

export function importFlow(raw: string): FlowDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new ImportError('JSON 解析失败')
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new ImportError('根对象无效')
  }

  const obj = parsed as Record<string, unknown>

  if (obj.version !== 1) {
    throw new ImportError(`不支持的版本: ${String(obj.version)}`)
  }
  if (typeof obj.name !== 'string') {
    throw new ImportError('缺少 name')
  }
  if (typeof obj.entryId !== 'string') {
    throw new ImportError('缺少 entryId')
  }
  if (typeof obj.nodes !== 'object' || obj.nodes === null || Array.isArray(obj.nodes)) {
    throw new ImportError('nodes 必须是对象')
  }
  if (!Array.isArray(obj.edges)) {
    throw new ImportError('edges 必须是数组')
  }

  const nodes: Record<string, FlowNode> = {}
  for (const [key, value] of Object.entries(obj.nodes as Record<string, unknown>)) {
    if (!isNode(value) || value.id !== key) {
      throw new ImportError(`节点无效: ${key}`)
    }
    nodes[key] = value
  }

  if (!nodes[obj.entryId]) {
    throw new ImportError('entryId 不在 nodes 中')
  }

  const edges: FlowEdge[] = []
  for (const edge of obj.edges) {
    if (!isEdge(edge)) throw new ImportError('存在无效边')
    edges.push(edge)
  }

  return {
    version: 1,
    name: obj.name,
    entryId: obj.entryId,
    nodes,
    edges,
  }
}

export async function importFlowFromFile(file: File): Promise<FlowDocument> {
  const text = await file.text()
  return importFlow(text)
}

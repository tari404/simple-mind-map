/** Headless flow document model — no UI concerns. */

export type NodeType = 'input' | 'decision' | 'info' | 'output'

export interface Position {
  x: number
  y: number
}

export interface FlowNode {
  id: string
  type: NodeType
  /** Short label shown on the node */
  title: string
  /** Longer description / content */
  body: string
  position: Position
}

export interface FlowEdge {
  id: string
  source: string
  target: string
  /** Branch label — meaningful for decision nodes */
  label: string
  /** Sibling order under the same source */
  order: number
}

export interface FlowDocument {
  version: 1
  name: string
  /** Entry / start node id (must be an input node) */
  entryId: string
  nodes: Record<string, FlowNode>
  edges: FlowEdge[]
}

export type NodePatch = Partial<Pick<FlowNode, 'title' | 'body' | 'type' | 'position'>>

export interface ValidationIssue {
  level: 'error' | 'warning'
  code: string
  message: string
  nodeId?: string
  edgeId?: string
}

export const NODE_TYPE_META: Record<
  NodeType,
  { label: string; description: string; maxOutgoing: number | null }
> = {
  input: {
    label: '输入',
    description: '流程起点，通常只有一个出边',
    maxOutgoing: 1,
  },
  decision: {
    label: '抉择',
    description: '分支点，可有两个及以上出边',
    maxOutgoing: null,
  },
  info: {
    label: '信息',
    description: '展示说明，通常只有一个出边',
    maxOutgoing: 1,
  },
  output: {
    label: '输出',
    description: '结束点，无出边',
    maxOutgoing: 0,
  },
}

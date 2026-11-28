/**
 * Open Path — headless flow framework.
 * Pure document model + operations. No React / DOM dependencies
 * except optional download helper in serialize (browser-only).
 */

export type {
  FlowDocument,
  FlowEdge,
  FlowNode,
  NodePatch,
  NodeType,
  Position,
  ValidationIssue,
} from './types'
export { NODE_TYPE_META } from './types'

export { createId } from './id'
export { createEmptyFlow, createDemoFlow, createNode } from './create'
export {
  getNode,
  listNodes,
  outgoingEdges,
  incomingEdges,
  childrenOf,
  parentsOf,
  reachableFromEntry,
  validateFlow,
} from './queries'
export {
  setFlowName,
  updateNode,
  moveNode,
  moveNodes,
  addChild,
  addBranch,
  updateEdgeLabel,
  reorderOutgoing,
  removeNode,
  connect,
  disconnect,
  replaceDocument,
} from './operations'
export {
  exportFlow,
  downloadFlow,
  importFlow,
  importFlowFromFile,
  ImportError,
} from './serialize'
export { autoLayout } from './layout'
export type { LayoutOptions } from './layout'

import { outgoingEdges } from './queries'
import type { FlowDocument, Position } from './types'

export interface LayoutOptions {
  rootX?: number
  rootY?: number
  gapX?: number
  gapY?: number
}

/**
 * Simple layered tree layout from the entry node.
 * Shared subtrees (DAG merge) keep the first assigned position.
 */
export function autoLayout(doc: FlowDocument, options: LayoutOptions = {}): FlowDocument {
  const rootX = options.rootX ?? 60
  const rootY = options.rootY ?? 40
  const gapX = options.gapX ?? 260
  const gapY = options.gapY ?? 140

  const positions = new Map<string, Position>()
  let cursorY = rootY

  function layoutSubtree(nodeId: string, depth: number): number {
    if (positions.has(nodeId)) {
      return positions.get(nodeId)!.y
    }

    const children = outgoingEdges(doc, nodeId).map((e) => e.target)
    let y: number

    if (children.length === 0) {
      y = cursorY
      cursorY += gapY
    } else {
      const childYs = children.map((id) => layoutSubtree(id, depth + 1))
      y = (Math.min(...childYs) + Math.max(...childYs)) / 2
    }

    positions.set(nodeId, { x: rootX + depth * gapX, y })
    return y
  }

  layoutSubtree(doc.entryId, 0)

  // Place unreachable nodes in a separate column
  let orphanY = rootY
  for (const node of Object.values(doc.nodes)) {
    if (!positions.has(node.id)) {
      positions.set(node.id, { x: rootX - gapX, y: orphanY })
      orphanY += gapY
    }
  }

  const nodes = { ...doc.nodes }
  for (const [id, pos] of positions) {
    if (!nodes[id]) continue
    nodes[id] = { ...nodes[id], position: pos }
  }

  return { ...doc, nodes }
}

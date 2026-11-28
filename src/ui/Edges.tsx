import { listNodes, outgoingEdges, type FlowDocument } from '../core'

const DEFAULT_W = 220
/** Anchor near the title row (type badge + title), not vertical center. */
const ANCHOR_Y = 40

export type NodeSizeMap = Record<string, { w: number; h: number }>

interface Props {
  doc: FlowDocument
  sizes?: NodeSizeMap
}

function pathBetween(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`
}

function widthOf(sizes: NodeSizeMap | undefined, id: string) {
  return sizes?.[id]?.w ?? DEFAULT_W
}

export function Edges({ doc, sizes }: Props) {
  const nodes = listNodes(doc)

  return (
    <svg className="edge-layer" aria-hidden>
      <defs>
        <marker
          id="arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" className="edge-arrow" />
        </marker>
      </defs>
      {nodes.flatMap((source) =>
        outgoingEdges(doc, source.id).map((edge) => {
          const target = doc.nodes[edge.target]
          if (!target) return null
          const x1 = source.position.x + widthOf(sizes, source.id)
          const y1 = source.position.y + ANCHOR_Y
          const x2 = target.position.x
          const y2 = target.position.y + ANCHOR_Y
          const mx = (x1 + x2) / 2
          const my = (y1 + y2) / 2

          return (
            <g key={edge.id} className="edge-group">
              <path
                d={pathBetween(x1, y1, x2, y2)}
                className="edge-path"
                markerEnd="url(#arrow)"
              />
              {edge.label ? (
                <text x={mx} y={my - 8} className="edge-label" textAnchor="middle">
                  {edge.label}
                </text>
              ) : null}
            </g>
          )
        }),
      )}
    </svg>
  )
}

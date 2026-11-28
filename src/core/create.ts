import { createId } from './id'
import type { FlowDocument, FlowNode, NodeType } from './types'

const DEFAULT_TITLES: Record<NodeType, string> = {
  input: '开始',
  decision: '请选择',
  info: '说明',
  output: '结束',
}

export function createNode(
  type: NodeType,
  overrides: Partial<Pick<FlowNode, 'title' | 'body' | 'position' | 'id'>> = {},
): FlowNode {
  return {
    id: overrides.id ?? createId('n'),
    type,
    title: overrides.title ?? DEFAULT_TITLES[type],
    body: overrides.body ?? '',
    position: overrides.position ?? { x: 0, y: 0 },
  }
}

export function createEmptyFlow(name = '未命名流程'): FlowDocument {
  const entry = createNode('input', {
    title: '输入',
    body: '描述流程的起始条件或用户输入。',
    position: { x: 80, y: 200 },
  })

  return {
    version: 1,
    name,
    entryId: entry.id,
    nodes: { [entry.id]: entry },
    edges: [],
  }
}

/** Sample decision tree for first-run experience. */
export function createDemoFlow(): FlowDocument {
  const start = createNode('input', {
    title: '用户反馈',
    body: '收到一条产品反馈。',
    position: { x: 40, y: 220 },
  })
  const kind = createNode('decision', {
    title: '反馈类型？',
    body: '先判断这条反馈属于哪一类。',
    position: { x: 280, y: 220 },
  })
  const bugInfo = createNode('info', {
    title: '记录复现步骤',
    body: '请补充环境、版本与复现路径。',
    position: { x: 540, y: 80 },
  })
  const featureInfo = createNode('info', {
    title: '评估价值',
    body: '评估影响面与实现成本。',
    position: { x: 540, y: 220 },
  })
  const praiseOut = createNode('output', {
    title: '归档致谢',
    body: '转发给团队并致谢用户。',
    position: { x: 540, y: 360 },
  })
  const bugOut = createNode('output', {
    title: '创建缺陷单',
    body: '进入缺陷跟踪流程。',
    position: { x: 800, y: 80 },
  })
  const featureOut = createNode('output', {
    title: '加入需求池',
    body: '进入产品规划评审。',
    position: { x: 800, y: 220 },
  })

  const e = (source: string, target: string, label: string, order: number) => ({
    id: createId('e'),
    source,
    target,
    label,
    order,
  })

  return {
    version: 1,
    name: '反馈分流示例',
    entryId: start.id,
    nodes: {
      [start.id]: start,
      [kind.id]: kind,
      [bugInfo.id]: bugInfo,
      [featureInfo.id]: featureInfo,
      [praiseOut.id]: praiseOut,
      [bugOut.id]: bugOut,
      [featureOut.id]: featureOut,
    },
    edges: [
      e(start.id, kind.id, '', 0),
      e(kind.id, bugInfo.id, '缺陷', 0),
      e(kind.id, featureInfo.id, '需求', 1),
      e(kind.id, praiseOut.id, '表扬', 2),
      e(bugInfo.id, bugOut.id, '', 0),
      e(featureInfo.id, featureOut.id, '', 0),
    ],
  }
}

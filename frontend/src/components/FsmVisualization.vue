<template>
  <div class="fsm-viz p-3 overflow-auto" :class="compact ? 'max-h-48' : ''">
    <div v-if="!fsm || !fsm.nodes.length" class="text-xs text-gray-400 text-center py-4">
      No FSM generated yet
    </div>

    <svg v-else :width="svgWidth" :height="svgHeight" class="block mx-auto">
      <!-- Edges -->
      <g v-for="edge in edgeLines" :key="`${edge.from}-${edge.to}`">
        <line
          :x1="edge.x1" :y1="edge.y1"
          :x2="edge.x2" :y2="edge.y2"
          stroke="#cbd5e1" stroke-width="1.5"
          marker-end="url(#arrowhead)"
        />
        <text
          :x="(edge.x1 + edge.x2) / 2 + 8"
          :y="(edge.y1 + edge.y2) / 2 - 4"
          class="text-[9px] fill-gray-400"
        >{{ edge.condition }}</text>
      </g>

      <!-- Arrow marker -->
      <defs>
        <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#94a3b8" />
        </marker>
      </defs>

      <!-- Nodes -->
      <g
        v-for="(node, i) in nodePositions"
        :key="node.id"
        :transform="`translate(${node.x}, ${node.y})`"
        class="cursor-pointer"
        @click="$emit('nodeClick', node.id)"
      >
        <rect
          :width="nodeWidth" :height="nodeHeight"
          rx="6" ry="6"
          :fill="nodeFill(node)"
          :stroke="nodeStroke(node)"
          stroke-width="1.5"
          class="transition-colors"
        />
        <text
          :x="nodeWidth / 2" :y="14"
          text-anchor="middle"
          class="text-[10px] font-semibold"
          :fill="nodeTextColor(node)"
        >{{ node.label.length > 18 ? node.label.slice(0, 16) + '...' : node.label }}</text>
        <text
          :x="nodeWidth / 2" :y="26"
          text-anchor="middle"
          class="text-[8px]"
          fill="#6b7280"
        >{{ node.type }}{{ node.optional ? ' (opt)' : '' }}</text>

        <!-- Status indicator -->
        <circle
          v-if="userFsm"
          :cx="nodeWidth - 6" :cy="6"
          r="4"
          :fill="statusDotColor(userFsm.nodeStates[node.id]?.status)"
          stroke="white" stroke-width="1"
        />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CourseFSM, UserFSM } from '../types'

const props = defineProps<{
  fsm: CourseFSM | null
  userFsm?: UserFSM | null
  compact?: boolean
}>()

defineEmits<{
  nodeClick: [nodeId: string]
}>()

const nodeWidth = 140
const nodeHeight = 34
const nodeGapX = 20
const nodeGapY = 50
const cols = 3

const nodePositions = computed(() => {
  if (!props.fsm) return []
  return props.fsm.nodes.map((node, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    return {
      ...node,
      x: col * (nodeWidth + nodeGapX) + 10,
      y: row * (nodeHeight + nodeGapY) + 10,
    }
  })
})

const svgWidth = computed(() => {
  const c = Math.min(props.fsm?.nodes.length ?? 1, cols)
  return c * (nodeWidth + nodeGapX) + 20
})

const svgHeight = computed(() => {
  const rows = Math.ceil((props.fsm?.nodes.length ?? 1) / cols)
  return rows * (nodeHeight + nodeGapY) + 10
})

const edgeLines = computed(() => {
  if (!props.fsm) return []
  const posMap = new Map(nodePositions.value.map((n) => [n.id, n]))
  return props.fsm.edges.map((edge) => {
    const from = posMap.get(edge.from)
    const to = posMap.get(edge.to)
    if (!from || !to) return null
    return {
      from: edge.from,
      to: edge.to,
      condition: edge.condition,
      x1: from.x + nodeWidth / 2,
      y1: from.y + nodeHeight,
      x2: to.x + nodeWidth / 2,
      y2: to.y,
    }
  }).filter(Boolean) as any[]
})

function nodeFill(node: any) {
  if (props.userFsm) {
    const status = props.userFsm.nodeStates[node.id]?.status
    if (status === 'mastered') return '#dcfce7'
    if (status === 'active') return '#dbeafe'
    if (status === 'revealed') return '#fef3c7'
    if (status === 'skipped') return '#f3f4f6'
  }
  switch (node.type) {
    case 'intro': return '#eff6ff'
    case 'question': return '#f0fdf4'
    case 'explanation': return '#fefce8'
    case 'summary': return '#faf5ff'
    default: return '#f9fafb'
  }
}

function nodeStroke(node: any) {
  if (props.userFsm?.currentNodeId === node.id) return '#3b82f6'
  switch (node.type) {
    case 'intro': return '#93c5fd'
    case 'question': return '#86efac'
    case 'explanation': return '#fde047'
    case 'summary': return '#c4b5fd'
    default: return '#d1d5db'
  }
}

function nodeTextColor(node: any) {
  if (props.userFsm?.currentNodeId === node.id) return '#1d4ed8'
  return '#374151'
}

function statusDotColor(status?: string) {
  switch (status) {
    case 'mastered': return '#22c55e'
    case 'active': return '#3b82f6'
    case 'revealed': return '#f59e0b'
    case 'skipped': return '#9ca3af'
    default: return '#e5e7eb'
  }
}
</script>

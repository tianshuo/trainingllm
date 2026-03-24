import crypto from 'crypto'
import type { LLMCtx } from '../llmCtx'
import type { CourseFSM, CourseFSMNode, CourseFSMEdge } from '../types'

const SYSTEM_PROMPT = `You are a course structure analyzer. Given a markdown trainer prompt, extract a finite state machine (FSM) that represents the lesson structure.

Return ONLY a valid JSON object (no markdown fences) matching this schema:

{
  "nodes": [
    {
      "id": "unique_snake_case_id",
      "type": "intro" | "question" | "explanation" | "summary",
      "label": "Human-readable name",
      "objective": "What the learner should demonstrate or understand at this node",
      "correctAnswers": ["accepted answer 1", "answer 2"],
      "acceptableVariants": ["close-enough answers that should also be accepted"],
      "hints": ["hint 1 (least revealing)", "hint 2", "hint 3 (most revealing)"],
      "optional": false,
      "maxAttempts": 5
    }
  ],
  "edges": [
    {
      "from": "node_id_1",
      "to": "node_id_2",
      "condition": "correct" | "revealed" | "skipped" | "acknowledged"
    }
  ]
}

Rules:
- "intro" nodes have no correctAnswers (the student just needs to acknowledge). Use condition "acknowledged" for edges from intro nodes.
- "question" nodes MUST have at least one correctAnswer.
- "explanation" nodes are for when the teacher explains something — student acknowledges.
- "summary" nodes wrap up a section.
- Hints should be ordered from least to most revealing. NEVER include the actual answer in a hint.
- Optional nodes can be skipped if the student demonstrates prior understanding.
- The FSM should be a directed graph, typically linear but can branch.
- Extract ALL tasks/questions from the trainer prompt — don't skip any.
- For each question, carefully extract the correct answer(s) from the trainer prompt.
- maxAttempts defaults to 5 for questions, 1 for intro/explanation/summary.`

export async function generateCourseFsm(
  llmCtx: LLMCtx,
  courseId: string,
  markdownContent: string
): Promise<CourseFSM> {
  const sourceHash = crypto.createHash('md5').update(markdownContent).digest('hex')

  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Parse this trainer prompt into an FSM:\n\n${markdownContent}`,
      },
    ],
  })

  const raw = completion.choices[0]?.message?.content ?? '{}'
  console.log('[generateCourseFsm] LLM raw:', raw)

  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Failed to parse FSM from LLM response')

  const parsed = JSON.parse(jsonMatch[0]) as { nodes: CourseFSMNode[]; edges: CourseFSMEdge[] }

  // Validate
  const nodeIds = new Set(parsed.nodes.map((n) => n.id))
  for (const edge of parsed.edges) {
    if (!nodeIds.has(edge.from)) throw new Error(`Edge references unknown node: ${edge.from}`)
    if (!nodeIds.has(edge.to)) throw new Error(`Edge references unknown node: ${edge.to}`)
  }

  // Check all nodes except the last have at least one outgoing edge
  const nodesWithOutgoing = new Set(parsed.edges.map((e) => e.from))
  const lastNode = parsed.nodes[parsed.nodes.length - 1]
  for (const node of parsed.nodes) {
    if (node.id !== lastNode?.id && !nodesWithOutgoing.has(node.id)) {
      console.warn(`[generateCourseFsm] Warning: node ${node.id} has no outgoing edge, adding default`)
      const nextIdx = parsed.nodes.findIndex((n) => n.id === node.id) + 1
      if (nextIdx < parsed.nodes.length) {
        const condition = node.type === 'question' ? 'correct' : 'acknowledged'
        parsed.edges.push({ from: node.id, to: parsed.nodes[nextIdx].id, condition })
      }
    }
  }

  // Ensure defaults
  for (const node of parsed.nodes) {
    node.correctAnswers = node.correctAnswers ?? []
    node.acceptableVariants = node.acceptableVariants ?? []
    node.hints = node.hints ?? []
    node.optional = node.optional ?? false
    node.maxAttempts = node.maxAttempts ?? (node.type === 'question' ? 5 : 1)
  }

  return {
    id: courseId,
    version: 1,
    generatedAt: new Date().toISOString(),
    sourceHash,
    nodes: parsed.nodes,
    edges: parsed.edges,
  }
}

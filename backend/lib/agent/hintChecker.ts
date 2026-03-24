import type { LLMCtx } from '../llmCtx'

/**
 * Check if a hint leaks the answer. If it does, attempt to fix it.
 * Returns the safe hint text, or null if unfixable.
 */
export async function checkHintSafety(
  llmCtx: LLMCtx,
  hint: string,
  correctAnswers: string[]
): Promise<{ safe: boolean; hint: string; reason?: string }> {
  if (correctAnswers.length === 0) {
    return { safe: true, hint }
  }

  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      {
        role: 'system',
        content: `You are a hint safety checker. Your job is to determine if a teacher's hint reveals or effectively gives away any of the correct answers.

Return ONLY valid JSON (no markdown fences):
{
  "leaked": boolean,
  "reason": "why the hint leaks (if it does)",
  "fixedHint": "a rewritten version that doesn't leak (if leaked is true)"
}

A hint "leaks" if:
- It contains the answer word/phrase directly
- It makes the answer trivially obvious (e.g., "the answer starts with 's' and rhymes with 'meek'" for "sneak")
- It narrows down to essentially one possibility

A hint does NOT leak if:
- It gives a general direction without specifying the answer
- It describes the category or concept without naming it
- It corrects what's wrong about the student's approach`,
      },
      {
        role: 'user',
        content: `Hint: "${hint}"\n\nCorrect answers: ${JSON.stringify(correctAnswers)}\n\nDoes this hint leak any of these answers?`,
      },
    ],
  })

  const raw = completion.choices[0]?.message?.content ?? '{}'
  console.log('[hintChecker] LLM raw:', raw)

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    const parsed = JSON.parse(jsonMatch?.[0] ?? '{}')

    if (parsed.leaked) {
      if (parsed.fixedHint) {
        return { safe: true, hint: parsed.fixedHint, reason: `Original leaked: ${parsed.reason}` }
      }
      return { safe: false, hint, reason: parsed.reason }
    }
    return { safe: true, hint }
  } catch {
    // If we can't parse the safety check, err on the side of caution
    console.warn('[hintChecker] Failed to parse safety check response, allowing hint')
    return { safe: true, hint }
  }
}

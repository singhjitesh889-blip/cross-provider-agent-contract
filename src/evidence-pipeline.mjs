// evidence-pipeline.mjs — the state machine every piece of evidence moves
// through before it's trusted. Quarantine is a legal, non-terminal state —
// evidence that fails a stage doesn't get discarded, it gets set aside and
// can re-enter the pipeline once reprocessed.

const FORWARD = ['observed', 'validated', 'deduplicated', 'reconciled', 'trusted']

export function nextStates(state) {
  const idx = FORWARD.indexOf(state)
  const allowed = []

  if (idx >= 0 && idx < FORWARD.length - 1) {
    allowed.push(FORWARD[idx + 1]) // one step forward, never a skip
  }
  if (state !== 'trusted' && state !== 'quarantined') {
    allowed.push('quarantined') // any non-terminal stage can fail into quarantine
  }
  if (state === 'quarantined') {
    allowed.push('validated') // reprocessed evidence re-enters — it doesn't skip back to trusted
  }

  return allowed
}

export function transition(state, next) {
  const allowed = nextStates(state)
  if (!allowed.includes(next)) {
    throw new Error(
      `illegal transition: ${state} -> ${next} (allowed: ${allowed.join(', ') || 'none, terminal state'})`
    )
  }
  return next
}

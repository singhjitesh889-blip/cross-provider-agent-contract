// publication-boundary.mjs — the filter between the private operational
// record and anything a public surface is allowed to see. Two gates, both
// required: the evidence must be 'trusted', and the verifier must have said
// 'pass'. Neither the raw `result` payload nor any internal field crosses —
// only a small, explicit whitelist does, and only a curated `summary`
// represents the payload at all.

const PUBLIC_FIELDS = ['task_id', 'model', 'confidence', 'verifier_verdict', 'summary']

export function preparePublicView(record) {
  if (record.state !== 'trusted') {
    return {
      blocked: true,
      reason: `state is '${record.state}', not 'trusted' — nothing crosses the boundary until evidence is trusted`,
    }
  }
  if (record.verifier_verdict !== 'pass') {
    return {
      blocked: true,
      reason: `verifier_verdict is '${record.verifier_verdict}', not 'pass' — needs_review/fail never reach a public surface`,
    }
  }

  const view = {}
  for (const field of PUBLIC_FIELDS) {
    if (field in record) view[field] = record[field]
  }
  return { blocked: false, view }
}

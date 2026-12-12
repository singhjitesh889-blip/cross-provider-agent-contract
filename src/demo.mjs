#!/usr/bin/env node
// demo.mjs — ties evidence-pipeline.mjs and publication-boundary.mjs together
// against one real example envelope, so the contract isn't just a schema —
// it's something you can watch enforce itself.

import { readFileSync } from 'node:fs'
import { transition } from './evidence-pipeline.mjs'
import { preparePublicView } from './publication-boundary.mjs'

const envelope = JSON.parse(
  readFileSync(new URL('../examples/envelope-synthesis-agent.json', import.meta.url), 'utf-8')
)

let state = 'observed'
const path = [state]
for (const next of ['validated', 'deduplicated', 'reconciled', 'trusted']) {
  state = transition(state, next)
  path.push(state)
}
console.log(`[evidence-pipeline] state progression: ${path.join(' -> ')}`)

const record = {
  ...envelope,
  state,
  summary: 'Pattern X shows a stable lift across the reconciled cohort.', // curated, public-safe
}

const publicView = preparePublicView(record)
console.log('\n[publication-boundary] what a public surface is allowed to see, at state=trusted:')
console.log(JSON.stringify(publicView, null, 2))

console.log('\n[publication-boundary] what never crosses, even here:')
console.log(`  - result: ${JSON.stringify(record.result)}`)
console.log('  - any field not in the explicit public whitelist')

const notYetTrusted = { ...record, state: 'validated' }
const blockedView = preparePublicView(notYetTrusted)
console.log('\n[publication-boundary] same record, but state is only "validated":')
console.log(JSON.stringify(blockedView, null, 2))

console.log('\n[evidence-pipeline] attempting an illegal skip: observed -> trusted')
try {
  transition('observed', 'trusted')
  console.log('  (this should not print — the transition should have thrown)')
} catch (err) {
  console.log(`  ✗ rejected: ${err.message}`)
}

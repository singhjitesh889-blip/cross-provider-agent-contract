# cross-provider-agent-contract

Agents from different AI vendors have no native way to hand off work to each
other. Every integration invents its own ad-hoc structure — which means every
integration also invents its own way to silently trust a result it shouldn't.

This is the fix as a spec and a reference implementation: a shared **result
envelope** every agent must emit regardless of which vendor produced it, a
strict **ownership model** per role in the pipeline, an **evidence-progression
state machine** evidence must survive before it's trusted, and a **publication
boundary** that decides what a public surface is ever allowed to see.

**This is the contract and its validators — not a runtime or an orchestrator.**
It doesn't call any model. It defines what a result must look like before
anything downstream is allowed to act on it.

## Ownership model

| Role | Owns |
|---|---|
| Ingestion agent | The only source of new raw evidence into the pipeline |
| Build agent | Implementation, processing, transformation |
| Verify agent | Independent verification — never the agent that produced the work |
| Synthesis agent | Reconciling trusted evidence into concepts and decisions |

Each role owns a slice. No role reaches into another's slice, and no result is
trusted just because a task finished — see `verifier_verdict` below.

## The result envelope

Every agent, regardless of vendor, must emit exactly this shape
(`schema/result-envelope.schema.json`):

```json
{
  "task_id": "task_20260908_0002",
  "contract_version": "result-envelope-v1",
  "model": "provider-b/model-v1",
  "confidence": 0.91,
  "verifier_verdict": "pass",
  "result": { "artifact_path": "build/output-42.json", "record_count": 128 },
  "ambiguities": [],
  "completed_at": "2026-09-08T04:20:31Z"
}
```

`confidence` is the producing agent's own uncertainty, stated, not hidden.
`verifier_verdict` is set by a separate verifier (see
[`verifier-gate-pattern`](https://github.com/singhjitesh889-blip/verifier-gate-pattern))
— `pass`, `needs_review`, or `fail`. `ambiguities` is an explicit list, not an
absence — an empty array is a claim, not a default.

## Evidence progression

```
observed → validated → deduplicated → reconciled → trusted
    │           │            │             │
    └───────────┴────────────┴─────────────┴──→ quarantine
                                                  (non-terminal —
                                              re-enters at `validated`)
```

Quarantine is a legal resting state, not a failure. Evidence that fails a stage
doesn't get discarded — it gets set aside and can re-enter once reprocessed.
The state machine (`src/evidence-pipeline.mjs`) rejects illegal jumps outright:

```
[evidence-pipeline] attempting an illegal skip: observed -> trusted
  ✗ rejected: illegal transition: observed -> trusted (allowed: validated, quarantined)
```

## Publication boundary

Two gates, both required, before anything reaches a public surface: the
evidence must be `trusted`, and the verifier must have said `pass`. Even then,
only a small explicit whitelist crosses — never the raw `result` payload:

```
[publication-boundary] what a public surface is allowed to see, at state=trusted:
{
  "blocked": false,
  "view": {
    "task_id": "task_20260908_0003",
    "model": "provider-c/model-v1",
    "confidence": 0.85,
    "verifier_verdict": "pass",
    "summary": "Pattern X shows a stable lift across the reconciled cohort."
  }
}
```

The full `result` object (`internal_evidence_ids`, raw payloads, anything not
explicitly whitelisted) never crosses — see `examples/handoff-walkthrough.md`
for what specifically gets held back and why.

## Run it (under a minute, zero external dependencies)

```bash
npm run validate           # a conforming envelope → VALID
npm run validate:invalid   # a broken envelope → INVALID, with a defect list
npm run demo               # evidence-pipeline + publication-boundary, end to end
```

## Why this matters

In the system this pattern is drawn from, three different AI vendors' agents
hand work to each other this way — every day, without a human manually
reconciling formats between them. The value isn't the JSON shape. It's that
no result becomes trusted merely because a task completed, and nothing
reaches a public surface without surviving both a state machine and an
explicit verdict from something that didn't produce it.

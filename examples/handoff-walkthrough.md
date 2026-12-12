# Walkthrough — one item, three agents, one boundary

All three envelopes below are in this repo (`examples/`) and are valid against
the schema — run `npm run validate` on any of them to confirm.

## Step 1 — Ingestion agent observes something ambiguous

`envelope-research-agent.json`: confidence 0.62, `verifier_verdict: needs_review`.
The agent explicitly flags what it isn't sure about rather than guessing silently:

```json
"ambiguities": [
  "category field could not be confidently classified — two candidate labels scored within 0.05 of each other"
]
```

Because the verdict is `needs_review`, this item does **not** advance on its
own — it needs a human or a re-run before evidence-pipeline moves it past
`observed`.

## Step 2 — Build agent processes something clean

`envelope-implementation-agent.json`: confidence 0.91, `verifier_verdict: pass`,
zero ambiguities. This one is eligible to advance — `observed → validated →
deduplicated → reconciled` — as its evidence survives each stage.

## Step 3 — Synthesis agent reconciles it into a concept

`envelope-synthesis-agent.json`: the item has now reached `trusted`. Running
`npm run demo` shows the actual state progression and what happens next:

```
[evidence-pipeline] state progression: observed -> validated -> deduplicated -> reconciled -> trusted
```

## Step 4 — the publication boundary decides what's visible

At `state: trusted` and `verifier_verdict: pass`, a public surface is allowed
to see a curated view — five fields, including a human-written `summary`, not
the raw `result`:

```json
{
  "task_id": "task_20260908_0003",
  "model": "provider-c/model-v1",
  "confidence": 0.85,
  "verifier_verdict": "pass",
  "summary": "Pattern X shows a stable lift across the reconciled cohort."
}
```

The same record's `result.internal_evidence_ids` — `["ev_101", "ev_104", "ev_119"]`
— never crosses, at any state. Neither does anything else outside the five-field
whitelist. And if the same record were still sitting at `validated` instead of
`trusted`, the boundary blocks it outright:

```json
{ "blocked": true, "reason": "state is 'validated', not 'trusted' — nothing crosses the boundary until evidence is trusted" }
```

## What this walkthrough proves

Three different roles handed work to each other through one shared shape. Not
one of them had to inspect another's internals to know whether to trust the
handoff — the envelope's `verifier_verdict` and `confidence` said so, the
pipeline's state said whether it had survived enough scrutiny, and the
boundary decided, mechanically, what was safe to show the outside world. None
of that required a human reconciling formats in the middle.

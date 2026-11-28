---
name: Orders carryover procedures
overview: Extend hourly doctor-orders with missed-order carryover (check + injected), and at most one condition-matched sudden procedure per shift (engine-picked), with consent and tomorrow-NPO prep tasks that expire at midnight.
todos:
  - id: e11-docs
    content: Add E11 epic/milestones to EPIC_MAP, stories, state.json
    status: completed
  - id: e11-m1
    content: "E11.M1: Carryover for missed check + overdue injected orders"
    status: completed
  - id: e11-m2
    content: "E11.M2: Condition-matched procedure catalog, max 1/game inject"
    status: completed
  - id: e11-m3
    content: "E11.M3: sameDay ≥2h + consent task"
    status: completed
  - id: e11-m4
    content: "E11.M4: tomorrow NPO tasks expire at midnight"
    status: completed
  - id: e11-m5
    content: "E11.M5: verify-e11.mjs + map notes"
    status: completed
isProject: false
---

# E11 — Orders carryover + sudden procedures

## Locked choices
- **Carryover (1A):** Both undelivered pack injections (when Check orders was missed/overdue) **and** unfinished injected orders that went overdue.
- **Procedures (2B):** Engine may inject a sudden procedure on a check; must match patient condition; **max one procedure per game** (one patient only).
- **Check duration:** Keep 5 game minutes (`GameConfig.doctorOrders.durationMins`).

## Behavior

```mermaid
flowchart TD
  hourTick[Hour tick] --> spawnCheck[Spawn Check doctor orders 5min]
  spawnCheck -->|completed| inject[Inject pack specs + carryover + maybe procedure]
  spawnCheck -->|overdue missed| queuePack[Queue undelivered pack specs]
  inject --> tasks[Order tasks on patients]
  tasks -->|overdue unfinished| queueOrders[Queue same order specs]
  queuePack --> nextCheck[Next check complete]
  queueOrders --> nextCheck
  nextCheck --> inject
  inject -->|procedureEligible and noneYet| proc[Pick one condition-matched procedure]
  proc -->|sameDay| consentSame[Consent + procedure scheduled now plus at least 2h]
  proc -->|tomorrow| consentTmr[Consent + Inform NPO + Whiteboard NPO inform CNA expire midnight]
```

### Carryover
Extend [`game/assets/js/doctor-orders.js`](game/assets/js/doctor-orders.js):
- Module state: `carryoverSpecs[]`, `procedureInjected` boolean.
- When a `doctor-orders-check` becomes **overdue** without complete: push that hour’s `orderInjections` specs into `carryoverSpecs` (dedupe by `id`).
- When an injected order (`metadata.fromOrdersCheck`) becomes **overdue**: push a rehydratable spec into `carryoverSpecs` (same id/name/patient/type/metadata).
- On `handleOrdersCheckComplete`: inject `carryoverSpecs` first (clear those delivered), then pack hour specs, then maybe procedure.
- Re-injecting an existing overdue task: refresh window (`scheduled = now`, new expire) via recreate-or-reactivate helper; prefer stable ids so DOM/right-rail stay coherent. Mount with `mountTaskDom` when patient-scoped (same as other injectors).

### Sudden procedure (engine, ≤1/game)
Config in [`game/assets/js/game-config.js`](game/assets/js/game-config.js) under `doctorOrders`:

```js
procedures: {
  enabled: true,
  maxPerGame: 1,
  chancePerCheck: 0.35,           // thin; only if none yet
  minLeadMinsSameDay: 120,        // never within next 2 hours
  consentDurationMins: 10,
  npoTaskDurationMins: 5,
  // diagnosis substring → candidate procedures (name, defaultTiming)
  byDiagnosis: [ /* ... */ ]
}
```

Eligibility:
- Patient on census with a matching `diagnosis` from patient config/state (reuse diagnoses already in [`patients.js`](game/assets/js/patients.js)).
- Not every diagnosis entry — only catalog matches (e.g. NSTEMI → cath; COPD → bronchoscopy; post-op hip → none).
- Skip if `procedureInjected` already true, or no eligible patients, or RNG misses `chancePerCheck`.

On pick:
- Choose **sameDay** or **tomorrow** from catalog default (or weighted); sameDay schedules procedure at `now + ≥120` minutes (authored offset or random in a safe band before shift end when possible; if same-day cannot fit ≥2h before shift end, force **tomorrow**).
- Always spawn **Obtain consent** task for that patient (`type: procedure` or `assessment`, `metadata.kind: 'procedure-consent'`, linked `procedureOrderId`).
- **sameDay:** also spawn the procedure perform task at the computed schedule (expire reasonable window, e.g. +60 from scheduled).
- **tomorrow:** do **not** schedule same-shift procedure perform; spawn:
  1. Inform patient NPO after midnight  
  2. Write whiteboard NPO after midnight and inform CNA  
  Both: `expire = nextMidnight(now)` (HHMM `0000` on the next calendar midnight in shift-aware time), active until then; `metadata.expireAtMidnight: true`.

### Task / UI plumbing
- Ensure `procedure` processor exists or falls through `default` with Perform/Details ([`task-system.js`](game/assets/js/task-system.js)).
- Injected tasks mount via `mountTaskDom` so they appear on patient panels + right-rail Orders (already filters `fromOrdersCheck`).
- Tag procedure family: `metadata.fromOrdersCheck`, `metadata.orderKind: 'procedure'`, `metadata.procedureTiming`.
- Right rail: no structural change required; procedure/consent/NPO rows show as injected orders.

### Content / verify / milestones
- Seed thin catalog in config (3–5 diagnosis→procedure maps covering census diagnoses that make clinical sense); packs keep normal med injections.
- New epic **E11** in [`EPIC_MAP.md`](EPIC_MAP.md), [`IMPLEMENTATION_STORIES.md`](IMPLEMENTATION_STORIES.md), [`.agents/state.json`](.agents/state.json).
- AUTO: [`scripts/verify-e11.mjs`](scripts/verify-e11.mjs) — carryover queue, max-one procedure, sameDay ≥120 lead, tomorrow NPO expire at midnight, consent always spawned.
- Extend [`scripts/verify-e4m3.mjs`](scripts/verify-e4m3.mjs) only if assertions break; prefer E11 script for new rules.

## Milestone split
| ID | Slice |
|----|--------|
| **E11.M1** | Carryover queues + re-inject on next check complete; keep 5‑min check |
| **E11.M2** | Procedure catalog + eligibility + max-one engine inject on check |
| **E11.M3** | sameDay ≥2h schedule + consent task |
| **E11.M4** | tomorrow path: consent + two NPO tasks expire at midnight |
| **E11.M5** | AUTO verify + pack/docs/maps touch-up |

## Out of scope
- Full OR scheduling EHR, multi-procedure games, consent mini-game beyond normal Perform/slot, changing Check orders away from hourly.
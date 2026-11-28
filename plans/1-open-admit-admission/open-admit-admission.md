---
name: Open Admit Admission
overview: Add a department-select census choice (N−1 vs N−1 + open to admit), hold back the pack’s last patient, and when open-to-admit fires mid-shift spawn that patient with an Admitting tab badge plus a full admission task/challenge chain (reusing bed-prep and the critical-lab MD call-back pattern).
todos:
  - id: e9-m1-picker
    content: "E9.M1: Landing census choice + census URL param + hold last pack patient at boot"
    status: completed
  - id: e9-m2-spawn
    content: "E9.M2: admission-system schedule (start/mid/near-end) + mid-shift initializePatient + Admitting tab badge"
    status: completed
  - id: e9-m3-tasks
    content: "E9.M3: Config-driven admission checklist spawn + bed-prep reuse + app.js perform wiring"
    status: completed
  - id: e9-m4-quizzes
    content: "E9.M4: Challenge-gate quizzes for allergies, belongings, code status, home recon, NPO, BP, flu"
    status: completed
  - id: e9-m5-nurse
    content: "E9.M5: Find-nurse skin check with 30-min retries, max 4 attempts, always success by 4th"
    status: completed
  - id: e9-m6-callback
    content: "E9.M6: Call admitting quiz + Dr callback/recall + consult effects + clear Admitting phase"
    status: completed
isProject: false
---

# Open-to-admit admission workflow

## Decisions (locked)

- **Admit identity:** Hold the **last** id in the pack’s `patients[]` off census at boot. That patient is the admit when open-to-admit fires (no new HTML pack).
- **Ship shape:** Full playable loop (picker → spawn → tasks → quizzes → nurse find → admitting call/callback), delivered as new epic **E9** with ordered milestones.
- **Challenges:** Reuse existing bed-prep (E5.M3) and critical-lab MD call-back/recall; new admission quizzes go through [`challenge-gate.js`](game/assets/js/challenge-gate.js) as typed/MCQ gates (same pause/score contract as med identity / safety quiz).

## Player flow

```mermaid
flowchart TD
  pick[Unit tile Tele MedSurg ICU] --> choice[Census choice modal]
  choice --> minus1["census=minus1: boot N-1"]
  choice --> openAdmit["census=openAdmit: boot N-1 + schedule admit"]
  openAdmit --> window[Random window: start mid or near-end]
  window --> spawn[Initialize held patient]
  spawn --> tab[Left tab: Admitting badge]
  spawn --> chain[Admission task chain]
  chain --> bed[Prepare bed / bed-prep game]
  chain --> quizzes[Allergies belongings code NPO BP flu home recon]
  chain --> nurse[Find nurse for skin check retries]
  chain --> admitCall[Call admitting quiz then MD callback]
```

## 1. Department picker census options

**Files:** [`index.html`](index.html), [`assets/css/landing.css`](assets/css/landing.css), small landing script (new `assets/js/landing-census.js` or inline module).

- Unit tiles no longer deep-link straight into the game.
- Click opens a choice UI with two actions:
  - **Subtract 1 patient** → `game/index.html?...&scenario=...&census=minus1`
  - **Subtract 1 + open to admit** → `...&census=openAdmit`
- Census labels on tiles stay at full pack size (4 / 5 / 2); choice copy clarifies starting load is N−1 (and open bed when open-to-admit).

**URL contract:** add `GameConfig.urlParams.census` (`census`) in [`game-config.js`](game/assets/js/game-config.js). Values: `minus1` | `openAdmit` (absent = full pack, preserves legacy/demo links).

## 2. Boot: hold back one patient

**Files:** [`patients.js`](game/assets/js/patients.js), [`game-state.js`](game/assets/js/game-state.js), [`scenario-pack.js`](game/assets/js/scenario-pack.js) if needed for pack metadata.

- After resolving pack `patients[]`, if `census` is `minus1` or `openAdmit`:
  - `heldPatientId = patients[patients.length - 1]`
  - Boot only `patients.slice(0, -1)`
  - Dispatch something like `SET_ADMIT_HOLD` with `{ heldPatientId, mode }`
- ICU with 2 → start with 1; Tele 4 → 3; Med-Surg 5 → 4.

## 3. Open-to-admit scheduling + mid-shift spawn

**New module:** `game/assets/js/admission-system.js` (declarative config in `GameConfig.admission`).

- On init when `mode === 'openAdmit'`, pick one window uniformly:
  - **start** — ~5–15% of shift duration after start
  - **middle** — ~45–55%
  - **nearEnd** — ~80–90%
- Convert to shift HHMM from current `shiftStarts` + `shiftDuration` (same helpers as [`availability-windows.js`](game/assets/js/availability-windows.js) / [`critical-labs.js`](game/assets/js/critical-labs.js)).
- Subscribe to `currentTime`; once at/after target, call `patients.initializePatient(heldConfig)` once, then mark admit state.
- On spawn:
  - Set `admissionPhase: 'admitting'` (and optional `clinicalStatusReason`)
  - **Do not** register the held patient’s normal pack-authored floor tasks yet (or register them as deferred until admission clears)
  - Spawn the admission checklist from `GameConfig.admission.tasks` (relative schedules from admit time: `scheduledOffsetMins` / `expireOffsetMins`)
- Log to shift history (“New admission — {name}”).

## 4. Admitting status on left tabs

**Files:** [`patients.js`](game/assets/js/patients.js) `renderPatientTabs`, [`patients.css`](game/assets/css/patients.css) / shell styles.

- Tab button shows room/name plus an **Admitting** badge when `admissionPhase === 'admitting'`.
- Clear phase to `admitted` (remove badge) when the admission checklist’s terminal task completes (call-admitting callback path finishes).

## 5. Admission task chain (content + perform)

Config-driven list (order / offsets tunable in `GameConfig.admission`):

| Task | Type / challenge | Notes |
|------|------------------|--------|
| Prepare bed | existing `bedprep` | Reuse [`bed-prep-challenge.js`](game/assets/js/bed-prep-challenge.js); win-to-complete |
| Ask allergies | `admission` + challenge `allergies` | MCQ / checklist quiz |
| Check belongings | `admission` + `belongings` | MCQ |
| Ask code status | `admission` + `codeStatus` | CPR / Shock / ACLS drugs / long-term nutrition |
| Home med reconciliation | `admission` + `homeRecon` | Quiz (match/select home meds) |
| NPO teaching | `admission` + `npo` | Immediate NPO; waiting for Dr order |
| Take BP | `admission` + `bp` | Simple vitals entry/quiz against authored range |
| Flu shot offer | `admission` + `fluShot` | Offer + document preference |
| Find nurse for skin check | `admission` + phase `findNurse` | See §6 |
| Skin check with nurse | `admission` + `skinCheck` | Unlocks after successful find |
| Call admitting for orders | `admission` + phase `call` | See §7 |

Wire perform in [`app.js`](game/assets/js/app.js) context menu (mirror bed-prep / critical-lab selectors). Add `GameConfig.tasks.types.ADMISSION` + default/admission processor in [`task-system.js`](game/assets/js/task-system.js). Mount DOM via existing [`dynamic-tasks.js`](game/assets/js/dynamic-tasks.js) `mountTaskDom`.

Diagnosis/consult flavor comes from pack/patient metadata (e.g. `patientOverrides` or a small `admissionProfiles` map keyed by patient id / department): ICU always consults intensivist; floor packs use diagnosis-appropriate consult (nephro, etc.).

## 6. Find nurse for skin check (retry)

In `admission-system.js`:

- Perform **Find nurse**: success chance rises by attempt (`attempt 1..3` can fail; **attempt 4 always succeeds**). Config: `findNurse.maxAttempts: 4`, `retryEveryMins: 30`, fail rates e.g. `[0.7, 0.5, 0.3, 0]`.
- On fail: complete/expire the find attempt, toast/log “No nurse available”, schedule next find task in 30 game minutes (cap at 4).
- On success: spawn **Skin check with nurse** (challenge gate).

## 7. Call admitting + MD call-back

Mirror [`critical-labs.js`](game/assets/js/critical-labs.js) (extract shared helpers only if duplication is painful; otherwise parallel pending-callback map in admission module):

1. Perform **Call admitting** → challenge quiz covering: inpatient order, diet order, PRN meds, review home meds with Dr; result seeds expected consult.
2. On pass: toast **“Dr will call back”**; pick `callbackAt` (immediate or delayed within window).
3. If no callback by **15 game minutes**, spawn **Call admitting again** / recall (same `recallEveryMins: 15` idea).
4. On **MD callback** task complete: apply effects — document orders + spawn consult task appropriate to department/diagnosis (ICU → intensivist).
5. Mark patient `admissionPhase: 'admitted'`; refresh tabs.

## 8. Planning / agent state

Backlog is complete; add epic **E9 — Open Admit & Admission Workflow** to [`EPIC_MAP.md`](EPIC_MAP.md), [`IMPLEMENTATION_STORIES.md`](IMPLEMENTATION_STORIES.md), and [`.agents/state.json`](.agents/state.json) with milestones:

- **E9.M1** — Landing census choice + `census` URL + hold-back boot  
- **E9.M2** — Open-to-admit schedule + mid-shift spawn + Admitting tab  
- **E9.M3** — Admission task spawn + bed-prep + perform wiring  
- **E9.M4** — Admission quizzes (allergies → flu / home recon)  
- **E9.M5** — Find-nurse skin-check retries  
- **E9.M6** — Call admitting quiz + MD callback + consult + clear Admitting  

Stamp `decisions.admission_census_mode` = hold last pack patient; reuse bed-prep + critical-lab callback pattern. Refresh `AGENTS_CODE_REFERENCE*.md` at commit points that change architecture.

## Verification (per milestone)

- AUTO: URL param parsing; census size N−1; held id stored; admit fires once in chosen window band (unit-testable schedule helpers); task ids registered; find-nurse attempt caps; callback recall interval.
- HUMAN_REQUIRED: landing choice UX; Admitting badge readability; challenge UX feel for new quizzes.

## Out of scope

- New patient HTML packs / art  
- True empty-bed inventory UI beyond Admitting badge  
- Auth / multiplayer nurse availability  
- Changing full-census legacy demo links (they keep working without `census`)

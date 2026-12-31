---
name: UpNote RN Game backlog implementation
overview: Implement Weng's revised RN Game backlog one feature at a time, building shared clinical data, shift-progress unlocks, first-time quiz mini games, and random wait events before the features that depend on them.
todos:
  - id: e14-m1
    content: "E14.M1: Shared clinical data, task helpers, and composable quizzes"
    status: pending
  - id: e14-m2
    content: "E14.M2: Task unlock by shift progress"
    status: pending
  - id: e14-m3
    content: "E14.M3: Generic first-time quiz mini-game gating (foundation for quiz mini games)"
    status: pending
  - id: e14-m4
    content: "E14.M4: Random wait-event framework"
    status: pending
  - id: e14-m5
    content: "E14.M5: Med-name quiz prompts never reveal the answer"
    status: pending
  - id: e15-m1
    content: "E15.M1: Pick the admitting doctor and view diagnosis-based lab panels"
    status: pending
  - id: e15-m2
    content: "E15.M2: Start-of-shift “Review/Think thru labs” task"
    status: pending
  - id: e15-m3
    content: "E15.M3: Late-shift “Review/Think thru progress notes” anatomy task"
    status: pending
  - id: e15-m4
    content: "E15.M4: Random blood pressure recall"
    status: pending
  - id: e16-m1
    content: "E16.M1: Hold medications and check administration parameters"
    status: pending
  - id: e16-m2
    content: "E16.M2: Accucheck before Solu-Medrol"
    status: pending
  - id: e16-m3
    content: "E16.M3: Zosyn task question"
    status: pending
  - id: e16-m4
    content: "E16.M4: B. Braun DUPLEX® dual-chamber IVPB question"
    status: pending
  - id: e16-m5
    content: "E16.M5: Morphine Carpuject quiz for fast palliative doses"
    status: pending
  - id: e16-m6
    content: "E16.M6: NPO quiz for patients with procedures"
    status: pending
  - id: e16-m7
    content: "E16.M7: IV tubing change dates, ECG axis and leads, and fever management"
    status: pending
  - id: e17-m1
    content: "E17.M1: Oral care every 4 hours, with the second round done by RT"
    status: pending
  - id: e17-m2
    content: "E17.M2: Hidden Duty Tasks"
    status: pending
  - id: e17-m3
    content: "E17.M3: Glucometer random events"
    status: pending
  - id: e17-m4
    content: "E17.M4: Chaotic shift events"
    status: pending
  - id: e17-m5
    content: "E17.M5: Charge nurse reminders, charting frequency, and separate scores"
    status: pending
  - id: e18-m1
    content: "E18.M1: GCS and pain-control quiz mini games"
    status: pending
  - id: e18-m2
    content: "E18.M2: Code Blue previous steps, next two steps, and mental dose calculations"
    status: pending
  - id: e18-m3
    content: "E18.M3: Targeted temperature management mini game in ICU"
    status: pending
  - id: e19-m1
    content: "E19.M1: Tele: compare the printed strip with the incoming SBAR"
    status: pending
  - id: e19-m2
    content: "E19.M2: Subacute report flow and care tasks"
    status: pending
  - id: e19-m3
    content: "E19.M3: ER case replay and full chest-pain case"
    status: pending
  - id: e19-m4
    content: "E19.M4: General transfer and discharge flow, mobility, and bed safety"
    status: pending
  - id: e19-m5
    content: "E19.M5: Specific clinical cases"
    status: pending
isProject: false
---

# E14–E19 — UpNote RN Game backlog

## Decisions (locked by Weng)

- Targeted temperature management is an **ICU** mini game.
- The Zosyn shaking question appears only when a **Zosyn task** is involved.
- The IV piggyback question names the **B. Braun DUPLEX® dual-chamber IVPB bag**; the player clicks two spots to break the inner seal.
- **Review/Think thru labs** starts at the beginning of the shift. **Review/Think thru progress notes** unlocks about **3/4** of the way through the shift and asks anatomy questions tied to the diagnosis.
- Oral care is every **4 hours**; the **second** round is done by **RT**, with a note saying so.
- A med-name quiz asking for a generic name must not show that generic name in the prompt, and a quiz asking for a brand name must not show that brand name.
- If a patient has any procedure, quiz whether each procedure requires NPO. **CT abdomen and pelvis without contrast is NOT NPO.**
- Glucometer events include **Looking for glucometers** (10 minutes) and **QA due glucometers** (5 minutes).

This is a plan only. Durations, caps, and scoring values marked as proposed are gameplay defaults that Weng can change. Clinical content is limited to common nursing concepts and must be reviewed where listed at the end.

## Build order

Implement one step at a time. File paths below are relative to `game/assets/js/` unless they start with `game/`, `scripts/`, or another repository path.

| Step | Milestone | Feature | Backlog | Depends on |
|------|-----------|---------|---------|------------|
| | | **E14 — Shared foundations and quiz fixes** | | |
| 1 | **E14.M1** | Shared clinical data, task helpers, and composable quizzes | Foundation | None |
| 2 | **E14.M2** | Task unlock by shift progress | Foundation | Step 1 |
| 3 | **E14.M3** | Generic first-time quiz mini-game gating (foundation for quiz mini games) | #17 | Steps 1–2 |
| 4 | **E14.M4** | Random wait-event framework | Foundation | Step 1 |
| 5 | **E14.M5** | Med-name quiz prompts never reveal the answer | #11 | Step 1 |
| | | **E15 — Admissions, labs, and patient review** | | |
| 6 | **E15.M1** | Pick the admitting doctor and view diagnosis-based lab panels | #22 | Step 1 |
| 7 | **E15.M2** | Start-of-shift “Review/Think thru labs” task | #8 | Steps 1 and 6 |
| 8 | **E15.M3** | Late-shift “Review/Think thru progress notes” anatomy task | #9 | Steps 1 and 2 |
| 9 | **E15.M4** | Random blood pressure recall | #1 | Steps 1 and 2 |
| | | **E16 — Medications, procedures, and IVs** | | |
| 10 | **E16.M1** | Hold medications and check administration parameters | #2 | Steps 1 and 6 |
| 11 | **E16.M2** | Accucheck before Solu-Medrol | #3 | Steps 1 and 10 |
| 12 | **E16.M3** | Zosyn task question | #5 | Step 1 |
| 13 | **E16.M4** | B. Braun DUPLEX® dual-chamber IVPB question | #6 | Step 1 |
| 14 | **E16.M5** | Morphine Carpuject quiz for fast palliative doses | #4 | Steps 1 and 10 |
| 15 | **E16.M6** | NPO quiz for patients with procedures | #21 | Step 1 |
| 16 | **E16.M7** | IV tubing change dates, ECG axis and leads, and fever management | #24 | Steps 1, 6, and 10 |
| | | **E17 — Recurring care, interruptions, and scoring** | | |
| 17 | **E17.M1** | Oral care every 4 hours, with the second round done by RT | #10 | Steps 1 and 2 |
| 18 | **E17.M2** | Hidden Duty Tasks | #7 | Steps 1, 16, and 17 |
| 19 | **E17.M3** | Glucometer random events | #20 | Steps 4 and 11 |
| 20 | **E17.M4** | Chaotic shift events | #16 | Steps 1, 4, 6, and 10 |
| 21 | **E17.M5** | Charge nurse reminders, charting frequency, and separate scores | #25 | Steps 1, 2, 10, and 18 |
| | | **E18 — Quiz mini games, Code Blue, and ICU** | | |
| 22 | **E18.M1** | GCS and pain-control quiz mini games | #17 | Steps 1, 3, 6, and 10 |
| 23 | **E18.M2** | Code Blue previous steps, next two steps, and mental dose calculations | #19 | Step 1 |
| 24 | **E18.M3** | Targeted temperature management mini game in ICU | #18 | Steps 1, 3, and 23 |
| | | **E19 — Unit workflows, transfers, and specific cases** | | |
| 25 | **E19.M1** | Tele: compare the printed strip with the incoming SBAR | #14 | Steps 1 and 6 |
| 26 | **E19.M2** | Subacute report flow and care tasks | #13 | Steps 1, 10, and 18 |
| 27 | **E19.M3** | ER case replay and full chest-pain case | #12 | Steps 1, 3, 6, 10, and 16 |
| 28 | **E19.M4** | General transfer and discharge flow, mobility, and bed safety | #15 | Steps 1, 6, 8, 10, and 21 |
| 29 | **E19.M5** | Specific clinical cases | #23 | Steps 1, 4, 6, 9, 10, 11, 13, and 16 |

```mermaid
flowchart LR
  shared[Shared clinical data and quizzes] --> unlock[Shift-progress unlocks]
  shared --> gate[First-time quiz mini games]
  shared --> wait[Random wait events]
  unlock --> notes[Review progress notes]
  gate --> minis[GCS and pain control]
  wait --> gluco[Glucometer events]
  shared --> meds[Labs and medication safety]
  meds --> units[Unit workflows and specific cases]
```

## Rules for every step

- Follow `AGENTS.md`: read the codebase maps first; extend `GameConfig`, `gameState` actions/subscriptions, and `task-system.js` processors. Keep vanilla ES modules, military clock, and panels-first UI.
- At the start of implementation, the implementer adds the proposed epics **E14–E19** to `EPIC_MAP.md`, `IMPLEMENTATION_STORIES.md`, and `.agents/state.json`, checking that these ids are still unused. Then update progress after each verified milestone. Writing this plan did not change those files.
- Register new challenges in `challenges/registry.js`, add Test spawn rows, and document them in `challenges/README.md`. Optional practice entries go in `game/events/skills/library.json`.
- Use relative shift offsets and `availability-windows.js` helpers. Generate tasks idempotently for starting patients, mid-shift admits, and ER arrivals.
- Keep new state in `gameState` or add capture/restore to the How to play tour. Disable extra generation during the tour and unrelated skill tests.
- Use existing scoring hooks for each feature initially; Step 21 then maps those events to the two separate scores.
- Add checks for each milestone to one script per epic: `scripts/verify-e14.mjs` through `scripts/verify-e19.mjs`. Run the relevant script plus nearby regression scripts before moving on. Refresh code maps at commit points and suggest commits according to `AGENTS.md`.
- Cap additional work per shift and play-test high-census subacute packs, where giving every patient every new task would overwhelm the shift.

## E14 — Shared foundations and quiz fixes

### E14.M1 — Step 1: Shared clinical data, task helpers, and composable quizzes

**Source:** Foundation. **Depends on:** None.

**What exists**
- `patients.js` → `patientConfigs` and `initializePatient()` load vitals from config or patient HTML. Robert, for example, has BP only in `robert.html`; Joe has `vitals` in config. Mid-shift admits use the same initializer, but skip authored pack tasks.
- `task-system.js` already supports `metadata.requiresCompletedTaskId`; `dynamic-tasks.js` has `mountTaskDom()` and `metadata.spawnTasksOnComplete`.
- `challenges/challenge-gate.js` → `runChallengeGate()` picks exactly one challenge. IVPB wins over medication identity, so a Zosyn IVPB could not also ask an extra question.
- `scenario-pack.js` → `normalizePack()` copies a fixed list of fields.

**Files**
- Create `game/assets/js/clinical-records.js`, `game/assets/js/shift-features.js`, `game/assets/js/challenges/skills/clinical-sequence/config.js` and `challenge.js`.
- Touch `game-config.js`, `game-state.js`, `patients.js`, `app.js`, `scenario-pack.js`, `task-system.js`, `slot-system.js`, `slot-constraints.js`, `delegation.js`, `dynamic-tasks.js`, `scoring.js`, `debrief.js`, `challenges/challenge-gate.js`, `challenges/registry.js`, `challenges/test-spawn.js`, `challenges/README.md`, `game/assets/css/declarative-tasks.css`.

**Data / config**
- Add `GameConfig.shiftFeatures` with per-feature enable flags and per-shift caps. Preserve a new optional pack field `clinicalFeatures` (and the later pack fields named below) in `normalizePack()`; add pack-level overrides in `patientOverrides`.
- Add `gameState` slice `clinical` and action `SET_CLINICAL_STATE`, initialized in both the constructor and `INITIALIZE_GAME`, so the existing tour snapshot/restore captures it.
- `clinical-records.js`: normalize each patient's vitals into data with a timestamped history; read BP/HR/temp from config, then fall back to the static vitals in patient HTML. Add a medication administration ledger recording patient, stable `drugId`, dose, route, time, and status, including fixture history from before the shift.
- Add structured optional `metadata.drugId`, `dose`, `route`, mapped from existing task names by an alias catalog when old content lacks them. Store time as shift-relative minutes for historical comparisons across midnight, while displaying military HHMM.
- New terminal statuses `held` (held medication) and `closed` (transferred/discharged or other closed work), plus informational entries that are not scored. Update `processTasks`, context menus, badges, delegation, doctor-order carryover, scoring, and `debrief.js` classification together.
- `shift-features.js` creates and mounts idempotent tasks from relative offsets, records completion hooks, and subscribes to `currentTime`. This avoids duplicating authored tasks per day/night shift.

**Gameplay / quiz**
- Introduce a composable challenge: `metadata.quizSequence` describes ordered steps before the task's existing challenge. Each step can be choice, SATA, match, numeric, sequence, or hotspot. Every required step must pass before the task enters a slot.
- Generic rules in config match tasks by `drugId`, type, unit, or `metadata.kind` and append steps, so existing HTML tasks are covered without editing every patient.
- Keep the existing single-challenge behavior for tasks with no extra steps. Register the new kinds in the registry and Test spawn.
- Disable automatic generation in the How to play tour, the blank test pack, and unrelated skill-practice packs. Dedicated practice packs opt in explicitly.
- Foundation flags default to enabling only what each completed step has shipped; later steps turn on their own flag.

**Acceptance**
- AUTO: a patient with vitals only in HTML and one with config vitals both produce the same normalized record; mid-shift admits and ER arrivals initialize once; new pack fields survive `normalizePack()`; a two-step sequence plus the original challenge fails closed if any step fails.
- AUTO: run existing `scripts/verify-shift-kind.mjs`, `verify-iv.mjs`, `verify-e11.mjs`, and `verify-e13.mjs`; a tour save/restore retains the clinical state.
- HUMAN_REQUIRED is not needed unless the browser shows duplicate task tiles.

### E14.M2 — Step 2: Task unlock by shift progress

**Source:** Foundation. **Depends on:** Step 1.

**What exists**
- `availability-windows.js` provides shift-anchored comparisons (`minutesFromShiftAnchor`, `getShiftAnchor`) that work across midnight. `GameConfig.admission.windows` already schedules admissions by a fraction of the shift.
- Medication tasks open early (`medEarlyMins`), and `patients.js` reveals task tiles from their schedule.

**Files**
- `game/assets/js/availability-windows.js`, `task-system.js`, `patients.js`, `shift-features.js`, `app.js`, `slot-system.js`, `delegation.js`, `game-config.js`, `game/assets/css/declarative-tasks.css`.

**Data / config**
- Add `metadata.unlockAtProgress` (0–1) and convert it to an absolute shift-relative unlock offset when the task is created. Add optional `metadata.hideUntilUnlock`.
- Compute progress as elapsed shift minutes / actual shift minutes, honoring `?shift-duration=`, day/night changes, and pauses.

**Gameplay / quiz**
- A progress-locked task cannot be performed, slotted, or delegated before its unlock point, including through the early medication window or timer `taskSystemRevealRule()` CSS.
- Hidden tasks do not appear in hour tabs, right rail, badges, or shift log before unlocking. At the unlock point they activate once and are then treated as normal tasks.
- Decide per task whether a patient admitted after the threshold gets the task immediately; the default is yes if time remains.

**Acceptance**
- AUTO: for a 720-minute shift starting at 1900, a 0.75 task unlocks at 0400; for a 0700 start, at 1600. Check the minute before and the unlock minute.
- AUTO: a shorter shift, a paused clock, and a mid-shift admission behave correctly; existing medication windows still open early.

### E14.M3 — Step 3: Generic first-time quiz mini-game gating (foundation for quiz mini games)

**Source:** Backlog #17. **Depends on:** Steps 1–2.

**What exists**
- `challenges/challenge-gate.js` pauses the timer and prevents slotting after a failure. `finishAttempt()` supports retry in the modal; `modal.js` supports `persistent: true`.
- `bed-prep` is a win-to-complete mini game. Library entries such as `neuro-checks` still point to another skill's game (ICP).

**Files**
- Create `game/assets/js/challenges/shared/first-time-mini-games.js`.
- Touch `challenges/challenge-gate.js`, `modal.js`, `game-config.js`, `game-state.js`, `task-system.js`, `app.js`, `delegation.js`, `slot-system.js`, `scoring.js`, `challenges/registry.js`, `challenges/test-spawn.js`.

**Data / config**
- Add `GameConfig.firstTimeMiniGames`: `{ id, match, units?, requiredOnFirstAppearance: true, persistence: 'profile' | 'shift', completion: 'task' | 'slot', repeatMode }`.
- Proposed default: the first completion is remembered across shifts under a versioned localStorage key, per mini game. If storage is unavailable, fall back to the current shift. A quiz rule can override this to per-shift.
- Store pending gate state in `clinical`, including the task it belongs to.

**Gameplay / quiz**
- The first time a quiz that contains a registered mini game appears, open the mini game inside that quiz and require the player to finish it. Cancel, Escape, and backdrop close cannot dismiss a required first attempt; wrong answers allow retry. A game-over or teardown still cleans up and releases the pause.
- If a mini game itself performs the clinical task (for example a GCS check), finishing it completes that task once, either immediately or by starting its single slot, as configured. It must not require the player to perform the task again.
- Later appearances use `repeatMode`: a short single question, or the same mini game with the normal optional cancel. Never require repeating the whole first-time tutorial.
- Only a real completion marks the first appearance done. The existing cheat remains recorded by `recordCheatUsed()`; a cheated attempt does not silently count as a clean first completion.
- Delegation cannot bypass a pending required mini game.

**Acceptance**
- AUTO: first appearance requires completion; closing attempts leave the task incomplete; finishing completes the linked task exactly once; second appearance uses `repeatMode`.
- AUTO: tour mode does not write profile progress; unavailable storage falls back; shift end releases pause sources.

### E14.M4 — Step 4: Random wait-event framework

**Source:** Foundation. **Depends on:** Step 1.

**What exists**
- `nurse-alerts.js` and `dynamic-tasks.js` spawn game-time events with cadence and caps. `dynamic-tasks.js` supports `patientScope: 'unit'`.
- `slot-constraints.js` supports `blocksWith` and exclusive rules; `admission-system.js` retries the skin-check partner after a delay.

**Files**
- Create `game/assets/js/wait-events.js`.
- Touch `game-config.js`, `game-state.js`, `app.js`, `task-system.js`, `slot-system.js`, `slot-constraints.js`, `dynamic-tasks.js`, `shell-chrome.js`, `delegation.js`, `test-mode.js`, `scoring.js`, `debrief.js`.

**Data / config**
- Add `GameConfig.waitEvents`: `{ id, title, match, units, chance, durationMins, mode: 'wait' | 'task' | 'either', maxPerShift, cooldownMins }`, plus global caps and a seeded RNG for tests.
- Store active blockers in `clinical.waitEvents` with the blocked task id, blocker task id, and end time.

**Gameplay / quiz**
- Check for an event at the start of `app.js` → `handleTaskAction()`, before any task result is generated (Accucheck currently rolls its result when Perform starts).
- **Wait:** the original task stays blocked for the configured game minutes while the clock continues; the player can care for other patients.
- **Task:** create a timed resolution task and start it in a slot; completing it clears the blocker. Whichever mode is chosen, the original task remains blocked until the event ends.
- Roll at most once per original task, so repeated clicks neither stack events nor reroll. Extend the original task's expiration by the delay only as needed to preserve a fair window, and keep the original due time for the debrief.
- Do not pause the shift clock for waiting. The Test flask can force an event.

**Acceptance**
- AUTO: both modes block the dependent task for exactly the configured duration and no queued or delegated path bypasses them.
- AUTO: midnight crossing, pause, cooldown, caps, and a resolved event restore the original task once.

### E14.M5 — Step 5: Med-name quiz prompts never reveal the answer

**Source:** Backlog #11. **Depends on:** Step 1.

**What exists**
- `challenges/skills/med-identity/challenge.js` builds the question from one name in `buildMedIdentityPrompt()`, but `renderMedIdentityHtml()` also prints the full original task name as **Medication task:**. A task named with both generic and brand names therefore reveals the answer.
- `taskPresentsBrand()` asks for the generic only when the task shows a brand and no generic; otherwise it asks for the brand.

**Files**
- `game/assets/js/challenges/skills/med-identity/config.js`, `challenges/skills/med-identity/challenge.js`, `challenges/challenge-gate.js`, `challenges/skills/skill-mcq/challenge.js`, `challenges/skills/skill-mcq/config.js`, `challenges/skills/skill-mcq/banks/*` (any med-name questions), `media-placeholders.js`, `scoring.js` only if feedback data needs a separate field.

**Data / config**
- Add optional structured medication fields so the pair can resolve from `metadata.drugId` as well as the task name.
- Add a pure validator that collects every generic alias or every brand alias, depending on direction, and checks the rendered prompt.

**Gameplay / quiz**
- When asking **What is the generic name for X?**, X and the rest of the prompt show only the brand. When asking **What is the brand name for X?**, they show only the generic.
- Remove or replace the **Medication task:** line with the same single name plus dose/route. Also check titles, instructions, media captions, alt text, and visible accessibility labels in the quiz.
- Apply the same rule to other quizzes that ask for a generic or brand name. Keep the existing SATA behavior for drugs with several brands.
- The patient's chart itself does not need to change, and teaching feedback after submission may show both names. The existing explicit Cheat action remains available and counted.
- If the assembled prompt still contains the requested answer, rebuild it from the canonical pair rather than displaying the leaking text.

**Acceptance**
- AUTO: for every `medIdentityPairs` entry, test generic-only, brand-only, and combined task names in both directions, including aliases and trademark symbols; the pre-answer prompt contains only the name appropriate to that direction.
- AUTO: feedback after an answer can still explain the pair.

## E15 — Admissions, labs, and patient review

### E15.M1 — Step 6: Pick the admitting doctor and view diagnosis-based lab panels

**Source:** Backlog #22. **Depends on:** Step 1.

**What exists**
- Admissions: `admission-system.js` handles Call admitting, retries, and MD callbacks. `challenges/skills/admission/challenge.js` has the `callAdmitting` quiz, which currently names only the consult service.
- `critical-labs.js` and `GameConfig.criticalLabs` describe individual critical results; there is no general BMP/CBC panel.

**Files**
- Create `game/assets/js/lab-panels.js` and `game/assets/js/clinical-data/lab-profiles.js`.
- Touch `admission-system.js`, `challenges/skills/admission/challenge.js`, `critical-labs.js`, `patients.js`, `game-config.js`, `game-state.js`, `app.js`, `dynamic-tasks.js`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.providers`: a short list of fictional doctors. Give each admission profile and a deterministic default an `admittingDoctorId`; record it in that patient's admission/report information.
- Add lab profiles keyed by diagnosis substring, with a normal-range default. Each value stores value, unit, reference range (configurable), flag, and collection time.
- BMP: sodium, potassium, chloride, bicarbonate, BUN, creatinine, glucose, and calcium. CBC: WBC, hemoglobin, hematocrit, platelets. Add diagnosis-specific tests where needed (for example troponin).
- Example patterns: pneumonia → elevated WBC; bleeding → low hemoglobin/hematocrit; kidney injury → elevated BUN/creatinine and possibly potassium. Author fixed fixtures and let pack `patientOverrides[].labs` replace them.
- Make critical-lab incidents update the same panel so the panel, critical call, and quizzes agree.

**Gameplay / quiz**
- Before calling, the player picks the admitting doctor from a list. The doctor is discoverable in the patient's admission information; the picker itself does not mark the answer.
- Correct choice → continue to the existing SBAR/order quiz and callback flow.
- Wrong choice → the call is not placed to the correct doctor; close the attempt and allow another try after a short configured delay (proposed 10 game minutes), extending the call window so the patient can still be called. Do not reveal the answer before the retry.
- Add a collapsible **Labs** panel to every patient, rendering from state. Apply case-specific overrides when later steps author specific cases.
- Make the doctor-selection quiz available to all call-admitting tasks and recalls.

**Acceptance**
- AUTO: every normal-shift patient gets at least BMP and CBC; diagnosis fixtures flag the expected values; unknown diagnoses use the default panel.
- AUTO: a wrong doctor creates no callback and blocks immediate retry; after the delay the correct doctor starts exactly one callback flow.

### E15.M2 — Step 7: Start-of-shift “Review/Think thru labs” task

**Source:** Backlog #8. **Depends on:** Steps 1 and 6.

**What exists**
- `GameConfig.criticalLabs` already has the `k-high` incident (6.8 mEq/L), a STAT ECG, holding potassium supplements, and insulin with dextrose.
- `skill-mcq` has a `critical-labs` bank and supports choice, SATA, and match questions.

**Files**
- Create `game/assets/js/challenges/skills/skill-mcq/banks/review-labs.js`.
- Touch `shift-features.js`, `patients.js`, `game-config.js`, `challenges/skills/skill-mcq/config.js`, `lab-panels.js`, `game/events/skills/library.json` (optional practice entry).

**Data / config**
- Add `GameConfig.shiftReviews.labs`: task name **Review/Think thru labs**, offset 0, type `assessment`, duration and expiration configurable.
- Questions reference lab keys and diagnosis tags. One question set covers high potassium: which medication interventions apply (for example calcium for cardiac membrane protection, insulin with glucose, and potassium-removal measures) and what to assess on the rhythm (for example peaked T waves and QRS widening).

**Gameplay / quiz**
- Create the task for each patient at the beginning of the shift. Clicking Perform opens that patient's labs and the lab questions.
- Ask about the patient's actual abnormalities when possible, with a general question only when the panel is normal. Questions must not contradict that patient's lab values.
- Keep workload manageable: propose 2 questions per patient, and for high-census units use one short review per patient or a capped set; if a cap is used, always include patients with critical abnormalities.
- Mid-shift admits and ER arrivals get the review when they join the census.
- Reviewing labs does not itself administer treatment.

**Acceptance**
- AUTO: every starting patient has one **Review/Think thru labs** task active at shift start on day and night shifts; no duplicate appears after restore.
- AUTO: a high-potassium patient receives the intervention and rhythm questions; a normal-potassium patient is not told that their potassium is high.
- HUMAN_REQUIRED: Weng reviews the lab question banks and flags.

### E15.M3 — Step 8: Late-shift “Review/Think thru progress notes” anatomy task

**Source:** Backlog #9. **Depends on:** Steps 1 and 2.

**What exists**
- Patient charts have past history (`past-hx-timeline.js`), but no structured progress-note review. `skill-mcq` supports image and match questions.

**Files**
- Create `game/assets/js/challenges/skills/skill-mcq/banks/review-progress-notes.js` and `game/assets/js/clinical-data/progress-notes.js`.
- Touch `shift-features.js`, `patients.js`, `game-config.js`, `challenges/skills/skill-mcq/config.js`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.shiftReviews.progressNotes`: task name **Review/Think thru progress notes**, `unlockAtProgress: 0.75`, expire at shift end.
- Map diagnoses to a short fictional progress note and anatomy questions. Examples: cardiac diagnoses → heart valves and blood-flow order; pneumonia/COPD → lung lobes and auscultation locations; stroke → affected brain region at a basic level; hip replacement → relevant joint.
- Provide a general anatomy fallback for diagnoses without a mapping.

**Gameplay / quiz**
- Nothing about this task is shown before 75% of the shift. At 75%, it unlocks for current patients.
- Clicking the task shows the progress note and then an anatomy question tied to that patient's diagnosis.
- If a patient arrives after 75%, create the task immediately when there is enough time left; otherwise skip it without penalty.
- Use the same workload cap approach as the labs review.

**Acceptance**
- AUTO: the task is absent at 74.9% and present at 75% for day, night, and shortened shifts.
- AUTO: every mapped diagnosis selects only its own anatomy questions; unmapped diagnoses get the fallback.

### E15.M4 — Step 9: Random blood pressure recall

**Source:** Backlog #1. **Depends on:** Steps 1 and 2.

**What exists**
- Patient panels show a static BP from `patientConfigs.vitals` or patient HTML. Admission has a generic BP quiz, but no recall question about a specific patient's recorded BP.

**Files**
- Create `game/assets/js/bp-recall.js` and `game/assets/js/challenges/skills/bp-recall/` (`config.js`, `challenge.js`).
- Touch `clinical-records.js`, `patients.js`, `game-config.js`, `app.js`, `challenges/challenge-gate.js`, `challenges/registry.js`, `challenges/test-spawn.js`, `scoring.js`, `debrief.js`.

**Data / config**
- Add `GameConfig.bpRecall`: first possible time after an initial report period, minimum gap between questions, maximum per shift (proposed 2–3), and typed or multiple-choice mode.
- Store the asked reading as a snapshot: patient id, BP, recording time.

**Gameplay / quiz**
- At shift start, show a short initial vitals/report view and tell the player to note BP on their brainsheet.
- Later, at a random game time, ask for the named patient's BP at a stated time. Never include the answer in the prompt.
- To make recall meaningful, collapse the patient vitals display after the initial report, while leaving a BP recheck action available. **Open question:** whether hiding the chart BP is acceptable; the fallback is to leave the chart as is and only hide BP inside the quiz.
- If a medication-safety check needs BP, the player can still recheck it through a vitals task. Rechecking records a new reading.
- Queue the recall if another challenge is open. Wrong answers are recorded in the debrief. Skip patients who have left the census or have no BP.

**Acceptance**
- AUTO: questions use the stored reading and identify the time; no patient without BP is selected; the per-shift cap holds.
- AUTO: the quiz waits while another challenge is active and never runs during the tour.

## E16 — Medications, procedures, and IVs

### E16.M1 — Step 10: Hold medications and check administration parameters

**Source:** Backlog #2. **Depends on:** Steps 1 and 6.

**What exists**
- The `med` processor in `task-system.js` offers only **Administer Medication** and **Medication Details**. `app.js` → `setupTaskContextMenus()` and `handleTaskAction()` handle the actual actions; `performMedicationTask()` runs the challenge and then requests a slot.
- Admission profiles already contain per-patient `bpTarget` values, but medications have no hold parameters.

**Files**
- Create `game/assets/js/medication-safety.js`.
- Touch `task-system.js`, `app.js`, `game-config.js`, `game-state.js`, `patients.js`, `slot-system.js`, `delegation.js`, `doctor-orders.js`, `scoring.js`, `debrief.js`, `game/assets/css/declarative-tasks.css`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.medicationSafety.drugs`: alias list plus optional ordered parameters, for example hold an antihypertensive below its systolic BP limit or hold a rate-control drug below its heart-rate limit. Lab rules can hold potassium supplements in hyperkalemia.
- Each order may override defaults with `metadata.holdParameters`. Use order-specific thresholds shown on the medication order; do not hard-code one universal threshold for all drugs.
- Seed at least some existing patients with antihypertensive medications (for example lisinopril, already in the med-identity list) through pack-specific generated orders, mixing safe and unsafe vitals.
- Add `HOLD_MEDICATION` and `UNHOLD_MEDICATION` actions.

**Gameplay / quiz**
- Every actual medication task gets **Hold Medication**, with a reason. Accucheck glucose checks that are stored as `med` tasks are assessments and do not need a hold action.
- A held med shows a hold icon and accessible label on its existing tile, with no layout change. Holding is allowed while the med is active or before activation; if it is already in a slot or queued, remove it from that slot/queue first and release the slot.
- Held meds do not expire as missed doses and are not carried over as new administrations. The player may undo a hold before the window ends.
- Before administration, the player sees the order's parameters in details and answers a short check when a parameter applies: current reading, then give or hold. Choosing hold there holds the med.
- If the player gives a med that should be held, record one medication error in `clinical`, `scoring.js`, and the debrief. Recheck the latest vitals when a queued dose actually starts. Do not block the unsafe action entirely, because the player needs to be able to make and learn from that error.
- Holding a med that was safe to give is recorded as a review note rather than an automatic error, unless an authored case defines it as unsafe.

**Acceptance**
- AUTO: any medication can be held; the icon appears and disappears on undo; a held med is not scored as missed or carried over.
- AUTO: giving below the ordered BP parameter records exactly one error; giving within parameters records none; correct holding records none.
- AUTO: other medication tiles keep their current layout.

### E16.M2 — Step 11: Accucheck before Solu-Medrol

**Source:** Backlog #3. **Depends on:** Steps 1 and 10.

**What exists**
- Accucheck logic is in `challenges/skills/accucheck/challenge.js`; `applyFingerStickResult()` currently runs at the beginning of Perform.
- No Solu-Medrol or methylprednisolone task was found in the current content.

**Files**
- `medication-safety.js`, `shift-features.js`, `challenges/skills/accucheck/challenge.js`, `challenges/skills/med-identity/config.js`, `app.js`, `task-system.js`, `game-config.js`, selected packs such as `game/events/scenarios/medsurg-5.json` or `subacute-5.json`.

**Data / config**
- Add the drug `methylprednisolone` (Solu-Medrol) to the alias catalog and med-identity pairs.
- Add a prerequisite rule: each Solu-Medrol dose requires a completed Accucheck for the same patient within a configurable recent window.
- Seed Solu-Medrol orders in at least one normal unit pack, with and without diabetes in the patient's history.

**Gameplay / quiz**
- On creating a Solu-Medrol dose, also create a linked **Accucheck before Solu-Medrol** task unless a recent completed check already satisfies the rule.
- The medication task cannot start until that check is complete. Clinical reason shown in feedback: corticosteroids can raise blood glucose.
- Record the completed glucose result and time. If the result is critically high or low, use the existing critical/hypoglycemia handling and ask whether to proceed, hold, or notify the provider; do not invent an automatic steroid hold threshold.
- Store the reading when the Accucheck slot completes so a check that was only started does not unlock the dose.
- A held Solu-Medrol dose closes or cancels its linked check if that check is no longer needed.

**Acceptance**
- AUTO: Solu-Medrol is blocked before a completed Accucheck and allowed afterward.
- AUTO: another patient's Accucheck, an unfinished check, or a stale check does not satisfy it; a recent valid check is reused without duplicating work.

### E16.M3 — Step 12: Zosyn task question

**Source:** Backlog #5. **Depends on:** Step 1.

**What exists**
- No Zosyn or piperacillin-tazobactam task currently exists. IVPB tasks are detected by `isIvpbTask()` and routed to `challenges/skills/ivpb-hang/`.

**Files**
- Create question content in `game/assets/js/challenges/skills/clinical-sequence/config.js`.
- Touch `medication-safety.js` (drug alias catalog), `shift-features.js`, `challenges/challenge-gate.js`, `challenges/skills/med-identity/config.js`, `game/events/scenarios/medsurg-5.json`, `game/events/scenarios/subacute-5.json`, and optionally an ICU or ER pack.

**Data / config**
- Add a `piperacillin-tazobactam` alias entry covering Zosyn and the generic name.
- Add a conditional rule matching only tasks involving that drug.
- Seed Zosyn tasks in at least two unit packs so the question can actually occur.

**Gameplay / quiz**
- When the player performs a Zosyn task, the quiz includes a question whose correct answer is to shake/mix the powder first during preparation, before continuing with the IVPB sequence or medication quiz.
- Wording for the question should refer to the powdered form used for preparation. Ask Weng to confirm the exact preparation wording against the product or facility instructions.
- Ceftriaxone, vancomycin, and every other non-Zosyn task never receive this question. It is not added to general random quiz pools.
- Apply the matcher to authored, injected, and carried-over tasks.

**Acceptance**
- AUTO: brand and generic Zosyn tasks include the shaking question, whether or not they are IVPB.
- AUTO: other IV antibiotics and unrelated tasks never include it.

### E16.M4 — Step 13: B. Braun DUPLEX® dual-chamber IVPB question

**Source:** Backlog #6. **Depends on:** Step 1.

**What exists**
- `challenges/skills/ivpb-hang/config.js` and `challenge.js` implement the IVPB hanging sequence. There is no clickable IV bag graphic.

**Files**
- Create inline SVG rendering in `game/assets/js/challenges/skills/ivpb-hang/`.
- Touch `challenges/skills/ivpb-hang/config.js`, `ivpb-hang/challenge.js`, `challenges/challenge-gate.js`, `iv-system.js`, `game-config.js`.

**Data / config**
- Add `duplex` to `ivpbHangChallengeConfig`: product name **B. Braun DUPLEX® dual-chamber IVPB bag**, two target hotspot coordinates, and distractor areas.
- Add `metadata.ivBagType: 'braun-duplex'`. For generic IVPB tasks, present the DUPLEX item as the IV piggyback question described by Weng.

**Gameplay / quiz**
- Add this question to IV piggyback quizzes. The prompt must name the product, for example: "You are preparing a B. Braun DUPLEX® dual-chamber IVPB bag. Click the two spots to break the inner seal."
- Show a simple SVG of two chambers. Clicking each of the two correct spots marks that part of the inner seal as broken; after both, show the chambers joined. A wrong spot gives feedback and does not break the seal.
- Support keyboard activation with accessible buttons positioned over the diagram, without labels that unnecessarily give away the answer.
- After completing the seal step, continue to the existing hanging sequence.
- Weng should verify the drawing and the two locations against the actual B. Braun product before release.

**Acceptance**
- AUTO: every IVPB quiz that includes this item names **B. Braun DUPLEX® dual-chamber IVPB bag**; selecting only one correct spot does not pass; two correct spots pass; a wrong spot does not.
- AUTO: non-IVPB medication quizzes do not show it.
- HUMAN_REQUIRED: Weng checks the visual against the real bag.

### E16.M5 — Step 14: Morphine Carpuject quiz for fast palliative doses

**Source:** Backlog #4. **Depends on:** Steps 1 and 10.

**What exists**
- Morphine appears in several patients and in `skill-mcq` banks; there is no Carpuject-specific quiz.

**Files**
- Create `game/assets/js/challenges/skills/carpuject/` (`config.js`, `challenge.js`) or add a sequence to `clinical-sequence`.
- Touch `medication-safety.js`, `shift-features.js`, `challenges/challenge-gate.js`, `challenges/registry.js`, `challenges/test-spawn.js`, `game/events/skills/library.json`, and one or more scenario packs.

**Data / config**
- Add a palliative patient context and a morphine Carpuject order, with ordered dose, available cartridge concentration, route, and code status authored per case.
- Seed at least one fictional palliative patient order in a normal unit pack and add an optional skill-library practice entry.

**Gameplay / quiz**
- The quiz presents a palliative patient who needs a rapid comfort dose from a morphine Carpuject.
- Ask the player to verify the order and cartridge, calculate the volume from the supplied concentration (volume = ordered dose ÷ concentration), assemble/prepare the device in the correct order, and reassess comfort and breathing afterward.
- Include patient identification and the two-person controlled-substance waste process only if Weng confirms it for this device.
- Use the device assembly steps supplied or approved by Weng; do not invent a device-specific sequence or a standard palliative dose.
- The quiz appears only for tasks tagged `metadata.device: 'carpuject'`, not for every morphine drip or PCA task.

**Acceptance**
- AUTO: a Carpuject task opens this quiz and calculates volume from its own order data; other morphine tasks keep their existing quizzes.
- HUMAN_REQUIRED: Weng verifies Carpuject preparation steps, doses, and concentrations.

### E16.M6 — Step 15: NPO quiz for patients with procedures

**Source:** Backlog #21. **Depends on:** Step 1.

**What exists**
- `doctor-orders.js` → `maybeInjectSuddenProcedure()` injects at most one procedure per game from `GameConfig.doctorOrders.procedures.byDiagnosis`. The current catalog is cardiac catheterization, bronchoscopy, and ERCP.
- For a tomorrow procedure, the code always creates **Inform patient NPO after midnight** and **Write whiteboard NPO after midnight and inform CNA**. The existing admission NPO quiz covers a different situation (waiting for a diet order).

**Files**
- `doctor-orders.js`, `game-config.js`, `shift-features.js`, `challenges/challenge-gate.js`, `challenges/skills/clinical-sequence/config.js`, `patients.js`, `task-system.js`.

**Data / config**
- Create a shared `GameConfig.procedures.catalog` with `id`, `name`, `requiresNpo`, optional sedation/preparation notes, and `requiresConsent`.
- Include the user's example **CT abdomen and pelvis without contrast → NOT NPO**. Add other procedures only as rows marked for Weng to verify, including the existing catalog and, if desired, KUB from the earlier notes.
- Allow patients to have authored procedures at shift start through `patient.procedures` / `patientOverrides[].procedures`, and add procedures injected later through doctor orders.
- Allow a general pool for non-NPO imaging so that a range of patients can receive it.

**Gameplay / quiz**
- If a patient has **any** procedure, create one NPO quiz task for that patient. The quiz goes through **all procedures** in the catalog and asks, for each one: **NPO or not NPO?** This follows Weng's instruction that any procedure means the player is quizzed on all procedures.
- Show the patient's own procedure in a shuffled order among the others. Do not display each procedure's answer on the chart before the quiz.
- Trigger from both initial authored procedures and later injected or carried-over procedures. Only one full NPO quiz per patient per shift, unless the catalog gains procedures during that shift.
- Generate NPO preparation tasks only when that procedure requires NPO. For CT abdomen and pelvis without contrast, do not create NPO instructions; optionally create a neutral preparation task.
- Keep the existing limit of one sudden injected procedure per game; authored procedures at shift start are separate and trigger the quiz as well.
- Independent NPO for other reasons is handled by an explicit patient order, which should not be overridden by this quiz.

**Acceptance**
- AUTO: a patient with no procedure gets no NPO quiz.
- AUTO: a patient with one procedure, including a non-NPO CT, gets a quiz covering every catalog procedure.
- AUTO: CT abdomen and pelvis without contrast is graded **not NPO** and creates no NPO information or whiteboard task.
- AUTO: update `scripts/verify-e11.mjs` expectations for procedure-specific preparation.

### E16.M7 — Step 16: IV tubing change dates, ECG axis and leads, and fever management

**Source:** Backlog #24. **Depends on:** Steps 1, 6, and 10.

**What exists**
- `iv-system.js` stores IV lines on patients; `iv-replace` already asks about an expired tubing date sticker. Lines do not store a tubing change date.
- `skill-mcq` has `ecg-basics` and `ekg-12-lead` banks. Fever appears in patient data (for example Maria, 100.8°F), but there is no cumulative dose check.

**Files**
- Touch `iv-system.js`, `challenges/skills/iv-replace/config.js`, `iv-replace/challenge.js`, `challenges/skills/ivpb-hang/config.js`, `ivpb-hang/challenge.js`, `challenges/skills/skill-mcq/banks/ecg-basics.js`, `challenges/skills/skill-mcq/config.js`, `clinical-records.js`, `medication-safety.js`, `shift-features.js`, `game-config.js`, `app.js`.

**Data / config**
- **IV tubing:** add `GameConfig.iv.tubingPolicies`, with selectable policies and per-infusion intervals of 1 day or 4 days. Store tubing installed time and change-due time on each IV line as shift-relative minutes, plus a simulated calendar day.
- **ECG:** add match questions for axis (normal, left, right from leads I and aVF) and lead groups to coronary regions (for example inferior II, III, aVF, commonly RCA; anterior V1–V4, commonly LAD; lateral I, aVL, V5–V6, commonly circumflex). Mark coronary mapping as approximate.
- **Fever:** add an antipyretic order with PRN interval, temperature threshold, dose, and maximum dose in a rolling 24 hours. Add prior-24-hour fixture doses to the medication ledger.

**Gameplay / quiz**
- **IV tubing:** whenever the player hangs a bag, show when the tubing was started, the applicable 1-day or 4-day interval, and the change date. Show which policy the scenario uses and state that policy varies by facility. Ask whether to keep or replace tubing; replacing it resets the date only after completion.
- **ECG:** add the questions to Tele and other relevant ECG review tasks, and to the skill library.
- **Fever:** create a fever task when a patient's temperature meets the scenario threshold. Show the MAR with the last dose time and all doses in the previous 24 hours, including combination products containing the same ingredient. The player decides to give the ordered dose, wait because it is not yet due, or hold and notify because the 24-hour limit would be exceeded. Use order-specific maximums; limits can be lower for some patients.
- Giving too early or above the limit records a medication error.

**Acceptance**
- AUTO: hanging both primary and IVPB bags displays tubing dates; expired 1-day and 4-day tubing is detected across midnight; changing policy changes the displayed date.
- AUTO: ECG match questions grade correctly.
- AUTO: fever cases cover due and within limit, not yet due, and over the rolling 24-hour limit; doses exactly at the boundary follow a documented rule.

## E17 — Recurring care, interruptions, and scoring

### E17.M1 — Step 17: Oral care every 4 hours, with the second round done by RT

**Source:** Backlog #10. **Depends on:** Steps 1 and 2.

**What exists**
- `GameConfig.careSchedules` and `patients.js` → `buildCareScheduleTasks()` / `mountCareScheduleTasks()` already generate recurring care such as Q2H turns and Q4H sepsis screens.
- There is no oral-care schedule today.

**Files**
- `game-config.js`, `patients.js`, `shift-features.js`, `task-system.js`, `scoring.js`, `debrief.js`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.careSchedules.oralCareQ4h`: interval 240 minutes, aligned to shift start like existing schedules, with a rule that round index 1 (the **second** round) is performed by RT.
- Enable it by default for patients in normal shifts, with pack and patient opt-out. Confirm the patient scope with Weng, especially for large subacute censuses.

**Gameplay / quiz**
- Generate oral care every 4 hours. For a default night shift: 1900 RN, 2300 RT, 0300 RN. For a day shift: 0700 RN, 1100 RT, 1500 RN. The round is not repeated at the shift's end.
- The second round displays a note: **"Note: Respiratory therapy (RT) does this round of oral care."** It is informational, takes no slot, and cannot become overdue or reduce the score.
- The RN rounds are normal assessment tasks.
- For a mid-shift admission, keep the same shift-wide round numbering and create only remaining rounds, so the second round stays the RT round.
- Use an informational note rather than a completed RN task, so the RT round also gives no completion points.

**Acceptance**
- AUTO: day and night shifts produce Q4H oral care; only the second round is assigned to RT and shows the note.
- AUTO: the RT round never causes an overdue or missed-task penalty; a missed RN round does.

### E17.M2 — Step 18: Hidden Duty Tasks

**Source:** Backlog #7. **Depends on:** Steps 1, 16, and 17.

**What exists**
- Right rail accordions exist in `right-menu.js`; patient panels have collapsible sections. `scoring.js` → `recordCheatUsed()` already counts cheats.
- IV lines, wound-care tasks (Marcos), tube feeds (Arthur), and trach/suction patients in subacute provide sources for duties.

**Files**
- Create `game/assets/js/duty-tasks.js`.
- Touch `game-config.js`, `game-state.js`, `patients.js`, `task-system.js`, `right-menu.js`, `iv-system.js`, `app.js`, `scoring.js`, `debrief.js`, `doctor-orders.js`, `delegation.js`, `shell-chrome.js`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.dutyTasks` with recurring duty definitions: night G-tube supply changes, night suction supply changes, wound care, and IV tubing changes. Each has eligibility (patient devices/conditions), interval, shift kind, clue source, and quiz bank.
- Store hidden duties in `clinical.duties` before discovery, rather than mounting normal task tiles, so other UI cannot reveal them.

**Gameplay / quiz**
- Show a **Duty Tasks** accordion with only the number of outstanding duties. The player finds clues by opening patient chart sections such as devices, wounds, orders, report, and IV tubing.
- Add a neutral **Log a duty** action: the player chooses the patient and the type of duty. A matching choice reveals that duty; a nonmatching choice gives no list of remaining duties. Alternatively, finding a relevant clue reveals the duty directly. Use both: relevant chart clues can reveal the duty, and the player can also log it from memory.
- Revealed content uses nested accordions: patient → duty category → current occurrence. Each occurrence opens its quiz before completion.
- Repeat each duty at its interval until shift end. Missed duties are penalized once and revealed in the debrief.
- Add a local **Cheat: reveal duties** control inside this accordion. It reveals the list and calls `recordCheatUsed()`. Do not add the dropped global cheat toggle or a new game-over cheat penalty.
- Deduplicate duties against authored tasks: if a scenario already lists the same duty, convert or skip one of them. For IV tubing, use the dates from Step 16.
- Exclude undiscovered duties from shift logs, toasts, hour tabs, right-rail alerts, and delegation until discovered.

**Acceptance**
- AUTO: normal view renders only a count and no hidden duty names anywhere in the UI; the reveal control counts one cheat.
- AUTO: night-only duties do not appear on day shifts; recurring duties repeat; each miss is penalized once.
- AUTO: discovered duties complete through their quizzes.

### E17.M3 — Step 19: Glucometer random events

**Source:** Backlog #20. **Depends on:** Steps 4 and 11.

**What exists**
- `isAccucheckTask()` detects Accuchecks, and `performMedicationTask()` rolls the finger-stick result before the challenge.

**Files**
- `wait-events.js`, `game-config.js`, `app.js`, `challenges/skills/accucheck/challenge.js`, `test-mode.js`, `dynamic-tasks.js`.

**Data / config**
- Register two wait events matching Accucheck tasks:
  - **Looking for glucometers** — 10 minutes.
  - **QA due glucometers** — 5 minutes.
- Use these titles consistently in logs, tiles, and toasts.

**Gameplay / quiz**
- On some Accuchecks, randomly trigger one of the two events. Cap occurrences so most checks proceed normally.
- The player either waits or performs the corresponding task: searching for a glucometer, or completing the glucometer QA check as a short task/quiz.
- The original Accucheck cannot produce a glucose result until the event ends. Keep the existing sliding-scale and critical-glucose behavior afterward.
- The linked Accucheck before Solu-Medrol also respects this delay, extending its dependent medication's availability only if configured; Solu-Medrol remains blocked until the Accucheck finishes.
- Do not add the other previously listed glucometer-realism ideas (shared-meter inventory, meter failures, extra supplies, different schedules) beyond these random delays.

**Acceptance**
- AUTO: forced events delay an Accucheck by 10 and 5 minutes respectively; no glucose result exists before the delay ends.
- AUTO: non-Accucheck tasks do not trigger these events; repeated clicks do not retrigger them.

### E17.M4 — Step 20: Chaotic shift events

**Source:** Backlog #16. **Depends on:** Steps 1, 4, 6, and 10.

**What exists**
- Chaos incident packs (`game/events/incidents/chaos-*.json`) and `dynamic-tasks.js` already spawn incidents. `nurse-alerts.js` handles call lights and bed alarms. `delegation.js` reads pack `staffing`.
- Daily weight is already a trivial doctor order. Critical-lab and admission calls already schedule delayed callbacks.

**Files**
- Create `game/assets/js/chaos-events.js` and incident data under `game/events/incidents/`.
- Touch `scenario-pack.js`, `event-drip.js`, `dynamic-tasks.js`, `delegation.js`, `critical-labs.js`, `admission-system.js`, `nurse-alerts.js`, `game-config.js`, `app.js`, `wait-events.js`, `test-mode.js`.

**Data / config**
- Add six event definitions to `GameConfig.chaosEvents`, with unit eligibility and a per-shift cap. Preserve existing per-unit incident fallback rules: `resolveIncidentPackUrl()` currently falls back to Med-Surg chaos only for Med-Surg.

**Gameplay / quiz**
- **Short staffed:** temporarily reduce available CNAs/CCTs and tell the player; some delegable care returns to the RN. Restore staffing afterward.
- **Missing patient:** the patient cannot be found; offer actions to search the unit, notify the charge nurse, and escalate per policy. Resolve after the appropriate search.
- **Missing bladder scanner:** a bladder-scan task is blocked; the player searches for the scanner or asks another unit, similar to wait events.
- **Screaming patient:** create an urgent assessment to check pain, safety, and needs and de-escalate.
- **Unresponsive doctors:** some critical-lab or admission calls receive no callback. The player calls again and, after a configured number of attempts, escalates to the charge nurse or covering provider. Critical situations must still have an escalation path.
- **Abnormal daily weights:** show previous and current weights; the player decides whether the change needs reporting, especially for heart-failure patients. Use configurable thresholds for Weng to verify.
- Spread events across the shift and avoid stacking several on the same patient.

**Acceptance**
- AUTO: each of the six events can be forced and resolves once.
- AUTO: short staffing restores aides; an unresponsive doctor eventually can be escalated; existing unit-specific incident packs still load.
- HUMAN_REQUIRED: play one shift to judge event frequency.

### E17.M5 — Step 21: Charge nurse reminders, charting frequency, and separate scores

**Source:** Backlog #25. **Depends on:** Steps 1, 2, 10, and 18.

**What exists**
- `GameConfig.shiftAssessment` creates one assessment and one charting task per patient; Emergency uses a visit note (`buildEdNoteTask()`).
- `scoring.js` keeps one total plus task, challenge, and satisfaction components. `debrief.js` shows the short Won/Lost screen and optional teaching debrief.

**Files**
- Create `game/assets/js/charting-system.js`.
- Touch `patients.js`, `game-config.js`, `right-menu.js`, `shell-chrome.js`, `scoring.js`, `game-state.js`, `debrief.js`, `dynamic-tasks.js`, `medication-safety.js`, `sound.js`.

**Data / config**
- Add `GameConfig.charting.rules`, ordered by specificity: ICU sepsis → Q2H; then unit defaults; then a general default. High-census subacute can keep shorter charting.
- Add `GameConfig.chargeNurse`: overdue threshold, cooldown, and message variants.
- Add `GameConfig.scoring.dimensions` for **patient safety** and **job safety / reputation**.
- Classify existing scoring reasons into these dimensions, defaulting unknown reasons explicitly and adding a test that new reasons are classified.

**Gameplay / quiz**
- Generate recurring charting tasks according to the matching rule, reusing the first assessment/chart pair rather than duplicating it. Keep Emergency visit notes.
- Add an **Outstanding charting** tracker to the right rail, listing patient, due time, and overdue state, with a jump to the patient.
- When the player falls behind, the charge nurse sends a message naming the oldest overdue visible tasks. Hidden undiscovered duties are mentioned only as a count, if at all.
- Maintain two separate scores. Patient safety: unsafe medications, missed critical care, missed safety duties. Job safety/reputation: lateness, incomplete charting, communication, and ignored charge-nurse reminders. A few events may affect both, but only by explicit config.
- Show both scores in the debrief with their main causes. Keep the existing total and Won/Lost bands unless Weng wants the end result to depend on the new scores; do not restore the removed live bottom status bar.

**Acceptance**
- AUTO: an ICU sepsis patient charts Q2H; the same diagnosis on Med-Surg uses the Med-Surg rule; Emergency keeps visit notes.
- AUTO: the tracker updates on completion; charge reminders respect cooldown.
- AUTO: an unsafe med changes patient safety, late charting changes reputation, and existing Won/Lost results remain reproducible.

## E18 — Quiz mini games, Code Blue, and ICU

### E18.M1 — Step 22: GCS and pain-control quiz mini games

**Source:** Backlog #17. **Depends on:** Steps 1, 3, 6, and 10.

**What exists**
- `library.json` → `neuro-checks` lists GCS as an alias and says practice uses ICP until a dedicated challenge exists.
- `pain-assessment` and `pca-pump` have MCQ banks; `GameConfig.dynamicTasks` can spawn **PRN pain medication**.

**Files**
- Create `game/assets/js/challenges/skills/gcs/config.js`, `gcs/challenge.js`, `game/assets/js/challenges/skills/pain-control/config.js`, `pain-control/challenge.js`, and `game/assets/js/pain-control.js`.
- Touch `challenges/shared/first-time-mini-games.js`, `challenges/challenge-gate.js`, `challenges/registry.js`, `challenges/test-spawn.js`, `game/events/skills/library.json`, `patients.js`, `shift-features.js`, `game-config.js`, `nurse-alerts.js`, `app.js`.

**Data / config**
- GCS data: eye opening 1–4, verbal 1–5, motor 1–6, total 3–15. Author several neutral findings cases.
- Pain data: ordered analgesic, controlled-substance flag, inventory count, PRN interval, respiratory status, and one-hour reassessment.
- Register both with `firstTimeMiniGames`. Update `neuro-checks` in `library.json` to use the dedicated GCS game.

**Gameplay / quiz**
- **GCS:** a neuro-check task or quiz opens a short GCS mini game. The player scores eye, verbal, and motor responses and calculates the total. Completing it completes the GCS check task.
- **Pain control:** assess pain → count narcotics with a second nurse and resolve any discrepancy by stopping and reporting → scan/verify patient and medication → give the dose → create a reassessment task due 1 hour after administration. Recheck pain, sedation, and respiratory rate at reassessment.
- If the PRN interval has not passed or the patient is unsafe to medicate, offer holding and notifying rather than giving.
- **Frequent requests:** designate one patient to ask for pain medication repeatedly throughout the shift. Each request is a short interaction: assess, give if allowed, or explain and offer non-drug comfort / notify the provider. These repeat requests use the shorter later-appearance flow after the first full mini game.
- Both mini games are mandatory the first time their quiz appears.

**Acceptance**
- AUTO: GCS totals are correct and the first GCS completion closes its task once.
- AUTO: pain control cannot give a controlled drug before the second-nurse count; a discrepancy stops administration; reassessment appears 60 minutes after the dose, including across midnight.
- AUTO: repeat requests outside the PRN window do not create an authorized dose.

### E18.M2 — Step 23: Code Blue previous steps, next two steps, and mental dose calculations

**Source:** Backlog #19. **Depends on:** Step 1.

**What exists**
- `challenges/emergencies/code-blue/config.js` contains shockable and nonshockable rhythm questions and existing drug-dose questions. `code-blue/challenge.js` supports choice and BLS ordering.
- `ivpb-hang` already asks for the next steps after a mid-sequence anchor (`nextStepsCount: 2`).

**Files**
- `game/assets/js/challenges/emergencies/code-blue/config.js`, `code-blue/challenge.js`, `challenges/challenge-gate.js`.

**Data / config**
- Add adult shockable (VF/pulseless VT) and nonshockable (asystole/PEA) sequences, with representative performed history.
- Add calculation fixtures with dose and concentration, easily computed mentally. Reuse existing dose content only after review against the current ACLS guidance.

**Gameplay / quiz**
- Each Code Blue includes a question about the steps already taken, **What are the next two steps?**, and a mental dose calculation without a calculator.
- Ask about previous steps either by asking which steps were already done or which came just before the current point. Keep the rhythm and history consistent within one code.
- Grade the next two steps as an ordered pair.
- Calculations: volume = dose ÷ concentration, or weight-based dose when the prompt supplies the order. Record each result in the debrief.
- Keep the timer paused during the challenge as today.

**Acceptance**
- AUTO: every generated checkpoint has previous steps and two following steps; shockable and nonshockable paths do not mix.
- AUTO: reversed steps fail; calculation answers match the supplied dose and concentration.
- HUMAN_REQUIRED: Weng reviews sequences and doses against current ACLS guidance.

### E18.M3 — Step 24: Targeted temperature management mini game in ICU

**Source:** Backlog #18. **Depends on:** Steps 1, 3, and 23.

**What exists**
- Only passing references to temperature management exist in some challenge text. The ICU pack is `game/events/scenarios/icu-2.json`, and ICU skill packs use `department: "icu"`.
- `skill-mcq` → `questionAllowedForUnit()` currently allows a question when the unit is unknown, so TTM needs a stricter unit check.

**Files**
- Create `game/assets/js/challenges/skills/targeted-temperature/config.js` and `challenge.js`, plus a dedicated ICU practice scenario and library entry.
- Touch `shift-features.js`, `challenges/challenge-gate.js`, `challenges/registry.js`, `challenges/test-spawn.js`, `challenges/shared/first-time-mini-games.js`, `game/events/scenarios/icu-2.json`, `game/events/skills/library.json`, `skill-focus.js`, `game-config.js`, `clinical-records.js`.

**Data / config**
- Add a fictional ICU patient order for targeted temperature management after cardiac arrest. Author a guaranteed TTM case for `icu-2` so the mini game is available in a normal ICU shift.
- Store the ordered target and stages entirely in the case data.

**Gameplay / quiz**
- Allow the mini game **only when `scenarioPack.department === 'icu'`**. Enforce this at task creation, challenge opening, Test spawn, and skill-library launch. Other units never receive it, even with a forced task.
- Play sequence: review the order and indications in the case → choose actions to start monitoring and reach the ordered temperature → respond to findings such as shivering or a temperature outside the ordered range → maintain the target → follow the ordered controlled rewarming and monitoring.
- Use a simple temperature display that changes with choices. Do not define universal target temperatures or drug doses; Weng should supply or verify the protocol.
- A successful ICU Code Blue may also create a TTM task if no TTM task exists yet for that patient; never create duplicates.

**Acceptance**
- AUTO: ICU creates and runs the TTM task; Med-Surg, Tele, ER, subacute, LTAC, and unknown units do not, including forced challenge attempts.
- AUTO: the ICU-only library entry launches an ICU pack.
- HUMAN_REQUIRED: Weng verifies the TTM protocol.

## E19 — Unit workflows, transfers, and specific cases

### E19.M1 — Step 25: Tele: compare the printed strip with the incoming SBAR

**Source:** Backlog #14. **Depends on:** Steps 1 and 6.

**What exists**
- Tele pack: `game/events/scenarios/tele-4.json`. `skill-mcq` has an `sbar` bank, and `challenges/skills/skill-mcq/banks/ecg-basics.js` builds rhythm-strip image questions. Rhythm strips are stored in `acls-rhythm-strips/`.

**Files**
- Create `game/assets/js/tele-handoff.js`.
- Touch `shift-features.js`, `scenario-pack.js`, `game/events/scenarios/tele-4.json`, `challenges/skills/skill-mcq/banks/ecg-basics.js`, `challenges/skills/clinical-sequence/config.js`, `challenges/challenge-gate.js`, `clinical-records.js`, `game-config.js`.

**Data / config**
- Add incoming SBAR data per Tele patient: reported rhythm and reported heart rate, plus a printed strip with the actual rhythm and heart rate.
- Store actual rate alongside each reused strip, or render a simple printed-strip SVG from the data so the displayed strip and answer always agree.

**Gameplay / quiz**
- At the start of a Tele shift, create a handoff task showing the incoming SBAR and the printed strip.
- The player marks whether rhythm and heart rate match and, if not, identifies the discrepancy and chooses to clarify with the outgoing nurse and assess the patient.
- Include both matching and mismatched cases, with at least one mismatch in a typical Tele shift. Also run for patients received later into Tele if an incoming SBAR exists.
- Keep this handoff specific to Tele, with an optional skill-practice entry.

**Acceptance**
- AUTO: matching, rhythm-mismatch, heart-rate-mismatch, and double-mismatch cases grade correctly.
- AUTO: Tele starts with the handoff; other units do not.

### E19.M2 — Step 26: Subacute report flow and care tasks

**Source:** Backlog #13. **Depends on:** Steps 1, 10, and 18.

**What exists**
- Subacute packs include `subacute-5.json`, `subacute-night-vent-10.json`, and other high-census packs. They already contain G-tube/tube-feed patients (Arthur), vent/trach patients (Callum and others), and a wound patient (Marcos).
- `usesShortShiftAssessment()` reduces assessment time for subacute.

**Files**
- Create `game/assets/js/subacute-report.js`.
- Touch `shift-features.js`, `scenario-pack.js`, all `game/events/scenarios/subacute-*.json`, `patients.js`, `duty-tasks.js`, `medication-safety.js`, `challenges/skills/clinical-sequence/config.js`, `game-config.js`.

**Data / config**
- Add a report profile per subacute patient: bathing, G-tube/feeding, ventilator/trach, wounds/dressings, and medication form.
- Add medication-form data: crushable or do-not-crush. Extended-release and enteric-coated forms are common examples that should not be crushed; enter the property per drug and flag for verification.

**Gameplay / quiz**
- Start each subacute shift with a compact unit report: the player reviews each patient and confirms bathing, G-tube feed status, and vent/trach needs. Completing the report creates or confirms the corresponding care tasks.
- **Bathing:** schedule or confirm bathing and, where appropriate, delegate it to a CNA.
- **G-tube feeds:** check the ordered feeding and positioning.
- **Vents/trachs:** review settings/airway needs and suction.
- **Crushing meds:** for medications given through a tube, ask whether each medication can be crushed and how to give it appropriately; include separate administration and flushing as approved by Weng.
- **Night supply changes and dressing changes:** use the hidden Duty Tasks system for night G-tube and suction supply changes, and add scheduled dressing changes. Discoverable dressing duties must not duplicate visible tasks.
- Use day/night-appropriate content and keep the report short for packs with many patients.

**Acceptance**
- AUTO: every subacute pack starts the report; non-subacute packs do not.
- AUTO: report completion creates tasks only for applicable patients and creates no duplicates.
- AUTO: crush quiz grades crushable and do-not-crush medications from their data.

### E19.M3 — Step 27: ER case replay and full chest-pain case

**Source:** Backlog #12. **Depends on:** Steps 1, 3, 6, 10, and 16.

**What exists**
- ER `ed-4.json` patient Nia has **Chest pain — rule out ACS**, with a 12-lead review, aspirin, chest-pain reassessment, and an elevated-troponin event at 2100.
- `ed-arrivals.js` adds ambulance and walk-in patients. `debrief.js` has **Play again**, which restarts the shift rather than replaying one case.

**Files**
- Create `game/assets/js/er-cases.js` and `game/assets/js/clinical-data/er-chest-pain.js`.
- Touch `ed-arrivals.js`, `event-drip.js`, `shift-features.js`, `game/events/scenarios/ed-4.json`, `game/events/ed-arrivals.json`, `patients.js`, `lab-panels.js`, `doctor-orders.js`, `medication-safety.js`, `challenges/challenge-gate.js`, `debrief.js`, `app.js`, `scenario-pack.js`.

**Data / config**
- Define cases as branch data: each decision has choices, immediate feedback, next tasks, and an outcome. Record the path taken in `clinical.erCases`.
- Define the chest-pain case stages: obtain and review the EKG → decide MONA interventions based on the case → review ED medications already given → schedule and review serial troponins.
- Replace or merge Nia's existing chest-pain tasks and the `ed-troponin-2100` event so the case does not duplicate them.

**Gameplay / quiz**
- **EKG:** prioritize getting the initial EKG and review the findings.
- **MONA:** present morphine, oxygen, nitroglycerin, and aspirin as individual choices. Not every component is appropriate for every patient; for example oxygen depends on oxygenation, and nitroglycerin depends on BP and contraindications. Verify the current chest-pain protocol and the contradiction between existing aspirin doses (Nia 324 mg; critical troponin callback 325 mg) with Weng.
- **ED meds:** show medications already given by EMS or the ED, including dose and time, and ask the player to avoid duplicate or conflicting doses.
- **Serial troponins:** schedule follow-up draws at case-defined intervals and review the trend. Use intervals approved by Weng.
- **Replay:** after finishing a case, or from the debrief, offer **Replay this case**. Start a focused replay of the same case from the beginning, using a fresh isolated case state, and let the player choose different options. Show the previous and new paths side by side.
- Replaying after shift end restores the debrief when closed. Replaying mid-shift pauses the shift and does not change the live patient's state or score; the original outcome remains.

**Acceptance**
- AUTO: the full chest-pain sequence runs in order; different choices lead to different recorded outcomes.
- AUTO: serial troponins appear at the configured times; previously given ED meds are included in the medication check.
- AUTO: replay resets only the case, does not duplicate live tasks, and leaves the original score unchanged.

### E19.M4 — Step 28: General transfer and discharge flow, mobility, and bed safety

**Source:** Backlog #15. **Depends on:** Steps 1, 6, 8, 10, and 21.

**What exists**
- The repo has admission, delegation, fall-precaution questions (`fall-precautions`), bed alarms, and ER arrivals, but no general transfer or discharge workflow.
- The earlier summary refers to **frameworks**; no specific transfer/discharge framework was identified in this repo.

**Files**
- Create `game/assets/js/disposition-system.js`.
- Touch `game-config.js`, `game-state.js`, `patients.js`, `task-system.js`, `doctor-orders.js`, `dynamic-tasks.js`, `shift-features.js`, `iv-system.js`, `scoring.js`, `debrief.js`, `right-menu.js`, `app.js`, `game/assets/css/patients.css`.

**Data / config**
- Add `GameConfig.disposition` with shared steps and branches for transfer and discharge.
- Add per-patient mobility data: baseline mobility, current ability, assistance needed, and fall risk. Do not default new patients to bed rest; use **not yet assessed**.
- Author at least one transfer and one discharge order in normal unit packs.

**Gameplay / quiz**
- A transfer or discharge order starts a checklist.
- Shared steps: verify the order and patient stability → assess whether the patient can walk → arrange mobility/transport → complete relevant final tasks.
- Transfer: prepare SBAR handoff, reconcile active IV lines and medications, and send belongings. Discharge: review discharge instructions and medications, confirm transport, and return belongings. Final framework details depend on Weng identifying the intended reference.
- **Mobility assessment:** ask about baseline function and current symptoms and assess safe walking with assistance. Choose independent walking, assisted walking, wheelchair/transport, or bed rest only when indicated. An actual bed-rest order is respected.
- **Bed safety:** based on fall risk, check the bed alarm, put the bed in the lowest position, and set rails appropriately per facility policy. Include these precautions when the patient remains in bed before leaving.
- On completion, mark the patient transferred/discharged and close their unfinished tasks without counting tasks scheduled after departure as missed. Preserve already-overdue misses. Stop future recurring tasks and events for that patient.

**Acceptance**
- AUTO: transfer and discharge each run their shared and specific steps.
- AUTO: a patient able to walk is not assigned bed rest by default; a patient with an explicit bed-rest order remains on bed rest.
- AUTO: completed disposition removes future duties and charting without adding missed-task penalties; events no longer target that patient.

### E19.M5 — Step 29: Specific clinical cases

**Source:** Backlog #23. **Depends on:** Steps 1, 4, 6, 9, 10, 11, 13, and 16.

**What exists**
- Existing pieces: critical potassium (`k-high`, 6.8 mEq/L), vancomycin for Marcos, digoxin in some content, and finger-stick glucose outcomes. The requested specific cases are not authored as complete cases.

**Files**
- Create `game/assets/js/clinical-cases.js` and `game/assets/js/clinical-data/specific-cases.js`.
- Optionally add dedicated practice packs and catalog/library entries following `.agents/skills/add-shift-patient-pack/`.
- Touch `shift-features.js`, `scenario-pack.js`, `patients.js`, `lab-panels.js`, `clinical-records.js`, `medication-safety.js`, `iv-system.js`, `critical-labs.js`, `challenges/skills/accucheck/challenge.js`, `challenges/challenge-gate.js`, `game-config.js`.

**Data / config**
- Define seven case templates with unit eligibility, patient requirements, overrides for vitals and labs, tasks, and questions:
  1. **K+ 8.4** with potassium supplements ordered.
  2. **Vancomycin IVPB trough timing.**
  3. **Digoxin and Cardizem for high heart rate**, including doses and administration times.
  4. **Low blood sugar with low BP**, treated with D50 when appropriate.
  5. **Spinal injury:** low BP that normalizes when lying flat.
  6. **Swollen arms:** take BP on the lower leg.
  7. **Small elderly woman:** wrong cuff size.
- Limit random cases per shift (proposed one or two) so normal shifts remain playable; dedicated practice packs guarantee each case.

**Gameplay / quiz**
- Apply a case to one eligible patient without conflicting with another case or an ER case already assigned to that patient. Update the chart, labs, recall snapshot, and medication checks from the same data.
- **K+ 8.4:** hold the potassium supplement, review the rhythm/ECG, and notify the provider urgently. Giving the supplement is a medication error.
- **Vancomycin:** show the ordered infusion and trough-draw times. Ask when to draw the trough relative to the next dose, typically shortly before it per the order/policy, and block that vancomycin dose until the required draw is done. Mention only if verified that some facilities use AUC-based monitoring.
- **Digoxin and Cardizem:** show both orders with doses and times. Check apical pulse/HR against each order's parameters, review previous doses and relevant labs, and choose the correct timing. Do not author default doses as clinical recommendations; use Weng-approved case orders.
- **Hypoglycemia and low BP:** assess, check glucose, and give ordered D50 for a patient with IV access when indicated; recheck glucose and BP.
- **Spinal injury:** compare sitting/upright and flat BP; recognize that BP normalizes while the patient lies flat, and assess positioning and safety.
- **Swollen arms:** avoid swollen arms and measure BP on the lower leg, documenting the site and cuff.
- **Cuff size:** choose an appropriately smaller cuff for a small elderly woman and explain that an oversized cuff tends to read falsely low, while an undersized cuff tends to read falsely high.
- All clinical details in this step need Weng's review.

**Acceptance**
- AUTO: each of the seven cases can be forced and applies consistent vitals, labs, and tasks.
- AUTO: K+ 8.4 plus giving potassium records an error; vancomycin is blocked until its trough draw; repeated case assignment does not overwrite another active case.
- AUTO: random selection respects the per-shift cap and works on day and night shifts.

## Backlog coverage

| # | Approved item | Implemented in |
|---|---------------|----------------|
| 1 | Blood pressure recall | E15.M4 (Step 9) |
| 2 | Holding meds | E16.M1 (Step 10) |
| 3 | Accucheck before Solu-Medrol. | E16.M2 (Step 11) |
| 4 | Morphine Carpuject quiz (fast palliative dosing). | E16.M5 (Step 14) |
| 5 | Zosyn | E16.M3 (Step 12) |
| 6 | IV piggyback question | E16.M4 (Step 13) |
| 7 | Duty Tasks | E17.M2 (Step 18) |
| 8 | "Review/Think thru labs" task at start of shift | E15.M2 (Step 7) |
| 9 | "Review/Think thru progress notes" task unlocking ~3/4 through the shift | E15.M3 (Step 8) |
| 10 | Oral care every 4 hours, except the second round, which is done by RT (show a note saying so). | E17.M1 (Step 17) |
| 11 | Med-name quizzes | E14.M5 (Step 5) |
| 12 | ER | E19.M3 (Step 27) |
| 13 | Subacute | E19.M2 (Step 26) |
| 14 | Tele | E19.M1 (Step 25) |
| 15 | General transfer and discharge flow (refer to frameworks); assess whether patient can walk instead of defaulting to bed rest; bed alarm, lowest bed, rails. | E19.M4 (Step 28) |
| 16 | Chaotic shifts | E17.M4 (Step 20) |
| 17 | Quiz mini games that must be completed the first time the quiz appears; mini games complete certain tasks, e.g. GCS check, pain control (narcotic count with second nurse, scan/give, reassess in 1h; a patient who asks for pain meds all shift). | E14.M3 (Step 3), E18.M1 (Step 22) |
| 18 | Targeted temperature management mini game - must be in the ICU. | E18.M3 (Step 24) |
| 19 | Code Blue | E18.M2 (Step 23) |
| 20 | Glucometer random events that force the player to wait or perform a task, e.g. "Looking for glucometers" (10 min), "QA due glucometers" (5 min). | E17.M3 (Step 19) |
| 21 | NPO quiz | E16.M6 (Step 15) |
| 22 | Pick the admitting doctor from a list before calling (wrong choice = retry later); labs panel (BMP, CBC minimum) with abnormal values tied to diagnosis. | E15.M1 (Step 6) |
| 23 | Specific cases | E19.M5 (Step 29) |
| 24 | IV tubing change dates shown when hanging bags (1-day vs 4-day, policy varies); ECG axis and leads to coronary regions; fever management (check if med due, 24-hour dose). | E16.M7 (Step 16) |
| 25 | Charge nurse nags when behind; charting frequency varies by unit/condition (e.g. ICU sepsis Q2); outstanding charting tracker; separate patient-safety and job-safety/reputation scores. | E17.M5 (Step 21) |

## Verification before finishing

- Run all new `scripts/verify-e14.mjs`–`scripts/verify-e19.mjs`.
- Run existing related checks: `verify-shift-kind.mjs`, `verify-iv.mjs`, `verify-accucheck.mjs`, `verify-critical-labs.mjs`, `verify-e11.mjs`, `verify-e13.mjs`, `verify-ed-arrivals.mjs`, and `verify-test-mode.mjs`.
- Browser, from the repo root with `python3 -m http.server 8765`: play each unit (Med-Surg, Tele, ICU, Emergency, Subacute) on day and night shifts; check a mid-shift admission, the end-of-shift debrief, and the How to play tour.

## Clinical content for Weng to verify

- Lab reference ranges and diagnosis-specific abnormal values; hyperkalemia interventions and rhythm findings (Steps 6–7).
- Anatomy questions for each diagnosis (Step 8).
- Medication hold parameters and which medications need BP or heart-rate checks (Step 10).
- Glucose check timing before Solu-Medrol and what to do with abnormal glucose (Step 11).
- Zosyn preparation wording (Step 12), the B. Braun DUPLEX® diagram and seal locations (Step 13), and morphine Carpuject preparation and calculations (Step 14).
- NPO status of every procedure in the catalog, other than the CT example Weng specified (Step 15).
- IV tubing intervals by infusion type, ECG lead-to-coronary mapping, antipyretic intervals and 24-hour limits, and combination products (Step 16).
- Which patients receive oral care and the duties and intervals hidden in Duty Tasks (Steps 17–18).
- Chaos-event responses and abnormal weight thresholds (Step 20); charting frequencies for units other than ICU sepsis (Step 21).
- GCS scoring, narcotic counts, and pain reassessment timing (Step 22).
- Code Blue sequences and doses against current ACLS guidance (Step 23); ICU targeted temperature management protocol (Step 24).
- Crushable medications, tube feeding, and subacute supply changes (Step 26).
- Chest-pain treatment, MONA indications, existing aspirin dose differences, and serial troponin timing (Step 27).
- Transfer/discharge checklist, mobility assessment, and side-rail use (Step 28).
- All seven specific clinical cases, including their doses, times, and BP techniques (Step 29).

## Open questions

1. **First-time mini games:** should "the first time" mean the first time ever for that player (proposed, saved in the browser) or the first time in each shift?
2. **BP recall:** may the game hide the patient's BP on the chart after the initial report? Hiding it makes the brainsheet necessary; leaving it visible makes recall easier.
3. **Oral care scope:** apply to all patients (proposed) or only selected patients, such as ICU or ventilated patients? The plan starts the first round at shift start, like existing care schedules.
4. **Workload:** confirm whether labs and progress-note reviews should cover every patient or a capped subset in high-census shifts.
5. **Scores:** should Won/Lost continue to use the existing total score (proposed), or depend on patient safety and/or job safety/reputation?
6. **Transfer and discharge:** which framework should this flow follow? The earlier notes refer to frameworks without naming one.
7. **NPO quiz length:** the plan quizzes every procedure in the catalog, as Weng described. A short catalog keeps that quiz manageable.
8. **Duty Tasks discovery:** is it acceptable for opening the relevant chart section to reveal a duty, in addition to letting the player log a duty themselves?

## Out of scope

Dropped or skipped by Weng; do not implement as part of this plan:

- Wound viewer avatars
- Interactive social media medical-question videos
- Separate blood-draw / phlebotomy game
- Bed prep "request more items" mechanic
- Cheat toggle with penalty in game-over modal; Test button in compact top bar; GridStack-style dashboard
- ICU "consequence thinking" mode (skip for now)
- Med tile layout (skip)
- Hard-to-read handwritten admission ideas (skip for now)

Also out of scope: removing any text from UpNote. That is a separate plan and requires separate approval.

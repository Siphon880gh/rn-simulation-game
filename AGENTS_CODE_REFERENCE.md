# AGENTS_CODE_REFERENCE.md

AI-oriented codebase map for safe modification, feature tracing, and implementation planning.

**Approximate location cues are intentional** (e.g. “near the top”, “around the middle”). Exact line numbers drift; do not treat them as stable anchors.

**Companion files:**
- [`AGENTS_CODE_REFERENCE-timer.md`](AGENTS_CODE_REFERENCE-timer.md) — clock / speed / poll
- [`AGENTS_CODE_REFERENCE-tasks.md`](AGENTS_CODE_REFERENCE-tasks.md) — task system / meds
- [`AGENTS_CODE_REFERENCE-patients.md`](AGENTS_CODE_REFERENCE-patients.md) — census / HTML packs
- [`AGENTS_CODE_REFERENCE-ui.md`](AGENTS_CODE_REFERENCE-ui.md) — shell / modal / docs / CSS

Also: [`AGENTS.md`](AGENTS.md) (entry), [`AGENTS_POSSIBLE_DECISIONS_INDEX.md`](AGENTS_POSSIBLE_DECISIONS_INDEX.md) (decision routing), [`AGENTS_POSSIBLE_DECISIONS__GAME_ENGINES.md`](AGENTS_POSSIBLE_DECISIONS__GAME_ENGINES.md) (engine options for E0.M3).

> Refer to this file for high-level context; details are in feature context files.

---

## What the app does

**RN Simulation Game** — browser sim of a fast-paced ~12-hour nursing shift. Player manages patients (vitals, meds, tasks) under an accelerated military clock. Goal: complete the shift without overtime by prioritizing timed work.

Multi-patient census (6 packs), declarative tasks + 3-slot execution with FIFO waiting queue, shell chrome, TimelineJS past hx, markdown Help. Challenges: med identity, bed-prep gather (win-to-complete), IVPB hang sequence, Code Blue (E4 escalate). Scenario + optional chaos incident packs; CSS unit scene themes; scoring/debrief at shift end. Titled image/video placeholders (`mediaPlaceholders` + catalog) on landing departments, busy slots (per `task.type` with generic fallback), challenge modals (before + after-pass), and critical-lab toast — swap via `replaceWith` / `game/assets/media/`. Narrow viewports use denser shell chrome (lean pause, rail accordion, floating slots/log).

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Runtime | Static HTML + ES6 modules (no required bundler) |
| UI libs | Tailwind CDN, Font Awesome, jQuery 2.x, jQuery contextMenu, js-signals, markdown-it + Mermaid + KaTeX (Help/Docs) |
| State | Custom singleton `gameState` (subscribe / dispatch) |
| Content | Patient HTML under `game/events/patients/` with `data-*` task attrs |
| Entry | `game/index.html` → `assets/js/app.js` (module) + `docs.js` (classic script) |

**Constraints:** vanilla shell today; new libraries are allowed when they fit. See `.agents/state.json` → `decisions.main_constraints`.

---

## Architecture

```
URL params (?speed-factor=&shift-starts=&shift-duration=)
        │
        ▼
   GameApplication (app.js)
        │  init order: patients → task listeners → UI → timer start
        ▼
┌───────────────┐     dispatch/subscribe      ┌────────────────┐
│  game-state   │◄────────────────────────────►│ timer_ingame   │
│  (singleton)  │                              │ patients       │
└───────┬───────┘                              │ task-system    │
        │                                      │ modal          │
        ▼                                      └────────────────┘
   #patients DOM ◄── fetch events/patients/*.html
   #clock / #pause / #modal / #task-queue-bar
```

**Config sources (do not confuse):**
- `game/assets/js/game-config.js` — **used** by modules (selectors, statuses, defaults, `mediaPlaceholders`)
- `config/app.config.json` — alternate preset/speed catalog; **not wired** into `app.js` today
- `config/test.json` — QA gates (`testIncidents`, `testGameOver`)
- URL query params override defaults in `AppConfig` inside `app.js` (`?placeholders=0` disables media placeholders)
- Secret QA: `?game-over=<preset>` (when `config/test.json` has `"testGameOver": true`) skips census/timer and opens the debrief immediately — see `game-over-test.js`; homepage links appear only with that flag

---

## Relevant file tree

```
rngame/
├── AGENTS.md                          # AI entry + engine pointer
├── AGENTS_CODE_REFERENCE*.md          # this family
├── AGENTS_POSSIBLE_DECISIONS_INDEX.md   # decision doc routing by milestone
├── AGENTS_POSSIBLE_DECISIONS__*.md      # engine, context menu, mini-game specs
├── EPIC_MAP.md / IMPLEMENTATION_STORIES.md / .agents/state.json
├── config/
│   ├── test.json                      # `{ testIncidents, testGameOver }` QA gates
│   └── app.config.json                # unused-by-app presets / speed catalog
├── index.html                         # assignment picker + challenge games + optional game-over tests
├── game/
│   ├── index.html                     # shell chrome (#shell regions + hour tabs + history)
│   ├── assets/js/
│   │   ├── app.js                     # GameApplication entry (~355)
│   │   ├── game-config.js             # GameConfig constants (~69)
│   │   ├── game-state.js              # state + actions (~173)
│   │   ├── timer_ingame.js            # shift clock (~276)
│   │   ├── timer_utils.js             # HHMM / 15-min helpers (~69)
│   │   ├── task-system.js             # tasks (~261)
│   │   ├── patients.js                # census loader (~263)
│   │   ├── modal.js                   # modals (GAME_OVER UI owned by app/debrief)
│   │   ├── debrief.js                 # E6 Won/Lost meter + optional teaching debrief expand
│   │   ├── scoring.js                 # E6 score hooks, cheats/fails counters, performance bands
│   │   ├── game-over-test.js          # secret ?game-over= presets (gated by testGameOver)
│   │   ├── test-mode.js               # flask Test control (gated by testIncidents)
│   │   ├── scenario-pack.js           # E4.M1 JSON scenario pack loader
│   │   ├── shift-kind.js              # day|night kind; pack HHMM remap; night-authored charts follow the played shift
│   │   ├── event-drip.js              # E4.M2 events + deterioration; defer/skip admit-held targets
│   │   ├── challenges/                # E5 perform mini-games (see challenges/README.md)
│   │   │   ├── challenge-gate.js      # pause + modal routing
│   │   │   ├── registry.js            # kind → skills|emergencies paths
│   │   │   ├── shared/copy-config.js  # pause banner / pass copy
│   │   │   ├── skills/<id>/           # config.js (author) + challenge.js
│   │   │   │                          # ivpb-hang, med-identity, bed-prep, accucheck, iv-check,
│   │   │   │                          # admission, icp, alteplase, skill-mcq
│   │   │   └── emergencies/code-blue/ # config.js (author) + challenge.js
│   │   ├── *-challenge.js / med-identity-quiz.js / admission-quiz.js / challenge-gate.js
│   │   │                              # thin re-exports → challenges/ (deprecated import paths)
│   │   ├── alteplase-system.js        # PICC alteplase/Cathflo: dice → clot incident → MD callback → dwell/aspirate
│   │   ├── admission-system.js        # E9 open-to-admit schedule + checklist / MD callback
│   │   ├── ed-arrivals.js             # ER only: ambulance calls + walk-ins after the starting count
│   │   ├── task-class-interactions.js # E3.M4 batch/context-switch duration
│   │   ├── scene-backdrop.js          # E7.M1 unit theme + situation still hooks
│   │   ├── availability-windows.js    # E3.M3 window phases + Perform gate
│   │   ├── doctor-orders.js           # E4.M3 hourly check + E11 carryover / ≤1 procedure
│   │   ├── right-menu.js              # E10 Orders + Tools + E13 Delegate (+ mobile accordion)
│   │   ├── dynamic-tasks.js           # E3.M5 weighted dynamic/urgent spawn + incident tabs
│   │   ├── slot-system.js             # 3 slots + FIFO waiting queue (+ slot media thumbs)
│   │   ├── slot-constraints.js        # Declarative slot concurrency (mutex / exclusive / blocksWith)
│   │   ├── media-placeholders.js      # catalog + mounts; challenge before/after heroes
│   │   ├── media-placeholder-catalog.json  # asset ids / titles / prompts / replaceWith
│   │   ├── skill-focus.js             # Test skill: blank census + challenge → landing
│   │   ├── docs.js                    # Help FAB + in-page docs viewer (ES module)
│   │   ├── how-to-play.js             # tour: save live shift, swap how-to-play pack, restore
│   │   ├── tour-mode.js               # tour session flag + first real-task storage key
│   │   ├── shell-chrome.js            # hour tabs, shift log, lean pause, mobile FABs
│   │   ├── markdown-renderer.js       # shared markdown-it / Mermaid / KaTeX
│   │   ├── link-popover.js            # internal-link hover Preview + Contents
│   │   └── events.js                  # legacy Signal reveal (~23)
│   ├── assets/css/                    # shell / scene / app / patients / declarative-tasks / how-to-play / markdown / link-popover
│   ├── assets/media/                  # final stills/clips (dept-*.webp when replaced)
│   └── events/
│       ├── scenarios/*.json           # night + day packs + how-to-play.json (census, scene, incidentPackUrl)
│       ├── ed-arrivals.json           # ER arrival templates (ambulance + walk-in), not the floor admit hold
│       ├── scenarios/unit-pack-catalog.json # selectable unit tiles for the landing dice
│       ├── incidents/*.json           # E7.M2 chaos templates + events (merged into pack)
│       └── patients/*.html            # six census packs (+ optional *-past-hx.json)
├── assets/js/landing-pack-dice.js     # unit census → pauseable pack dice, then 2s countdown
├── assets/js/landing-census.js        # root picker census −1 / open-to-admit + day|night shift
├── assets/js/landing-skill.js         # skill library: start shift pack OR Test skill (?skill=&skillMode=test)
├── assets/js/landing-media.js         # root picker department tile placeholders
├── assets/js/landing-game-over-test.js # homepage ?game-over= links when testGameOver
├── placeholders/                      # optional PHP titled SVG image/video (image.php|video.php)
├── PLACEHOLDER_ASSETS.md              # inventory for art handoff / replace skill
├── scripts/verify-placeholder-assets.mjs
├── docs/{devs,players,learning}/      # markdown shown in docs dropdown (ABOUT.md = disclaimer + objectives)
└── prompts/                           # milestone authoring (not runtime)
```

Line counts are approximate totals to help decide whether to load a whole file.

---

## High-level code flow

1. **Boot** — Landing unit tiles open census, then the pack dice (`landing-pack-dice.js`); Start or the 2s countdown sets `?scenario=`. `app.js` constructs `GameApplication` and runs `initialize()` on DOM ready. A game URL with no `scenario` redirects to the landing page. Skill library and Six-patient night skip the dice.
2. **Scenario pack** — `ScenarioPackModule.init()` loads JSON (`?scenario=` or default), merges an explicit `incidentPackUrl`. The med-surg chaos default applies only when the pack omits that field and the department is med-surg or unset; explicit `null` and other units do not inherit it. Stores `scenarioPack`, applies landing `?shift=` via `shift-kind.js`. Patient HTML stays night-authored; `patientChartOffsetMins` moves those times onto the shift being played. Paints pack title/objectives (shell `#shell-disclaimers` stays collapsed default copy). `scene-backdrop` applies unit theme.
3. **Patients** — `PatientsModule.init()` loads census from pack `patients[]` (fallback: all configs). With `?census=minus1|openAdmit`, holds last pack patient (`admitHold`) and boots N−1. ED packs skip that hold and keep the starting assignment. Parses `[data-task-type]`, registers into state/DOM.
4. **Subscriptions** — `currentTime` → `taskSystem.processTasks()`; also patients refresh DOM status classes.
5. **Start** — URL params (or pack `shiftStart`) → `INITIALIZE_GAME` → pack log line → `admission.init` (schedules open-to-admit HHMM) → `ed-arrivals.init` on ED packs (ambulance calls + walk-ins past the starting count) → `GameTimerModule.start(...)`.
6. **Tick** — timer interval (scaled by speed factor) updates `#clock`, `UPDATE_TIME`, reveals scheduled tasks at 15-min poll marks (CSS + `data-status="active"`). `event-drip` fires pack events (patient-bound injects defer while target is open-admit held; `minus1` held targets are dropped); `doctor-orders` spawns a per-hour check (5 min; complete injects pack + carryover + ≤1 sudden procedure); `admission-system` may spawn one held floor patient + checklist; on ED, `ed-arrivals` warns for an ambulance then registers that patient, and registers walk-ins with no warning; overdue work bumps `clinicalStatus` / `acuityScore` and may open Code Blue via `codeBlueHook` subscribe.
7. **Interact** — contextMenu Perform → `challenge-gate` (pause `challenge`; med quiz / IVPB hang sequence / bed-prep gather / admission quizzes / safety; bed-prep + admission steps must win to `completeTask`) → pass → slot (most types) or complete (bed-prep / admission). Find-nurse + admitting call/callback follow critical-lab-style recall.
8. **End** — timer seconds exhausted → `GAME_OVER` → finalize score → short **Won/Lost** performance meter (Off pace / Getting by / Steady charge / Sharp shift; average-or-below = lost) with score + too-late / cheated counts → **Play again** reloads the same URL, **New shift** returns to the landing page, optional **Show debrief** (by-patient notes + challenge fails + ethics framing) + dimmed shell.
9. **How to play** — blue launch button or Documentation → How to play. `how-to-play.js` saves the live shift, swaps in `events/scenarios/how-to-play.json` (Sam Ellis / `tour-sam.html`), and steps a draggable popover (undo icon + “Reset position” after a drag). `tour-mode.js` makes scoring, drip, and shift-end no-ops while the tour is active. Skip or finish restores the saved shift. Opening that scenario directly has nothing to restore.

### Snippet — entry pipeline (near top / middle of `app.js`)

```js
// AppConfig.modules: modal, patients, timer, tasks
// initialize(): setupGlobalState → initializeModules → setupUIHandlers → startGame
await patients.init();
gameState.subscribe('currentTime', (t) => taskSystem.processTasks(t));
```

### Snippet — task content contract (patient HTML)

```html
<li data-task-type="med" data-status="not-yet"
    data-scheduled="2100" data-expire="+120" data-duration-mins="10">
```

`+N` expire = N minutes after scheduled (parsed in `task-system`).

---

## Safe-edit guidance

| Do | Avoid |
|----|--------|
| Extend via `GameConfig`, `gameState` actions, patient HTML packs | Assuming `config/app.config.json` drives runtime |
| Keep military HHMM integers (e.g. `1900`) consistent | Introducing React/bundler without approval |
| Prefer modules under `game/assets/js/` | Breaking `#` selectors listed in `GameConfig.selectors` |
| Read feature `AGENTS_CODE_REFERENCE-*.md` before deep edits | Treating `#task-queue-bar` as fully implemented slots |

**Recent direction (git history themes):** declarative refactor; patient module; timer/utils; task queue UI shell; context menus; med windows; nested in-game docs; generative prompts / planning artifacts.

**Next planned product work** (from `.agents/state.json`): Later order largely complete; **E8.M2** auth/friends only if explicitly re-approved.


### E14–E19 Clinical Backlog Modules
- clinical-records.js, shift-features.js, wait-events.js, challenges/shared/first-time-mini-games.js, challenges/skills/clinical-sequence/ (E14)
- lab-panels.js, clinical-data/lab-profiles.js, clinical-data/progress-notes.js, bp-recall.js, challenges/skills/skill-mcq/banks/review-labs.js, review-progress-notes.js (E15)
- medication-safety.js, npo-procedures.js (E16)
- oral-care.js, duty-tasks.js, chaos-events.js, charting-tracker.js (E17)
- challenges/skills/gcs/, challenges/skills/pain-control/, challenges/skills/ttm/ (E18)
- tele-handoff.js, subacute-report.js, er-cases.js, clinical-data/er-chest-pain.js, disposition-system.js, clinical-cases.js, clinical-data/specific-cases.js (E19)

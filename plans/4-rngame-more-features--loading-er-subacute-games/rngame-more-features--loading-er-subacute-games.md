# Implementation plan: Rolling-dice pack picker on Full load (and other census modes)

**Status:** Plan only. Do not implement in this document’s source session. Weng will implement this in another tool.

**Repo:** `/Users/wengffung/dev/web/rngame` (vanilla JS, no bundler). Landing scripts are classic IIFEs; in-game code is ES modules.

**Constraint:** New libraries are allowed when they fit this feature. Reuse landing typography and colors already in `assets/css/landing.css`. This pass did not need a new runtime dependency.

**Product intent (Weng):** After the player picks a unit and a census mode (“Full load”, “No admission”, “Admission — start of shift”, “Admission — middle of shift”), show a loading / picker screen with a rolling dice that cycles through packs. The highlighted pack in a list beside the dice follows the roll. The player has time to pause the animation and pick from that list. Once a pack lands (or is chosen), name it clearly, then continue into the game.

---

## 1. Current flow (with file and function references)

### 1.1 Landing → unit tile → census dialog → immediate navigation

1. Root `index.html` is the assignment picker (“Unit assignment”). Three buttons (`.unit-tile[data-href]`) hard-code one scenario URL each:

   | Tile | `data-href` scenario | `data-census-full` |
   |------|----------------------|--------------------|
   | Med-Surg | `events/scenarios/medsurg-5.json` | 5 |
   | Telemetry | `events/scenarios/tele-4.json` | 4 |
   | ICU | `events/scenarios/icu-2.json` | 2 |

   All use `speed-factor=16` (~45 min wall clock for a 12h shift).

2. `assets/js/landing-census.js` (IIFE) intercepts tile click / Enter / Space in `openChoice(tile)`. It reads the department label from `.unit-tile__dept`, stores `pendingHref` from `data-href`, defaults shift to night, and opens `#census-choice-dialog`.

3. In that dialog the player picks:

   - **Shift Type** — Night `1900-0730` or Day `0700-1930` (`setShift`, `#census-choice-shift-night` / `#census-choice-shift-day`).
   - **Census mode** — buttons with `data-census`: `full`, `minus1`, `admitStart`, `admitMiddle`.

4. A mode-button click calls `navigateWithCensus(mode)` → `hrefWithChoices(mode)` → `window.location.href = href`. There is **no pack picker and no loading screen**. The URL is the tile’s single scenario plus:

   - `shift=night|day`
   - `shift-starts=1900|0700`
   - `census=<mode>` only when mode is not `full` (`full` omits the param)

5. Cancel (`#census-choice-cancel` or dialog `cancel`) closes the dialog and clears `pendingHref`.

### 1.2 Game boot once the URL has `?scenario=`

1. `game/index.html` (inline script at the top of `<head>`) redirects to `../index.html` unless `?scenario=` is present or the request is a skill test (`?skill=` with `skillMode=test` or omitted). **Any new landing path must set `scenario` before navigating**, or the game page will bounce back to the landing page.

2. `game/assets/js/app.js` → `GameApplication.initializeModules()` loads the pack **before** census:

   ```js
   // E4.M1: load scenario pack before census so patient order comes from pack
   if (scenario && scenario.init) {
       await scenario.init();
   }
   // ... media placeholders, scene theme ...
   await patients.init();
   ```

3. `game/assets/js/scenario-pack.js` → `ScenarioPackModule.init(url)`:

   - Resolves the pack URL from the argument, else `?scenario=`, else `GameConfig.scenario.defaultPackUrl` (`events/scenarios/night-shift-default.json` — this default is the challenge night pack, not a unit tile).
   - `loadScenarioPack` fetches JSON, `normalizePack`s it, optionally merges an incident pack, then `applyRequestedShiftToPack` if landing day/night disagrees with the pack’s authored `shiftKind` (`shift-kind.js`).
   - `applyPackChrome(pack)` writes the brand (`#shell-brand-title`, e.g. `RN Shift Simulator: Med-Surge`) and the gray subtitle `#scenario-pack-title` (`pack.title` plus optional `day shift` / `night shift` and census-mode note).

4. `game/assets/js/patients.js` → `resolveCensusMode()` + `init()`: for `minus1` / `admitStart` / `admitMiddle` / `openAdmit`, holds the **last** patient in the pack’s `patients[]` (skipped with a console warning if the pack has fewer than 2 patients). Admission spawn is later handled by `admission-system.js`.

Pack display name already exists on the in-game shell as `#scenario-pack-title`. The new screen is about **choosing** that pack before boot, then naming it on the picker as well.

### 1.3 Other start paths (do not intercept in this feature)

| Path | Where | Behavior today |
|------|--------|----------------|
| Six-patient night | `index.html` `.landing-challenge-game__start` | Direct link to `night-shift-default.json`. No census dialog. |
| Skill library “Start a shift” | `assets/js/landing-skill.js` → `pickSkillPack` / `hrefForSkillShift` / `navigateShift` | Instant random among `skill.packs[]`, else `skill.pack`, else `unitHint` default unit pack, else a random unit pack. No dice UI. |
| Skill “Test skill” | `navigateTest` | `skill-test-blank.json` + `skillMode=test`. |
| How to play | In-game `#how-to-play-launch` and `#docs-how-to-play`; `how-to-play.js` | Saves the live shift, swaps in `events/scenarios/how-to-play.json`, runs the tour, restores the live shift. If the page was opened already on that pack, `init()` auto-starts the tour. |
| Debrief after a shift | `debrief.js` `shortFooterHtml` / `debriefFooterHtml` | “Show debrief” / “Back” / “Close” only. **There is no Play again or New shift button.** Closing the modal leaves the ended shift on screen. Reloading the current game URL would boot the same `?scenario=` again (no landing dice). |
| Game-over QA presets | `?game-over=` when `config/test.json` has `testGameOver: true` | Slim boot; no census. |

`GameConfig.scenario.availablePacks` in `game/assets/js/game-config.js` only lists `night-shift-default.json` and `day-shift-medsurg.json`. It is stale, unused by the landing page (landing does not load `game-config.js`), and must not be treated as the pack list for this feature.

---

## 2. How many packs exist per unit

Counts taken from `game/events/scenarios/*.json` (88 files total) on current `main` (`bbeb157`).

### 2.1 Unit-assignment packs the Full-load dice should use **today**

These are the packs the unit tiles already launch. There is **one selectable assignment pack per unit**:

| Unit | Pack file | `id` | `title` (use as display name) | Census | `shiftKind` |
|------|-----------|------|-------------------------------|--------|-------------|
| Med-Surg | `medsurg-5.json` | `medsurg-5` | Med-Surg — 5 patients | 5 | night (times remap if Day is chosen) |
| Telemetry | `tele-4.json` | `tele-4` | Telemetry — 4 patients | 4 | night |
| ICU | `icu-2.json` | `icu-2` | ICU — 2 patients (higher acuity) | 2 | night |

The dice UI must ship in a finished state for this 1-pack-per-unit reality (see §4.1). The catalog is what makes a second Med-Surg / Tele / ICU assignment pack appear in the list later, without editing tile `data-href`s.

### 2.2 Related non-skill packs — **exclude from the Full-load list** unless Weng later opts them in

| File | Why it is not a unit-tile pack |
|------|--------------------------------|
| `how-to-play.json` | Tour-only (`department: medsurg`, 1 patient). In-game tour already swaps this in and restores the live shift. Never list it. |
| `night-shift-default.json` | Challenge “Six-patient night” (6 patients, mixed Med-Surg + ICU acuity). No `department` field; `scene.theme` is `medsurg`. Already has its own landing Start link. |
| `day-shift-medsurg.json` | 6-patient day-authored floor (`shiftStart: 700`). No `department` field; `scene.theme` is `medsurg`. Not wired to the Med-Surg tile (the tile uses `medsurg-5` and remaps times for Day). Different census size than the tile’s “full load is 5”. |

### 2.3 Skill practice packs — different start path, do not appear on Full load

| Department | Skill-pack count |
|------------|------------------|
| Med-Surg | 48 |
| ICU | 25 |
| Telemetry | 8 |
| none (`skill-test-blank`) | 1 |

These stay on the skill library path (`landing-skill.js`). Do not dump them into the unit dice list.

---

## 3. Target UX

Place the picker on the **landing page**, as a second `<dialog>` opened after a census-mode click and **before** navigating to `game/index.html`. Do not build this as an overlay on `game/index.html`: that page starts module init as soon as it has `?scenario=`, and the How to play tour lives there.

### 3.1 Layout

A new dialog, e.g. `#pack-dice-dialog`, sized wider than `#census-choice-dialog`, using the same fonts (`--font-display` / `--font-body`) and ink/accent tokens from `landing.css`.

On desktop (min-width ~720px), two columns:

- **Left:** a large decorative die, the current pack name under it in Fraunces, a status line (“Rolling…” / “Paused” / “This shift: …”), then **Pause** / **Resume**, **Start shift**, and **Back**.
- **Right:** a labeled list of packs for that unit (“Choose a pack”), one row per pack (title + optional blurb + census count). The highlighted row tracks the die.

On narrow viewports, stack: die and name first, list below, actions sticky at the bottom. The list scrolls if it overflows.

Title example: “Med-Surg — choosing a pack”. A short lede can mention the already-chosen shift and census mode (“Night shift · Full load”) so the player does not think those choices were lost.

### 3.2 Dice animation and list highlight

- The die is **decorative animation**. The source of truth is the list index. Do not make a 1–6 pip result that disagrees with the highlighted pack. Pip faces may cycle `(index % 6) + 1` or the cube may spin; the pack title under the die is what the player reads.
- While rolling, advance the current index on a timer (start ~160–200ms per tick). The matching list row gets a visible `.is-current` (or `aria-selected`) state and is scrolled into view (`scrollIntoView({ block: 'nearest' })`).
- At open (when there are 2+ packs): pick a **secret landing index** with `Math.floor(Math.random() * n)` up front. Start the highlight on a different index (when `n > 1`). Cycle at least one full pass, then ease the tick interval (e.g. 320ms → 480ms) on the last 3–5 steps and stop on the pre-chosen index. Total roll about **2.8–3.5 seconds** if the player does not pause.
- When it lands: add a short settle animation (die stops, maybe a slight bounce), change status to “This shift: {title}”, move `.is-current` and also `.is-landed` (or aria-selected) onto that row, and enable **Start shift**. Announce the title once on an `aria-live="polite"` region (do **not** announce every tick while rolling — that would spam assistive tech). A visually hidden “Choosing a pack…” is enough during the roll.

### 3.3 Pause, Resume, and list picking

- **Pause** is always available while rolling. It freezes the current index, sets status to “Paused — {title}”, enables Start shift for the frozen pack, and toggles the button label to **Resume**.
- **Resume** starts a **new** roll (new random landing index, new full-pass animation). It does not try to finish the previous secret target.
- Clicking / activating a list row **pauses** if needed, selects that pack, shows it as landed, updates the name, and enables Start shift. The player can change their mind and click another row, or Resume to roll again.
- The player must have time: **do not auto-navigate** when the die lands. Require an explicit **Start shift** (or keyboard Enter). This is the recommended default; see open questions if Weng prefers a short countdown auto-start.

### 3.4 Keyboard support

Trap focus inside the dialog (same idea as the existing census/skill dialogs).

| Key | Action |
|-----|--------|
| `Space` or `p` / `P` | Pause if rolling; Resume if paused (do not steal Space when focus is on Start / Back / a list button — those keep their native activation). A dedicated Pause button is the robust target; also handle Space on the dialog when focus is on the die / status region. |
| `ArrowDown` / `ArrowUp` (and optionally `Home` / `End`) | Move the highlight in the list, selecting that pack (this also pauses a roll). |
| `Enter` | If Start shift is enabled, start with the highlighted / landed pack. If focus is on Back, go back. |
| `Escape` | Same as Back: close this dialog and return to the still-open or re-opened census dialog, keeping the pending unit, shift, and census mode. Do not navigate. |

List rows should be a `role="listbox"` + `role="option"` (or a radiogroup) with `aria-activedescendant` or roving tabindex, and the Pause / Start buttons should have clear labels (`aria-pressed` on Pause is optional; a label swap is enough).

### 3.5 Landing the choice and continuing into the game

**Start shift** builds the game URL from the same helper already in `hrefWithChoices` (speed-factor, shift, shift-starts, census mode) but **replaces** the `scenario` query param with the chosen pack’s `url` (e.g. `events/scenarios/medsurg-5.json`). Then `window.location.href = …`.

After navigation, existing boot is unchanged: `ScenarioPackModule.init` loads that JSON, `applyPackChrome` shows `pack.title` on `#scenario-pack-title`, and census/admission modes still apply to that pack’s `patients[]`.

Do not start the in-game timer on the landing dialog (there is no game instance yet).

### 3.6 Back / cancel

Back or Escape closes `#pack-dice-dialog`, stops any timer, and returns to `#census-choice-dialog` with the previous shift and the same pending unit. A second Escape / Cancel on the census dialog returns to the landing tiles, as today.

---

## 4. Edge cases

### 4.1 One pack per unit (current production)

Do **not** spin a one-item reel. If the filtered list has 0 packs, fall back to the tile’s `data-href` scenario as a single pack. If the list has exactly 1 pack:

- Show the die in a settled “landed” state (no looping animation).
- Pre-select that pack, show its title immediately, announce it once.
- Hide or disable Pause / Resume (or keep Pause disabled).
- Enable Start shift immediately.
- The list still appears (one row) so the layout matches the multi-pack screen and future packs have a place to go.

### 4.2 Reduced motion

Honor `window.matchMedia('(prefers-reduced-motion: reduce)')` at open and on change.

- Skip the rolling timer and cube/pip animation entirely.
- Open already “landed” on a random pack (or the only pack).
- Show the full list so the player can change the selection.
- Hide Pause / Resume (or leave them disabled).
- Start shift is enabled immediately.

Add a `@media (prefers-reduced-motion: reduce)` rule in `landing.css` that disables the new keyframes (`animation: none`, `transition: none` on the die). Optionally also calm `.landing-atmosphere`’s `atmosphere-drift` in the same block — nice, but not required for this feature.

### 4.3 How to play tour

Do not route the tour through this dialog.

- Keep `#how-to-play-launch` / `#docs-how-to-play` as they are (`how-to-play.js`).
- Never put `how-to-play.json` in the catalog’s selectable list.
- A direct URL `game/index.html?scenario=events/scenarios/how-to-play.json` must keep working (auto-start tour in `HowToPlayModule.init`).

### 4.4 Replay / new shift

Out of scope to add new debrief buttons. Document the intended behavior so a later “Play again” does not surprise anyone:

- **Reload / same game URL:** skip the dice (scenario already chosen).
- **Back to landing, pick the same unit and Full load again:** show the dice again (new roll).
- If a future “Play this pack again” is added to `debrief.js`, reuse the current search string.
- If a future “New random shift” is added, either return to `../index.html` or reopen the pack dialog for the same unit/mode — do not silently pick a pack.

### 4.5 Other

- **Catalog fetch failure:** log a warning, treat the tile `data-href` pack as the only option (one-pack path). Never navigate without a scenario param.
- **Skill library and Six-patient night:** unchanged; no dice.
- **Deep links** to a specific `?scenario=` still boot immediately.
- **Census modes on a future small pack:** existing `patients.js` warning if `patients.length <= 1`; no new logic required.
- **Timers:** clear `setTimeout` / `setInterval` on dialog close, Start, Back, and page hide so a roll cannot navigate after the dialog is gone.
- **Double-click Start:** guard with a `navigating` flag so the location is set once.

---

## 5. Data changes (no new dependencies)

Landing cannot import `game-config.js`. Add a small static catalog the landing IIFE can `fetch`.

### 5.1 New file: `game/events/scenarios/unit-pack-catalog.json`

```json
{
  "version": 1,
  "packs": [
    {
      "id": "medsurg-5",
      "title": "Med-Surg — 5 patients",
      "blurb": "Floor meds, assessments, and slot pressure.",
      "url": "events/scenarios/medsurg-5.json",
      "department": "medsurg",
      "role": "unit-assignment",
      "selectable": true,
      "census": 5
    },
    {
      "id": "tele-4",
      "title": "Telemetry — 4 patients",
      "blurb": "Rhythm watch and bedside alarms with a mid-size census.",
      "url": "events/scenarios/tele-4.json",
      "department": "tele",
      "role": "unit-assignment",
      "selectable": true,
      "census": 4
    },
    {
      "id": "icu-2",
      "title": "ICU — 2 patients (higher acuity)",
      "blurb": "Smaller census, sicker starts — protect critical windows.",
      "url": "events/scenarios/icu-2.json",
      "department": "icu",
      "role": "unit-assignment",
      "selectable": true,
      "census": 2
    }
  ]
}
```

Rules:

- Display name on the dice screen is `title`. Use the existing scenario JSON `title` strings; do not invent parallel marketing names.
- Optional `blurb` is catalog-only (one line for the list). Okay to reuse the unit tile blurbs for these three.
- `url` is the same relative path already used in `?scenario=` (from `game/index.html`’s point of view).
- The landing list for a unit is: `selectable === true` && `role === "unit-assignment"` && `department` matches the tile.
- Do **not** add `how-to-play`, skill packs, `night-shift-default`, or `day-shift-medsurg` in v1.
- When a new assignment pack is authored, add a catalog row (and keep `title` in sync with the scenario JSON). Update `.agents/skills/add-shift-patient-pack` M4 / `reference.md` so future pack work does not forget the catalog.

### 5.2 Scenario JSON itself

No required schema change for v1. `id` + `title` already exist (`normalizePack` in `scenario-pack.js`). Optional later field: `shortTitle` or `blurb` on the pack JSON if you want a single source of truth — not needed to ship the picker.

### 5.3 Landing tile hooks

On each `.unit-tile` in `index.html`, add `data-department="medsurg" | "tele" | "icu"` so the picker does not have to infer department from the label text. Keep existing `data-href` as the default/fallback pack URL.

### 5.4 `GameConfig.scenario.availablePacks`

Optional cleanup (not required for the landing picker): comment or retarget this stale array at the new catalog so in-game maps do not keep advertising only the two old demo packs. Do not have `app.js` start reading the catalog for boot — boot still uses `?scenario=`.

---

## 6. Step-by-step changes per file

Implement in this order. Keep landing scripts as classic IIFEs (no `type="module"`) so they match `landing-census.js` / `landing-skill.js`.

### 6.1 `game/events/scenarios/unit-pack-catalog.json` (new)

Add the catalog in §5.1.

### 6.2 `index.html`

- Add `data-department` on the three unit tiles.
- Add a second `<dialog id="pack-dice-dialog" class="pack-dice-dialog" aria-labelledby="pack-dice-title">` after `#census-choice-dialog`. Suggested structure (ids may match this closely so CSS/JS stay obvious):

  - `#pack-dice-title` — “Choosing a pack”
  - `#pack-dice-lede` — unit + shift + census mode
  - `.pack-dice-layout` with `.pack-dice-stage` (die + `#pack-dice-name` + `#pack-dice-status`) and `#pack-dice-list` (`role="listbox"`)
  - `#pack-dice-pause`, `#pack-dice-start`, `#pack-dice-back`
  - `#pack-dice-live` — visually hidden `aria-live="polite"`

  List rows can be empty in HTML and filled by JS, or JS can replace the listbox contents on open.
- Bump the landing stylesheet query: `assets/css/landing.css?v=1.8` → `?v=1.9`.
- Add `<script src="assets/js/landing-pack-dice.js" defer></script>` **before** `landing-census.js` so the census script can call the picker.

### 6.3 `assets/js/landing-pack-dice.js` (new)

Classic IIFE, expose a small API on `window` (name is up to you; example: `window.RNLandingPackDice`):

- `open({ department, departmentLabel, pendingHref, mode, shift, hrefForPack })` — fetches/caches the catalog, filters packs, renders the list, starts the roll (or the one-pack / reduced-motion shortcut), shows the dialog.
- `close()` — stops timers, closes the dialog.

Implementation notes:

- Fetch `game/events/scenarios/unit-pack-catalog.json` with `cache: 'no-cache'` (same pattern as `landing-skill.js` and `LIBRARY_URL`).
- Keep roll state in module-scoped variables: `packs`, `currentIndex`, `landed`, `paused`, `timerId`, `targetIndex`, `navigating`.
- `hrefForPack(url)` should be provided by `landing-census.js` so shift/census query logic stays in one place (`hrefWithChoices` today builds from `pendingHref`; extend it or add `hrefWithChoicesForScenario(mode, scenarioUrl)` that sets `scenario` on that URL).
- CSS class hooks: `.is-rolling` on the stage, `.is-current` / `.is-landed` on options, `.is-paused` on the dialog or pause button.
- Die markup: pure HTML/CSS (pips or a simple cube). No canvas library, no new icon font, no images required. (In-game `.finger-stick-dice` / `.orders-trivial-dice` live in `declarative-tasks.css` and must **not** be reused here — those are task-row widgets inside the shift.)

### 6.4 `assets/js/landing-census.js`

Change `navigateWithCensus(mode)` so it does **not** assign `window.location.href` immediately.

- Close or keep the census dialog as you prefer; recommended: `closeChoice` visually, but **do not clear** the pending unit/href until the pack dialog’s Back, or pass a snapshot into `RNLandingPackDice.open` (cleaner). If Back needs to reopen the census dialog, keep `pendingHref` and `selectedShift` and call `openChoice` or `dialog.showModal()` again without resetting shift to night.
- Call the pack-dice `open(…)` with department from `data-department`, label from `.unit-tile__dept`, mode, shift, and an href builder.
- If `RNLandingPackDice` is missing (script failed), fall back to today’s direct navigation so the landing page cannot soft-lock.

Do not change shift-button behavior.

### 6.5 `assets/css/landing.css`

New rules next to the census-dialog block (~line 265). Include:

- Dialog + backdrop consistent with `.census-choice-dialog` / `::backdrop`.
- Two-column `.pack-dice-layout` and a stacked `@media (max-width: 720px)` variant.
- Die size, pip faces, roll/settle keyframes.
- List row highlight (`is-current` / `is-landed`), focus-visible rings, Start/Pause/Back using existing `.census-choice-btn` classes where possible.
- `@media (prefers-reduced-motion: reduce)` disabling die keyframes.

### 6.6 `.agents/skills/add-shift-patient-pack/SKILL.md` and `reference.md`

In M4 “Wire entry”, add: if the pack is a selectable unit-assignment pack, append it to `unit-pack-catalog.json` (id, title, url, department, role, selectable, census, optional blurb). Mention the catalog in the “Existing scenario packs” table.

### 6.7 Agent maps (at the implementer’s commit point, per `AGENTS.md`)

Update `AGENTS_CODE_REFERENCE-ui.md` § “Landing challenge games” / landing section: unit tiles open the census dialog, census modes open the pack-dice dialog, then navigation. List the new JS/CSS/catalog files in the file table. A one-line pointer in `AGENTS_CODE_REFERENCE.md` is enough if the flow paragraph changes.

### 6.8 Files that should stay untouched for this feature

- `game/assets/js/scenario-pack.js`, `app.js`, `patients.js`, `how-to-play.js`, `debrief.js`, `shift-kind.js` — boot, chrome title, tour, and debrief stay as they are.
- `assets/js/landing-skill.js` and the Six-patient night link — no dice.
- No `package.json` / CDN changes.

---

## 7. Acceptance criteria

1. From a unit tile, after choosing Night or Day and any of the four census modes, the pack-dice dialog opens instead of the game loading immediately.
2. With 2+ selectable packs for that unit, the die rolls, the side list highlight follows, and the roll stops on a fairly chosen pack after ~3s, with the pack title shown and announced once.
3. Pause freezes the current pack and enables Start shift; Resume starts a new roll; a list click/keyboard selection pauses and chooses that pack.
4. Start shift (or Enter) navigates to `game/index.html` with the chosen `scenario`, the same `speed-factor`, `shift`, `shift-starts`, and `census` (omitted when full) as today. The in-game `#scenario-pack-title` shows that pack’s title (plus shift / census subtitle as now).
5. Back / Escape returns to the census dialog with the previous shift and mode still available; Cancel from there returns to the tiles.
6. With only one selectable pack (current Med-Surg / Tele / ICU), there is no looping roll; the pack is named and Start is enabled immediately.
7. `prefers-reduced-motion: reduce` skips the roll, shows the list, and enables Start immediately.
8. How to play, skill Start/Test, Six-patient night, and direct `?scenario=` URLs are unchanged.
9. A new library is allowed when it fits. This pass did not add one.
10. A missing or invalid catalog does not soft-lock the landing page (fallback to the tile’s `data-href` pack, one-pack path).

---

## 8. Manual test checklist

Serve the repo the way you usually do (static server at the repo root so `game/events/scenarios/unit-pack-catalog.json` is fetchable).

**Happy path (one pack, current data)**

- [ ] Med-Surg → Night → Full load: dialog opens, title “Med-Surg — 5 patients”, no looping spin, Start enabled.
- [ ] Start shift: game boots, `#scenario-pack-title` includes “Med-Surg — 5 patients” and “night shift”. URL has `scenario=events/scenarios/medsurg-5.json`, `shift=night`, `shift-starts=1900`, and **no** `census` param.
- [ ] Repeat with Day + Full load: `shift=day`, `shift-starts=0700`; shell subtitle says day shift; med times remapped as today.
- [ ] No admission / Admission start / Admission middle: pack dialog still appears; after Start, URL includes `census=minus1` or `admitStart` or `admitMiddle`, and census hold / admit spawn still works.
- [ ] Same flows for Tele (`tele-4`, “Telemetry — 4 patients”) and ICU (`icu-2`, “ICU — 2 patients (higher acuity)”).

**Back / keyboard**

- [ ] Back and Escape from the pack dialog return to the census dialog; shift is still the one you picked (not reset to Night).
- [ ] Cancel / Escape on the census dialog returns to tiles; no navigation.
- [ ] Tab cycles only inside the pack dialog; Enter starts when Start is enabled; arrows do not error with a one-row list.

**Reduced motion**

- [ ] Enable OS reduced motion (or DevTools emulation): no die keyframes; pack already selected; Start enabled; Start still boots the game.

**Regression — other entry points**

- [ ] Six-patient night Start still goes straight to `night-shift-default.json` (no pack dialog).
- [ ] Skill library “Start a shift” and “Test skill” still go straight in.
- [ ] In a running shift, How to play still swaps to the tour pack and restores the live shift. Docs → How to play too.
- [ ] Opening `game/index.html` with no query still redirects to the landing page.
- [ ] Opening `game/index.html?scenario=events/scenarios/medsurg-5.json` still boots immediately (no landing dice).

**Catalog / future multi-pack (do this once before shipping if you temporarily add a second selectable Med-Surg row, then revert the fixture)**

- [ ] Two+ Med-Surg rows: die rolls, highlight follows, lands on a pre-chosen pack, name announced once (not every tick).
- [ ] Pause mid-roll; Start launches the frozen pack; Resume rolls again and can land on a different pack.
- [ ] Click / arrow-select a different list row after land; Start uses that pack, not the original land.
- [ ] After land, waiting does **not** auto-navigate.
- [ ] Break or rename the catalog file: Med-Surg Full load still offers the `data-href` pack (one-pack fallback) and can Start.

**Debrief / replay**

- [ ] Finish or Close a shift: no new buttons required; reloading the game URL replays the same pack without the dice; returning to the landing page and choosing Full load again opens the dice dialog.

---

## 9. Open questions

Recommended defaults are in **bold** so a coding agent can implement without waiting. Weng can override any of these.

1. **Auto-start after the die lands?** **No. Require Start shift / Enter.** Alternative: a ~4s countdown that Pause or a list click cancels.
2. **Should `day-shift-medsurg` or `night-shift-default` appear in the Med-Surg list?** **Not in v1.** They are a 6-patient day floor and the challenge night, not the tile’s 5-patient assignment. Opt in later with `selectable: true` if desired.
3. **Should the skill-library “Start a shift” or Six-patient night use this dice when multiple packs exist?** **Not in v1.** Skill already does a silent `packs[]` random in `pickSkillPack`. A later change could reuse the dialog.
4. **Debrief “Play again” / “New shift”?** **Do not add in this feature.** If added later: Play again = same URL (skip dice); New shift = landing or reopen the dialog.
5. **Should v1 author extra assignment packs just so the die has something to roll?** **No.** Ship the catalog + UI in the one-pack state; author more packs with `add-shift-patient-pack` as a follow-up.
6. **May the catalog be empty for a unit?** Treat it as the tile fallback pack (one-pack path).
7. **Display names:** use existing pack `title` fields. Blurbs are optional catalog copy.

---

## 10. Suggested commit message (for the implementer)

After the feature is verified and `AGENTS_CODE_REFERENCE-ui.md` is updated (per `AGENTS.md` commit rules):

```text
feat(landing): add a pauseable dice picker for unit assignment packs
```

Do not push or open a pull request unless Weng asks.

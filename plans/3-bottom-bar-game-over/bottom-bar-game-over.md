---
name: Bottom bar game over
overview: Remove the live status/score/census footer so the event log and queue slots fill the bottom chrome; track cheats and challenge fails during play; replace the immediate long debrief with a short Won/Lost performance meter (4 tiers), then optional expandable teaching debrief that includes question fails.
todos:
  - id: remove-status-bar
    content: "Remove #shell-status-bar; single-row bottom for log + slots; retarget/no-op live status/score/census writers"
    status: completed
  - id: track-cheats-fails
    content: Add cheatsUsed + challengeFails/Passes counters; wire cheatChallenge + recordChallengeOutcome
    status: completed
  - id: performance-meter
    content: "Config + resolvePerformanceBand: Off pace / Getting by / Steady charge / Sharp shift; Won only for top two"
    status: completed
  - id: end-screen-debrief
    content: Short Won/Lost modal with meter + counts; Show debrief expands teaching + question-fail block
    status: completed
  - id: verify-maps
    content: Verify layout + end flow; refresh UI code map at commit point
    status: completed
isProject: false
---

# Bottom chrome + Game Over performance meter

## Locked product rules

- **Performance meter (4 tiers)** from final practice score (existing point hooks stay). Average-or-below = **Lost**; Professional-or-above = **Won**.
- **Tier names** (practice framing, not competency claims):

| Tier | Id | Score band (reuse current thresholds) | Result |
|------|----|----------------------------------------|--------|
| Off pace | `off-pace` | &lt; 70 | Lost |
| Getting by | `getting-by` | 70–89 | Lost |
| Steady charge | `steady-charge` | 90–109 | Won |
| Sharp shift | `sharp-shift` | ≥ 110 | Won |

- **Short end screen first:** title (Game Over — Won / Lost), meter highlight, **Score**, counts (**Too late**, completed, missed/open, **Cheated**).
- **“Show debrief”** expands into today’s teaching content; **challenge question fails** are listed/counted there (not only on the short card).
- **Too late** = overdue/late task count (existing `summary.late`).
- **Cheated** = each `cheatChallenge()` invocation.

```mermaid
flowchart TD
  shiftEnd[Shift timer GAME_OVER] --> finalize[finalizeShiftScore + counts]
  finalize --> band[resolvePerformanceBand]
  band --> shortUI[Short Won or Lost modal]
  shortUI -->|Show debrief| fullDebrief[Teaching lists + question fails]
  shortUI -->|Close| dismiss[Close modal]
```

## Implementation sequence

### 1. Remove live bottom status bar; reclaim space for events + slots

Touch: [`game/index.html`](game/index.html), [`game/assets/css/shell.css`](game/assets/css/shell.css), [`game/assets/js/patients.js`](game/assets/js/patients.js), [`game/assets/js/scoring.js`](game/assets/js/scoring.js), [`game/assets/js/shell-chrome.js`](game/assets/js/shell-chrome.js), [`game/assets/js/sepsis-system.js`](game/assets/js/sepsis-system.js), [`game/assets/js/media-placeholders.js`](game/assets/js/media-placeholders.js), [`game/assets/js/game-config.js`](game/assets/js/game-config.js) selectors if unused.

- Delete `#shell-status-bar` (message / `#shell-score` / census·slots meta) from the footer in `index.html`.
- Restyle `#shell-bottom` as a **single-row** grid: `#shift-history-log` | `.slot-cluster` only (drop the status row). Lower `--shell-bottom-height` defaults slightly if the removed row frees vertical space so log/slots sit flush to the viewport bottom.
- Mobile (`max-width: 900px`): keep FAB-floated log/slots; stop reserving status-bar height; adjust `bottom: calc(var(--shell-bottom-height) + …)` offsets that currently assume the thin status strip.
- Stop writing live score/census into removed DOM: `paintScoreChrome` / `showLiveScoreCue` no longer target `#shell-score`; `updateCensusMeta` no-ops or is removed; `setStatusMessage` becomes a no-op or only appends important lines to the shift log (pause/peek can stay log-only — no permanent footer line).

### 2. Track cheats + challenge fails in game-state

Touch: [`game/assets/js/game-state.js`](game/assets/js/game-state.js), [`game/assets/js/challenges/challenge-gate.js`](game/assets/js/challenges/challenge-gate.js), [`game/assets/js/scoring.js`](game/assets/js/scoring.js).

- Add thin counters on score (or a sibling slice), e.g. `cheatsUsed`, `challengeFails`, `challengePasses`; reset on score init / new shift.
- Increment **cheats** at the start of `cheatChallenge()` (once per press).
- Increment **fails/passes** inside `recordChallengeOutcome` when `passed` is false/true (covers question losses for debrief).

### 3. Performance meter API (replace soft band labels)

Touch: [`game/assets/js/game-config.js`](game/assets/js/game-config.js) `scoring.outcomes`, [`game/assets/js/scoring.js`](game/assets/js/scoring.js).

- Replace four outcome labels with the tier table above; keep mins aligned to 0 / 70 / 90 / 110.
- Extend `resolvePracticeOutcome` (or rename to `resolvePerformanceBand`) to return `{ id, label, result: 'won'|'lost', total, … }`.
- Late pressure: keep a light nudge (e.g. ≥3 too-lates can demote one tier when not already `off-pace`) so the meter reflects schedule pain, not points alone.

### 4. Short Won/Lost screen + expandable debrief

Touch: [`game/assets/js/debrief.js`](game/assets/js/debrief.js), [`game/assets/js/app.js`](game/assets/js/app.js) (`handleGameOver` stays the entry), optional thin CSS in [`game/assets/css/shell.css`](game/assets/css/shell.css) or `app.css`.

- `showPrioritizationDebrief()` opens a **short** modal:
  - Title: `Game Over — Won` or `Game Over — Lost`
  - Horizontal 4-step meter with current tier marked
  - Stats row: Score · Too late N · Completed N · Missed N · Cheated N
  - Footer: `Show debrief` | `Close`
- `Show debrief` swaps/expands body to existing teaching HTML **plus** a “Perform challenges” block: fails count, passes count, and short notes when fails &gt; 0 (“Wrong answers docked practice points — review expected answers from challenge feedback”).
- Do not auto-open the bare `modalConfigs.gameOver` failure string; keep debrief as the sole end UI (current `app.handleGameOver` path).

### 5. Verify + maps at commit point

- Manual/AUTO: load shift shell — footer has log + slots only, no Score/Census strip; slots/log reach bottom on desktop; mobile FABs still clear the dock.
- End shift early or wait for game-over hook — Won/Lost + meter + counts; expand debrief shows late lists and challenge-fail section; cheat once mid-challenge and confirm Cheated increments.
- If this lands as a coherent commit: refresh [`AGENTS_CODE_REFERENCE-ui.md`](AGENTS_CODE_REFERENCE-ui.md) (bottom region / status bar / debrief end screen) per map rules, then suggest commit.
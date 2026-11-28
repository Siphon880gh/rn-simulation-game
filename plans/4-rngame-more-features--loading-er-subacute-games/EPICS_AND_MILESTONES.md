# Epics and milestones — loading picker, Emergency, Subacute

**Status:** Implemented in the working tree. Browser checks passed for the dice countdown, back-to-census, Emergency, Subacute, debrief replay, Six-patient night, the skill library, catalog fallback, reduced motion, and the how-to-play tour.

Source plan: [rngame-more-features--loading-er-subacute-games.md](rngame-more-features--loading-er-subacute-games.md)

This track lives in this folder. It does not replace `.agents/state.json`.

## Decisions locked from the clarifying answers

- Scope is the whole folder name: the loading / pack picker, an Emergency unit, and a Subacute unit.
- After the die lands, show the pack name, then a **2 second** countdown, then open the game. **Start shift** skips the wait. **Pause** stops the countdown. **Back** returns to the census dialog and keeps the shift that was picked.
- One pack for a unit is enough. The die still settles on that pack. **All packs** expands the list; with one pack, that row is the only row.
- Every pack has a display name. A missing title becomes a unique `Assignment <id>`.
- Skill library Start a shift and Test skill do not use the dice. Six-patient night stays a direct link.
- Debrief gains **Play again** (reload the same game URL, no dice) and **New shift** (return to the landing page).
- New libraries are allowed when they fit. This pass kept landing scripts as classic IIFEs and reused the shift shell, task attributes, and scene themes.

## How the new units fit this sim

The sim is a compressed 12-hour assignment with a fixed census, timed tasks, and three attention slots. It is not a streaming waiting room. Emergency and Subacute are new assignment tiles on that same loop.

Floor practice, adapted to that loop:

| Unit | `department` / theme | Census | What the shift feels like |
|------|----------------------|--------|---------------------------|
| Emergency | `ed` (scene theme already exists) | 4 | One pod for the night: chest pain, sepsis, asthma, and one arrival held for the lighter census modes. Time-critical treatment beats a long med pass. Delegation labels aides as ED techs. |
| Subacute | `subacute` (new scene theme) | 5 | Skilled / rehab assignment: hip precautions and turns, a wound plus IV antibiotic, stable heart failure, tube feeds with accuchecks, and one skilled admission held for the lighter census modes. CNAs stay the floor delegation model. Fewer sudden crises than Emergency or ICU. |

Packs are night-authored. Day shift still remaps times the way Med-Surg already does. The last patient id is the one census modes can hold back.

## Epic A — Pack dice loading screen

1. Add `game/events/scenarios/unit-pack-catalog.json` for selectable unit-assignment packs.
2. Add `data-department` on unit tiles and `#pack-dice-dialog` on the landing page.
3. Add `assets/js/landing-pack-dice.js`: fetch the catalog, roll, pause, list pick, 2s countdown, reduced motion, one-pack settle, catalog-failure fallback to the tile `data-href`.
4. Change `assets/js/landing-census.js` so a census choice opens the dice dialog instead of navigating. If the dice script is missing, keep today’s direct navigation.
5. Style the dialog in `assets/css/landing.css` with the landing fonts and colors.
6. Note the catalog in `.agents/skills/add-shift-patient-pack` so a later unit pack is listed.

## Epic B — Debrief replay

1. Add **Play again** and **New shift** to both game-over footers in `game/assets/js/debrief.js`.
2. Play again reloads the current URL. New shift goes to the landing page.

## Epic C — Emergency assignment

1. Author fictional patients `nia`, `odin`, `fern`, `wade` (Wade is last, so admission modes can hold him).
2. Add `game/events/scenarios/ed-4.json` and a catalog row.
3. Add the Emergency tile. Brand label `ED` already exists. Scene theme `ed` already exists.
4. ED delegation uses the floor aide schedule with the label **ED tech**.

### Condition → tasks

| Id | Diagnosis | Tasks |
|----|-----------|--------|
| nia | Chest pain, rule-out ACS | 12-lead review, aspirin identity check, pain reassessment; troponin call at 2100 |
| odin | Sepsis, urinary source | Cultures before antibiotic, lactate check, ceftriaxone IVPB, Q4H sepsis screen |
| fern | Asthma exacerbation | Breathing assessment, albuterol, steroid, later reassessment |
| wade | Ankle fracture, pod arrival | Pain medication and circulation check. Held when the player did not pick full load |

## Epic D — Subacute assignment

1. Author fictional patients `helen`, `marcos`, `sylvia`, `arthur`, `leona` (Leona is last).
2. Add `game/events/scenarios/subacute-5.json`, catalog row, scene theme, and brand label **Subacute**.
3. Add the Subacute tile. Delegation stays floor CNAs.

### Condition → tasks

| Id | Diagnosis | Tasks |
|----|-----------|--------|
| helen | Hip repair, assist to turn | Q2H turns, pain medication, heparin |
| marcos | Pressure injury plus IV antibiotic | Wound check, vancomycin IVPB |
| sylvia | Stable heart failure | Furosemide, breathing / fluid check, potassium |
| arthur | Diabetes plus tube feed | Accuchecks; hypoglycemia call at 2030 |
| leona | Skilled admission, cellulitis | Admission checklist, then cefazolin. Held when the player did not pick full load |

## Verify each epic before the next

- Node: catalog and scenario JSON parse; every pack patient id exists in `patients.js` and has HTML.
- Browser: unit tile → census → dice names the pack → countdown or Start opens the game with the same shift and census query as today. Back keeps the chosen shift. Emergency and Subacute boot their own patients and titles. Skill library and Six-patient night skip the dice. Debrief footers contain Play again and New shift.

## Epic E — Emergency areas

The Emergency tile opens an area choice, not the floor census modes. Each area has its own pack: triage, resuscitation, main pod, fast track, behavioral health, and pediatrics. Shift type still applies. The dice then names that area’s pack.

## Out of scope

- Extra assignment packs only to make the die cycle through many rows.
- `day-shift-medsurg.json` and `night-shift-default.json` inside the unit dice list.
- Dice on the skill library.
- New debrief scoring rules.

# Panel review — RN shift sim (landing, Emergency, Subacute, LTAC)

Backup before these changes: `f0d4138`.

## Who the app is for

Students and new nurses who need to practice **who to see first** across a real assignment, under a clock, with only a few things in progress at once. Vendor sims they already know:

| Product | What users get | Pain that remains |
|---------|----------------|-------------------|
| vSim / Shadow Health | One patient, guided, then a quiz | No census, no “I’m stuck in this room” |
| Swift River | Several patients as priority cards | Multiple choice, not doing the work |
| UbiSim / Oxford Medical Simulation | VR scenario, small team | Headset, cost, not a full assignment |

This app sits between those: a browser shift with a census, three slots, and a debrief. It is not a charting EHR and not a VR sim.

## Panel

1. **Project manager** — competitor users, completeness, flow
2. **Learning designer** — what a student can practice
3. **ED nurse** — emergency areas and charting
4. **Subacute / LTAC nurse** — ratios and what a shift feels like
5. **UI designer** — landing, dice, header, 16 tabs
6. **Skeptical student** — what breaks on the first try

## What is already strong

- Unit, then census or area or workload, then a named pack. The player can see what they chose.
- Emergency is an area, not “the whole department.”
- Subacute choices show the real ranges. LTAC stays a small hospital assignment.
- Play again and New shift exist. How to play no longer covers the clock.
- Test mode can be overridden from the front page.

## What would fail

- Emergency still used the floor pair: Shift assessment, then Chart assessment. That is an inpatient ritual. Triage, a resuscitation, and a fast-track visit do not chart that way.
- A full shift assessment locks the whole queue. On a 12- to 16-patient subacute board, that lock makes the rest of the shift unplayable.
- A 16-patient tab strip is still a hard UI. The short assessment does not fix finding a patient. That is the next interface problem, not another pack.

## Prioritized changes

1. **Done in this pass.** Emergency charting is one visit note, named for the area (triage, resuscitation, visit, safety, pediatric, or focused ED). No second chart task. It does not lock the queue.
2. **Done in this pass.** Short shift assessments on subacute, fast track, and any pack of 8 or more patients stay at 4 minutes plus a 5-minute chart, and they no longer demand an empty queue.
3. **Next, not this pass.** A compact census for boards over about 8 patients, so the player is not hunting through a tab strip. ICU, telemetry, Med-Surg, and LTAC keep the full exclusive assessment.

/**
 * E17.M1: Oral care Q4h (2nd round informational, done by RT).
 */
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import { addMinutesToHhmm as addMinutesToMilitaryTime } from './availability-windows.js';
import { registerPatientInitHook, createIdempotentTask } from './shift-features.js';
import { registerWaitEventDef } from './wait-events.js';

let initialized = false;

export const RT_ORAL_CARE_NOTE = 'Note: Respiratory therapy (RT) does this round of oral care.';

export function seedOralCareTasksForPatient(patient) {
  if (!patient?.id) return [];
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();
  const dx = String(patient.diagnosis || '').toLowerCase();
  const needsOralCare =
    dept === 'icu' ||
    dept === 'subacute' ||
    /vent|trach|intubat|pneumon|stroke|dysphag|sepsis/.test(dx);
  if (!needsOralCare) return [];

  const shiftStart = gameState.getStateSlice('game')?.startTime ?? 1900;
  const created = [];
  // 3 rounds across a 12h shift: +60m (round 1 RN), +300m (round 2 RT informational), +540m (round 3 RN)
  const offsets = [
    { round: 1, offset: 60, byRt: false },
    { round: 2, offset: 300, byRt: true },
    { round: 3, offset: 540, byRt: false }
  ];

  for (const r of offsets) {
    const sched = addMinutesToMilitaryTime(shiftStart, r.offset);
    const exp = addMinutesToMilitaryTime(sched, 120);
    const id = `${patient.id}-oral-care-r${r.round}`;
    const task = createIdempotentTask({
      id,
      type: 'assessment',
      name: r.byRt ? `Oral care Q4h (Round ${r.round} — RT)` : `Oral care Q4h (Round ${r.round})`,
      patientId: patient.id,
      scheduled: sched,
      expire: exp,
      durationMins: r.byRt ? 0 : 6,
      status: r.byRt ? 'completed' : 'active',
      description: r.byRt
        ? RT_ORAL_CARE_NOTE
        : 'Perform oral care (suction/swab/CHX per unit protocol) Q4h to reduce aspiration & VAP risk.',
      metadata: {
        kind: 'oral-care',
        round: r.round,
        informational: r.byRt,
        handledBy: r.byRt ? 'RT' : 'RN',
        note: r.byRt ? RT_ORAL_CARE_NOTE : ''
      }
    });
    if (task) created.push(task);
  }
  return created;
}

/**
 * E17.M3: Glucometer random wait events.
 */
export function registerGlucometerWaitEvents() {
  registerWaitEventDef({
    id: 'glucometer-looking',
    label: 'Looking for glucometers',
    durationMins: 10,
    chance: 0.25,
    mode: 'either',
    toastMessage: 'Delay (+10 min): Looking for an available glucometer on the unit.',
    taskTitle: 'Looking for glucometers',
    match: (task) => /accucheck|bloods*glucose|glucometer/i.test(String(task?.name || ''))
  });
  registerWaitEventDef({
    id: 'glucometer-qa-due',
    label: 'QA due glucometers',
    durationMins: 5,
    chance: 0.2,
    mode: 'either',
    toastMessage: 'Delay (+5 min): Glucometer QC/QA control test is due before scanning.',
    taskTitle: 'QA due glucometers',
    match: (task) => /accucheck|bloods*glucose|glucometer/i.test(String(task?.name || ''))
  });
}

export function initOralCareAndGlucometer() {
  if (initialized) return;
  initialized = true;
  registerPatientInitHook('e17-oral-care', (patient) => {
    seedOralCareTasksForPatient(patient);
  });
  registerGlucometerWaitEvents();
}

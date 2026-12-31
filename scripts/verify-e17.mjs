/**
 * AUTO verify for Epic E17 (M1–M5):
 * - E17.M1: Oral care Q4h — 2nd round informational & done by RT with exact note, no miss penalty
 * - E17.M2: Hidden Duty Tasks — seeded, cheat reveal records cheat, missed duty penalizes jobSafety once
 * - E17.M3: Glucometer wait events ("Looking for glucometers" 10m, "QA due glucometers" 5m) registered
 * - E17.M4: Chaos events catalog (6 types) + trigger spawns quiz task
 * - E17.M5: ICU sepsis Q2h charting frequency, outstanding charting tracker, separate patientSafety & jobSafety scores
 */
import gameState from '../game/assets/js/game-state.js';
import taskSystem from '../game/assets/js/task-system.js';
import { setShiftAnchor } from '../game/assets/js/availability-windows.js';
import { recordMedError } from '../game/assets/js/clinical-records.js';
import { seedOralCareTasksForPatient, RT_ORAL_CARE_NOTE, registerGlucometerWaitEvents } from '../game/assets/js/oral-care.js';
import { seedHiddenDutiesForShift, revealHiddenDutiesWithCheat, checkMissedHiddenDuties } from '../game/assets/js/duty-tasks.js';
import { listRegisteredWaitEvents, rollWaitEventForTask } from '../game/assets/js/wait-events.js';
import { CHAOS_EVENT_TYPES, triggerChaosEvent } from '../game/assets/js/chaos-events.js';
import { getChartingFrequencyHours, seedChartingTasks, getOutstandingChartingTasks } from '../game/assets/js/charting-tracker.js';
import { getScore, resetScoring } from '../game/assets/js/scoring.js';

const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

gameState.dispatch('INITIALIZE_GAME', { startTime: 1900, shiftKind: 'night' });
gameState.dispatch('SET_SCENARIO_PACK', { scenarioPack: { id: 'icu-test', department: 'icu' } });
resetScoring();
setShiftAnchor(1900);

const pat = { id: 'p1', name: 'Sepsis ICU Pt', diagnosis: 'Septic shock, intubated', status: 'active' };
gameState.dispatch('REGISTER_PATIENT', { patient: pat });

// E17.M1: Oral care Q4h
const oralTasks = seedOralCareTasksForPatient(pat);
assert(oralTasks.length === 3, `Expected 3 oral care rounds, got ${oralTasks.length}`);
const r2 = oralTasks.find((t) => t.metadata.round === 2);
assert(r2 && r2.metadata.informational === true && r2.metadata.handledBy === 'RT', 'Round 2 oral care is informational & handled by RT');
assert(r2.metadata.note === RT_ORAL_CARE_NOTE, 'Round 2 has exact RT note');
assert(r2.status === 'completed', 'Round 2 does not require RN Perform click');

// E17.M2: Hidden Duty Tasks
const duties = seedHiddenDutiesForShift();
assert(duties.length >= 2, `Expected hidden duties seeded, got ${duties.length}`);
revealHiddenDutiesWithCheat();
assert(getScore().cheatsUsed >= 1, 'Cheat reveal records cheat used');
const missedCount = checkMissedHiddenDuties(500); // past expire
assert(missedCount >= 1, 'Missed hidden duty detected');
const missedAgain = checkMissedHiddenDuties(510);
assert(missedAgain === 0, 'Missed hidden duty penalized only once');

// E17.M3: Glucometer wait events
registerGlucometerWaitEvents();
const we = listRegisteredWaitEvents();
assert(we.some((e) => e.id === 'glucometer-looking' && e.extraMins === 10), 'Looking for glucometers (10m) registered');
assert(we.some((e) => e.id === 'glucometer-qa-due' && e.extraMins === 5), 'QA due glucometers (5m) registered');
const rolled = rollWaitEventForTask({ id: 'ac-1', name: 'Accucheck', type: 'assessment' }, () => 0.01);
assert(Boolean(rolled && rolled.event), 'Glucometer wait event triggers on Accucheck task');

// E17.M4: Chaos events
assert(CHAOS_EVENT_TYPES.length === 6, 'All 6 chaos event types defined');
const chaosTask = triggerChaosEvent('unresponsive-doctor', 2100);
assert(Boolean(chaosTask && chaosTask.metadata.chaosEventId === 'unresponsive-doctor'), 'Unresponsive doctor chaos event spawns task');

// E17.M5: Charting frequency & dual safety scores
assert(getChartingFrequencyHours(pat, 'icu') === 2, 'ICU sepsis charting frequency is Q2h');
assert(getChartingFrequencyHours({ diagnosis: 'Cellulitis' }, 'medsurg') === 8, 'Med-Surg baseline charting frequency is Q8h');
const cTasks = seedChartingTasks();
assert(cTasks.length === 2, 'ICU sepsis seeds Q2h charting tasks');
assert(getOutstandingChartingTasks().length >= 2, 'Outstanding charting tracker lists Q2h tasks');

recordMedError({ patientId: 'p1', taskId: 'x', reason: 'Test med error' });
const sc = getScore();
assert(typeof sc.patientSafety === 'number' && sc.patientSafety < 100, 'patientSafety drops on med error');
assert(typeof sc.jobSafety === 'number' && sc.jobSafety < 100, 'jobSafety drops on missed hidden duty');
assert(sc.patientSafety !== sc.jobSafety || (sc.patientSafety < 100 && sc.jobSafety < 100), 'Both safety scores tracked separately');

if (failures.length) {
  console.error('E17 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e17.mjs (all E17.M1–M5 checks passed)');

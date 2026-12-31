/**
 * AUTO verify for Epic E19 (M1–M5):
 * - E19.M1: Tele SBAR vs printed strip comparison (seeded on tele only)
 * - E19.M2: Subacute report (bathing, G-tube, vents/trachs) + crushing meds quiz (seeded on subacute only)
 * - E19.M3: ER chest-pain case (EKG, MONA, ED-med check, serial troponins) + isolated replay
 * - E19.M4: General transfer & discharge flow, mobility/bed safety quiz, clean task closure (CLOSED, not missed)
 * - E19.M5: All 7 specific clinical cases defined & playable
 */
import gameState from '../game/assets/js/game-state.js';
import taskSystem from '../game/assets/js/task-system.js';
import { setShiftAnchor } from '../game/assets/js/availability-windows.js';
import { initTeleHandoff, seedTeleHandoffTask } from '../game/assets/js/tele-handoff.js';
import { initSubacuteReport, seedSubacuteTasks } from '../game/assets/js/subacute-report.js';
import { initErCases, seedErChestPainCase, replayErCase } from '../game/assets/js/er-cases.js';
import { initDispositionSystem, closeRemainingTasksForDisposition, seedDispositionTaskForLastPatient } from '../game/assets/js/disposition-system.js';
import { initClinicalCases, seedSpecificClinicalCaseForShift } from '../game/assets/js/clinical-cases.js';
import { SPECIFIC_CLINICAL_CASES } from '../game/assets/js/clinical-data/specific-cases.js';
import { buildQuizSequenceForTask } from '../game/assets/js/challenges/skills/clinical-sequence/challenge.js';

const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

gameState.dispatch('INITIALIZE_GAME', { startTime: 1900, shiftKind: 'night' });
setShiftAnchor(1900);
initTeleHandoff();
initSubacuteReport();
initErCases();
initDispositionSystem();
initClinicalCases();

const p1 = { id: 'p1', name: 'Pat One', diagnosis: 'Chest Pain', status: 'active' };
const p2 = { id: 'p2', name: 'Pat Two', diagnosis: 'COPD', status: 'active' };
gameState.dispatch('REGISTER_PATIENT', { patient: p1 });
gameState.dispatch('REGISTER_PATIENT', { patient: p2 });

// E19.M1: Tele SBAR vs strip
gameState.dispatch('SET_SCENARIO_PACK', { pack: { id: 'tele-4', department: 'tele' } });
const teleTask = seedTeleHandoffTask();
assert(Boolean(teleTask), 'Tele SBAR vs strip seeds on tele');
assert(buildQuizSequenceForTask(teleTask).length >= 1, 'Tele SBAR quiz builds steps');

// E19.M2: Subacute report & crushing meds
gameState.dispatch('SET_SCENARIO_PACK', { pack: { id: 'subacute-5', department: 'subacute' } });
const subTasks = seedSubacuteTasks();
assert(subTasks.length === 2, 'Subacute seeds report + crushing meds tasks');
assert(buildQuizSequenceForTask(subTasks[0]).length >= 1, 'Subacute report quiz builds steps');
assert(buildQuizSequenceForTask(subTasks[1]).length === 2, 'Subacute crush meds quiz builds 2 steps');

// E19.M3: ER chest-pain case & isolated replay
gameState.dispatch('SET_SCENARIO_PACK', { pack: { id: 'ed-4', department: 'ed' } });
const erTask = seedErChestPainCase();
assert(Boolean(erTask), 'ER chest pain case seeds on ed');
assert(buildQuizSequenceForTask(erTask).length === 4, 'ER chest pain covers EKG, MONA, ED-med check, serial troponins (4 steps)');
taskSystem.completeTask(erTask.id);
assert(gameState.getStateSlice('tasks').get(erTask.id).status === 'completed', 'ER task completed');
const replayed = replayErCase(erTask.id);
assert(replayed && replayed.status === 'active' && replayed.metadata.replayCount === 1, 'Isolated ER case replay resets task to active');

// E19.M4: Disposition, mobility, bed safety & clean task closure
const dispTask = seedDispositionTaskForLastPatient();
assert(Boolean(dispTask), 'Disposition mobility/bed safety task seeds');
assert(buildQuizSequenceForTask(dispTask).length === 3, 'Disposition quiz has mobility, bed safety, and transfer/DC steps');
const openT = taskSystem.createTask({ id: 'p2-extra-med', type: 'med', name: 'Extra Med', patientId: 'p2', scheduled: 2200, expire: 2300, durationMins: 5, status: 'active' });
const closedCount = closeRemainingTasksForDisposition('p2', 'Discharged home');
assert(closedCount >= 1, 'Clean task closure closes remaining active tasks');
assert(gameState.getStateSlice('tasks').get('p2-extra-med').status === 'closed', 'Closed task has status closed (not missed)');

// E19.M5: All 7 specific clinical cases
assert(SPECIFIC_CLINICAL_CASES.length === 7, `Expected 7 specific clinical cases, got ${SPECIFIC_CLINICAL_CASES.length}`);
for (const sc of SPECIFIC_CLINICAL_CASES) {
  const seq = buildQuizSequenceForTask({ id: 't-' + sc.id, name: sc.title, metadata: { kind: 'specific-clinical-case', caseId: sc.id } });
  assert(seq.length === 1 && Boolean(seq[0].correct), `Specific case ${sc.id} builds valid quiz step`);
}
const seededSc = seedSpecificClinicalCaseForShift();
assert(Boolean(seededSc), 'Specific clinical case seeds for shift');

if (failures.length) {
  console.error('E19 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e19.mjs (all E19.M1–M5 checks passed)');

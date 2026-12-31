/**
 * AUTO verify for Epic E16 (M1–M7):
 * - E16.M1: hold any med, hold icon/status, BP/HR/K+ parameter check, error on giving should-be-held med
 * - E16.M2: Accucheck before Solu-Medrol prerequisite
 * - E16.M3: Zosyn shake-powder question ONLY on Zosyn tasks
 * - E16.M4: B. Braun DUPLEX® dual-chamber IVPB bag hotspot (2 spots)
 * - E16.M5: Morphine Carpuject quiz (calc + sequence) ONLY on carpuject tasks
 * - E16.M6: NPO quiz for any procedure; CT abdomen/pelvis without contrast is NOT NPO & spawns no NPO prep tasks
 * - E16.M7: IV tubing 1-day vs 4-day, ECG axis & leads match Qs, fever rolling 24h dose check
 */
import { GameConfig } from '../game/assets/js/game-config.js';
import gameState from '../game/assets/js/game-state.js';
import taskSystem from '../game/assets/js/task-system.js';
import { setShiftAnchor } from '../game/assets/js/availability-windows.js';
import { recordPatientVitals, recordMedAdmin, getClinicalState } from '../game/assets/js/clinical-records.js';
import {
  holdMedicationTask,
  unholdMedicationTask,
  evaluateMedicationHold,
  checkAdministrationSafetyOnGive,
  createSoluMedrolWithAccucheck,
  evaluateFeverAntipyretic,
  registerMedicationQuizRules
} from '../game/assets/js/medication-safety.js';
import {
  buildQuizSequenceForTask,
  gradeSequenceStep
} from '../game/assets/js/challenges/skills/clinical-sequence/challenge.js';
import {
  buildNpoQuizStepsForAllProcedures,
  ensureNpoQuizForPatient,
  findProcedureInCatalog
} from '../game/assets/js/npo-procedures.js';
import { ecgBasicsSkillBank } from '../game/assets/js/challenges/skills/skill-mcq/banks/ecg-basics.js';

const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

gameState.dispatch('INITIALIZE_GAME', { startTime: 1900 });
setShiftAnchor(1900);
registerMedicationQuizRules();

const pat = { id: 'p1', name: 'Test Pat', diagnosis: 'Hypertension', status: 'active' };
gameState.dispatch('REGISTER_PATIENT', { patient: pat });

// E16.M1: hold med & parameter check
recordPatientVitals('p1', { bp: '88/54', hr: 72 }, 1900, 'initial');
const lis = taskSystem.createTask({ id: 't-lis', type: 'med', name: 'Lisinopril 10 mg PO', patientId: 'p1', scheduled: 1900, expire: 2000, durationMins: 5, status: 'active' });
assert(evaluateMedicationHold(lis).shouldHold === true, 'Lisinopril should be held when SBP 88 < 100');
const errRes = checkAdministrationSafetyOnGive(lis);
assert(errRes.error === true, 'Giving should-be-held med records error');
assert(getClinicalState().medErrors.length === 1, 'Exactly one med error recorded');

assert(holdMedicationTask('t-lis', 'SBP < 100') === true, 'holdMedicationTask succeeds');
assert(gameState.getStateSlice('tasks').get('t-lis').status === GameConfig.tasks.statuses.HELD, 'Status becomes held');
assert(unholdMedicationTask('t-lis') === true, 'unholdMedicationTask restores active');
assert(gameState.getStateSlice('tasks').get('t-lis').status === GameConfig.tasks.statuses.ACTIVE, 'Status restored to active');

// E16.M2: Accucheck before Solu-Medrol
const { acTask, medTask } = createSoluMedrolWithAccucheck({ patientId: 'p1', scheduled: 2000 });
assert(medTask.metadata.requiresCompletedTaskId === acTask.id, 'Solu-Medrol requires linked Accucheck');
assert(!taskSystem.isPrerequisiteMet(medTask), 'Solu-Medrol blocked before Accucheck completed');
taskSystem.completeTask(acTask.id);
assert(taskSystem.isPrerequisiteMet(medTask), 'Solu-Medrol allowed after Accucheck completed');

// E16.M3: Zosyn ONLY
const zosynSteps = buildQuizSequenceForTask({ id: 'z1', type: 'med', name: 'Zosyn 4.5 g IVPB', metadata: { route: 'ivpb' } });
assert(zosynSteps.some((s) => s.id === 'zosyn-shake-powder'), 'Zosyn IVPB includes shake-powder step');
const cefSteps = buildQuizSequenceForTask({ id: 'c1', type: 'med', name: 'Ceftriaxone 1 g IVPB', metadata: { route: 'ivpb' } });
assert(!cefSteps.some((s) => s.id === 'zosyn-shake-powder'), 'Ceftriaxone does NOT include Zosyn shake-powder step');

// E16.M4: B. Braun DUPLEX® dual-chamber IVPB bag hotspot
const duplexStep = cefSteps.find((s) => s.id === 'braun-duplex-seal');
assert(Boolean(duplexStep), 'IVPB includes DUPLEX step');
assert(duplexStep.prompt.includes('B. Braun DUPLEX® dual-chamber IVPB bag'), 'Prompt names B. Braun DUPLEX® dual-chamber IVPB bag');
assert(!gradeSequenceStep(duplexStep, ['seal-upper']).passed, '1 spot does not pass DUPLEX');
assert(!gradeSequenceStep(duplexStep, ['seal-upper', 'outer-left']).passed, 'Wrong spot does not pass DUPLEX');
assert(gradeSequenceStep(duplexStep, ['seal-upper', 'seal-lower']).passed, 'Both seal spots pass DUPLEX');

// E16.M5: Morphine Carpuject ONLY on device=carpuject
const carpSteps = buildQuizSequenceForTask({ id: 'm1', type: 'med', name: 'Morphine 2 mg IVP', metadata: { device: 'carpuject', orderedMg: 2, concMgPerMl: 4 } });
assert(carpSteps.length === 2 && carpSteps[0].correct === 0.5, 'Carpuject calc 2mg / 4mg/mL = 0.5 mL');
const dripSteps = buildQuizSequenceForTask({ id: 'm2', type: 'iv', name: 'Morphine drip', metadata: {} });
assert(!dripSteps.some((s) => s.id === 'carpuject-calc'), 'Non-carpuject morphine does not trigger Carpuject quiz');

// E16.M6: NPO by procedure (CT abd/pelvis w/o contrast is NOT NPO)
const ctProc = findProcedureInCatalog('CT abdomen and pelvis without contrast');
assert(ctProc && ctProc.requiresNpo === false, 'CT abdomen and pelvis without contrast is NOT NPO');
const npoSteps = buildNpoQuizStepsForAllProcedures('CT abdomen and pelvis without contrast');
assert(npoSteps.length >= 5, 'NPO quiz covers all catalog procedures');
assert(npoSteps.find((s) => s.id === 'npo-proc-ct-abd-pelvis-no-contrast')?.correct === 'NOT NPO', 'CT without contrast graded NOT NPO');
const npoTask = ensureNpoQuizForPatient('p1', 'CT abdomen and pelvis without contrast', 1930);
assert(Boolean(npoTask), 'NPO quiz task spawned for patient with procedure');

// E16.M7: ECG axis & leads + fever rolling 24h dose
assert(ecgBasicsSkillBank.questions.some((q) => q.id === 'ecg-axis-quadrants'), 'ECG axis match Q present');
assert(ecgBasicsSkillBank.questions.some((q) => q.id === 'ecg-leads-coronary'), 'ECG leads-to-coronary match Q present');
assert(GameConfig.iv.tubingPolicies.standard.primaryDays === 4 && GameConfig.iv.tubingPolicies.standard.intermittentDays === 1, 'IV tubing 4-day primary / 1-day intermittent policy');

recordMedAdmin({ patientId: 'p1', drugId: 'acetaminophen', name: 'Norco 5/325', dose: 650, shiftMins: -600, ingredients: ['acetaminophen'] });
recordMedAdmin({ patientId: 'p1', drugId: 'acetaminophen', name: 'Tylenol 1000 mg', dose: 1000, shiftMins: -300 });
recordMedAdmin({ patientId: 'p1', drugId: 'acetaminophen', name: 'Tylenol 1000 mg', dose: 1000, shiftMins: 0 });
const feverOver = evaluateFeverAntipyretic({ patientId: 'p1', orderedDoseMg: 650, max24hMg: 3000, intervalMins: 240, nowShiftMins: 300 });
assert(feverOver.decision === 'hold-max-24h', 'Fever check catches exceeding 3000 mg rolling 24h limit');

if (failures.length) {
  console.error('E16 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e16.mjs (all E16.M1–M7 checks passed)');

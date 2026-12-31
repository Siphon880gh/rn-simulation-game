/**
 * AUTO verify for Epic E15 (M1–M4):
 * - E15.M1: admitting doctor picker (wrong choice -> 10m retry delay), BMP+CBC lab panels tied to diagnosis
 * - E15.M2: start-of-shift "Review/Think thru labs" (hyperkalemia cocktail & rhythm Qs; never contradicts normal panel)
 * - E15.M3: late-shift "Review/Think thru progress notes" (unlocks at 75% shift progress; diagnosis-tied anatomy)
 * - E15.M4: random BP recall (uses stored BP + time, never leaks answer, respects cap)
 */
import gameState from '../game/assets/js/game-state.js';
import { setShiftAnchor, setShiftDurationMins, isProgressUnlocked } from '../game/assets/js/availability-windows.js';
import { recordPatientVitals } from '../game/assets/js/clinical-records.js';
import { ensurePatientLabPanel, updatePatientLabValues, listAbnormalLabs } from '../game/assets/js/lab-panels.js';
import { buildLabReviewStepsForPatient } from '../game/assets/js/challenges/skills/skill-mcq/banks/review-labs.js';
import { buildProgressNoteStepsForPatient } from '../game/assets/js/challenges/skills/skill-mcq/banks/review-progress-notes.js';
import { maybeTriggerBpRecall } from '../game/assets/js/bp-recall.js';
import {
  getAdmittingDoctorForPatient,
  evaluateAdmittingDoctorPick,
  buildAdmissionQuiz
} from '../game/assets/js/challenges/skills/admission/challenge.js';

const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

gameState.dispatch('INITIALIZE_GAME', { startTime: 1900 });
setShiftAnchor(1900);
setShiftDurationMins(720);

// E15.M1: admitting doctor picker
const robertDoc = getAdmittingDoctorForPatient('robert');
assert(robertDoc.specialty === 'Cardiology', 'Robert admitting doctor is Cardiology');
assert(evaluateAdmittingDoctorPick('robert', robertDoc.id).correct === true, 'Correct doctor accepted');
const wrongPick = evaluateAdmittingDoctorPick('robert', 'dr-kim');
assert(wrongPick.correct === false && wrongPick.retryDelayMins === 10, 'Wrong doctor triggers 10-min retry delay');
const admQuiz = buildAdmissionQuiz({ type: 'admission', patientId: 'robert', metadata: { challenge: 'callAdmitting' } });
assert(admQuiz && admQuiz.choices.length >= 3 && admQuiz.choices.some((c) => c.correct), 'callAdmitting quiz lists providers');

// Lab panels: BMP (8) + CBC (4) minimum
const pPna = { id: 'maria', name: 'Maria Santos', diagnosis: 'Community-acquired pneumonia', status: 'active' };
const pNormal = { id: 'norm', name: 'Normal Pat', diagnosis: 'Routine observation', status: 'active' };
const pRenal = { id: 'ren', name: 'Renal Pat', diagnosis: 'Acute kidney injury / hyperkalemia', status: 'active' };
gameState.dispatch('REGISTER_PATIENT', { patient: pPna });
gameState.dispatch('REGISTER_PATIENT', { patient: pNormal });
gameState.dispatch('REGISTER_PATIENT', { patient: pRenal });

const labPna = ensurePatientLabPanel(pPna);
const bmpKeys = ['na', 'k', 'cl', 'hco3', 'bun', 'cr', 'glucose', 'ca'];
const cbcKeys = ['wbc', 'hgb', 'hct', 'plt'];
assert(bmpKeys.every((k) => labPna.entries[k]), 'BMP has all 8 analytes');
assert(cbcKeys.every((k) => labPna.entries[k]), 'CBC has all 4 analytes');
assert(labPna.entries.wbc.flag === 'H', 'Pneumonia flags high WBC');

const labNorm = ensurePatientLabPanel(pNormal);
assert(listAbnormalLabs('norm').length === 0, 'Unmapped diagnosis gets normal default panel');

const labRen = ensurePatientLabPanel(pRenal);
assert(labRen.entries.k.flag === 'H', 'Renal/hyperkalemia flags high K+');

// E15.M2: Review/Think thru labs
const kSteps = buildLabReviewStepsForPatient('ren');
assert(kSteps.some((s) => /hyperkalemia cocktail/i.test(s.prompt)), 'High K+ patient gets hyperkalemia med cocktail Q');
assert(kSteps.some((s) => /ECG|rhythm/i.test(s.prompt)), 'High K+ patient gets rhythm Q');
const normSteps = buildLabReviewStepsForPatient('norm');
assert(!normSteps.some((s) => /Potassium is elevated/i.test(s.prompt)), 'Normal K+ patient is not told K+ is high');

// Critical lab update propagates to panel
updatePatientLabValues('norm', { k: 6.8 }, 2000);
assert(ensurePatientLabPanel(pNormal).entries.k.value === 6.8, 'updatePatientLabValues updates panel');

// E15.M3: Review/Think thru progress notes (anatomy tied to diagnosis)
const cardiacNote = buildProgressNoteStepsForPatient({ name: 'Robert', diagnosis: 'NSTEMI rule-out' });
assert(cardiacNote.some((s) => /valve/i.test(s.prompt)), 'Cardiac diagnosis gets heart valve anatomy Q');
const lungNote = buildProgressNoteStepsForPatient(pPna);
assert(lungNote.some((s) => /lobes/i.test(s.prompt)), 'Pneumonia gets lung lobes anatomy Q');
const fallbackNote = buildProgressNoteStepsForPatient(pNormal);
assert(fallbackNote.length >= 1, 'Unmapped diagnosis gets fallback anatomy Q');

// E15.M4: BP recall
recordPatientVitals('maria', { bp: '118/72', hr: 94 }, 1900, 'initial');
const bpTask = maybeTriggerBpRecall(2000, { force: true, patientId: 'maria' });
assert(bpTask && bpTask.metadata.expectedBp === '118/72', 'BP recall uses stored patient BP');
assert(!bpTask.metadata.quizSequence[0].prompt.includes('118/72'), 'BP recall prompt never reveals the answer');

if (failures.length) {
  console.error('E15 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e15.mjs (all E15.M1–M4 checks passed)');

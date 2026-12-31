/**
 * AUTO verify for Epic E18 (M1–M3):
 * - E18.M1: GCS quiz & Pain Control quiz registered as first-time required mini games, 1h reassessment spawned
 * - E18.M2: Code Blue previousSteps, "what are the next two steps?", and mental dose calculations
 * - E18.M3: TTM strictly gated to ICU (allowed in ICU, blocked in Med-Surg / Tele / ED / Subacute)
 */
import gameState from '../game/assets/js/game-state.js';
import { setShiftAnchor } from '../game/assets/js/availability-windows.js';
import { initGcsChallenge, buildGcsSteps } from '../game/assets/js/challenges/skills/gcs/challenge.js';
import { initPainControlChallenge, spawnPainReassessmentTask } from '../game/assets/js/challenges/skills/pain-control/challenge.js';
import { initTtmChallenge, isTtmAllowedInCurrentUnit, seedIcuTtmTask } from '../game/assets/js/challenges/skills/ttm/challenge.js';
import { buildQuizSequenceForTask } from '../game/assets/js/challenges/skills/clinical-sequence/challenge.js';
import { codeBlueChallengeConfig } from '../game/assets/js/challenges/emergencies/code-blue/config.js';
import { isFirstTimeRequired } from '../game/assets/js/challenges/shared/first-time-mini-games.js';

const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

gameState.dispatch('INITIALIZE_GAME', { startTime: 1900, shiftKind: 'night' });
setShiftAnchor(1900);
initGcsChallenge();
initPainControlChallenge();
initTtmChallenge();

// E18.M1: GCS & Pain Control
const gcsSteps = buildGcsSteps(1);
assert(gcsSteps[0].correct === 7, 'GCS case 2 scores E2+V2+M3 = 7');
const gcsSeq = buildQuizSequenceForTask({ id: 'g1', name: 'GCS neuro check', type: 'assessment' });
assert(gcsSeq.length >= 2, 'GCS quiz matches GCS task');
assert(isFirstTimeRequired('gcs') === true, 'GCS registered as first-time required mini game');

const painSeq = buildQuizSequenceForTask({ id: 'pm1', name: 'Hydromorphone 0.5 mg IV PRN pain', type: 'med' });
assert(painSeq.some((s) => s.id === 'pain-2nd-nurse-count'), 'Pain control includes 2nd-nurse count');
assert(painSeq.some((s) => s.id === 'pain-frequent-request'), 'Pain control includes frequent-request patient Q');
assert(isFirstTimeRequired('pain-control') === true, 'Pain control registered as first-time required mini game');
const reass = spawnPainReassessmentTask({ id: 'pm1', name: 'Hydromorphone 0.5 mg IV', patientId: 'p1' }, 2000);
assert(Boolean(reass && reass.scheduled === 2100), '1h pain reassessment scheduled at +60 min (2100)');

// E18.M2: Code Blue upgrades
const cbQs = codeBlueChallengeConfig.questions;
assert(cbQs.some((q) => q.id === 'next-two-steps-vfib' && Array.isArray(q.previousSteps) && q.previousSteps.length >= 3), 'Code Blue has previousSteps + next-two-steps VF question');
assert(cbQs.some((q) => q.id === 'next-two-steps-pea' && q.prompt.toLowerCase().includes('next two steps')), 'Code Blue has PEA next-two-steps question');
assert(cbQs.some((q) => q.id === 'code-dose-epi-mental' && q.correct.includes('1 mg')), 'Code Blue has Epinephrine mental dose calc');
assert(cbQs.some((q) => q.id === 'code-dose-amio-mental' && q.correct.includes('300 mg')), 'Code Blue has Amiodarone mental dose calc');

// E18.M3: TTM strictly gated to ICU
for (const dept of ['medsurg', 'tele', 'ed', 'subacute']) {
  gameState.dispatch('SET_SCENARIO_PACK', { pack: { id: dept, department: dept } });
  assert(isTtmAllowedInCurrentUnit() === false, `TTM must be blocked in ${dept}`);
  assert(seedIcuTtmTask({ id: 'p1' }) === null, `TTM does not seed in ${dept}`);
}
gameState.dispatch('SET_SCENARIO_PACK', { pack: { id: 'icu-2', department: 'icu' } });
assert(isTtmAllowedInCurrentUnit() === true, 'TTM allowed in ICU');
const ttmTask = seedIcuTtmTask({ id: 'p-icu' });
assert(Boolean(ttmTask), 'TTM task seeds in ICU');
const ttmSeq = buildQuizSequenceForTask(ttmTask);
assert(ttmSeq.length === 3, 'TTM quiz builds 3 ICU steps');

if (failures.length) {
  console.error('E18 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e18.mjs (all E18.M1–M3 checks passed)');

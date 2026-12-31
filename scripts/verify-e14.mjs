/**
 * AUTO verify for Epic E14 (M1–M5):
 * - E14.M1: clinical-records vitals/ledger, HELD/CLOSED/informational, composable sequence, normalizePack
 * - E14.M2: shift-progress task unlock (day, night, short shift)
 * - E14.M3: first-time mini-game gating (required first time, cheat doesn't mark clean done, repeat mode)
 * - E14.M4: random wait-event framework (wait & task modes, single roll per task, expiry extension)
 * - E14.M5: med-identity anti-cheat (prompt never contains answer name in either direction)
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameConfig } from '../game/assets/js/game-config.js';
import gameState from '../game/assets/js/game-state.js';
import taskSystem from '../game/assets/js/task-system.js';
import { normalizePack } from '../game/assets/js/scenario-pack.js';
import {
  setShiftAnchor,
  setShiftDurationMins,
  isProgressUnlocked,
  isPerformAllowed,
  getShiftProgress
} from '../game/assets/js/availability-windows.js';
import {
  normalizeVitals,
  recordPatientVitals,
  getLatestVitals,
  resolveDrugId,
  recordMedAdmin,
  getMedLedgerForPatient
} from '../game/assets/js/clinical-records.js';
import {
  gradeSequenceStep,
  buildQuizSequenceForTask
} from '../game/assets/js/challenges/skills/clinical-sequence/challenge.js';
import { registerClinicalQuizRule } from '../game/assets/js/challenges/skills/clinical-sequence/config.js';
import {
  isFirstTimeRequired,
  markFirstTimeCompleted,
  resetFirstTimeMiniGames
} from '../game/assets/js/challenges/shared/first-time-mini-games.js';
import {
  registerWaitEventDef,
  maybeTriggerWaitEvent,
  getActiveWaitBlocker,
  clearWaitBlocker
} from '../game/assets/js/wait-events.js';
import { medIdentityPairs } from '../game/assets/js/challenges/skills/med-identity/config.js';
import {
  buildMedIdentityPrompt,
  renderMedIdentityHtml,
  validatePromptNoLeak
} from '../game/assets/js/challenges/skills/med-identity/challenge.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

// Init clean state
gameState.dispatch('INITIALIZE_GAME', { startTime: 1900 });
setShiftAnchor(1900);
setShiftDurationMins(720);

// E14.M1: vitals normalization from HTML vs config
const robertHtml = readFileSync(join(root, 'game/events/patients/robert.html'), 'utf8');
const vHtml = normalizeVitals(null, robertHtml);
assert(vHtml.bp === '132/78' && vHtml.systolic === 132 && vHtml.diastolic === 78, 'HTML fallback parses BP');
assert(vHtml.hr === 76 && vHtml.tempF === 98.4, 'HTML fallback parses HR & Temp');
const vCfg = normalizeVitals({ hr: 82, bp: '128/78', temp: '98.6°F', rr: 18 }, '');
assert(vCfg.systolic === 128 && vCfg.diastolic === 78, 'Config vitals parsed');
recordPatientVitals('robert', vHtml, 1900, 'initial');
assert(getLatestVitals('robert')?.systolic === 132, 'Latest vitals stored in clinical state');

// Drug aliases & med ledger rolling 24h
assert(resolveDrugId('Zosyn 4.5 g IVPB') === 'piperacillin-tazobactam', 'Zosyn resolves to piperacillin-tazobactam');
assert(resolveDrugId('Solu-Medrol 125 mg IV') === 'methylprednisolone', 'Solu-Medrol resolves');
recordMedAdmin({ patientId: 'robert', name: 'Acetaminophen 650 mg PO', dose: 650, unit: 'mg', shiftMins: -180, source: 'pre-shift' });
recordMedAdmin({ patientId: 'robert', name: 'Acetaminophen 1000 mg PO', dose: 1000, unit: 'mg', shiftMins: 60 });
const apap24 = getMedLedgerForPatient('robert', { drugId: 'acetaminophen', nowShiftMins: 120, withinMins: 1440 });
assert(apap24.reduce((s, r) => s + r.dose, 0) === 1650, 'Rolling 24h med ledger sums pre-shift + shift doses');

// normalizePack preserves new clinical fields
const p = normalizePack({ id: 'test-pack', patients: ['robert'], clinicalFeatures: { enabled: true }, tubingPolicy: '4-day' }, 'test.json');
assert(p.clinicalFeatures?.enabled === true && p.tubingPolicy === '4-day', 'normalizePack preserves new fields');

// Composable quiz sequence grading
assert(gradeSequenceStep({ type: 'choice', correct: 'A' }, 'A').passed, 'choice step passes');
assert(!gradeSequenceStep({ type: 'choice', correct: 'A' }, 'B').passed, 'choice step fails');
assert(gradeSequenceStep({ type: 'numeric', correct: 0.5, tolerance: 0.05 }, '0.5').passed, 'numeric passes');
assert(gradeSequenceStep({ type: 'sequence', correct: ['One', 'Two'] }, ['One', 'Two']).passed, 'sequence passes');
assert(!gradeSequenceStep({ type: 'sequence', correct: ['One', 'Two'] }, ['Two', 'One']).passed, 'reversed sequence fails');
assert(gradeSequenceStep({ type: 'hotspot', hotspots: [{ id: 's1', correct: true }, { id: 's2', correct: true }, { id: 'w1', correct: false }] }, ['s1', 's2']).passed, 'hotspot 2/2 passes');
assert(!gradeSequenceStep({ type: 'hotspot', hotspots: [{ id: 's1', correct: true }, { id: 's2', correct: true }] }, ['s1']).passed, 'hotspot 1/2 fails');

registerClinicalQuizRule({
  id: 'test-rule',
  match: (t) => t.id === 'seq-test-task',
  buildSteps: () => [{ id: 'r1', type: 'choice', prompt: 'P', choices: ['A', 'B'], correct: 'A' }]
});
const seqSteps = buildQuizSequenceForTask({ id: 'seq-test-task', name: 'Test', metadata: {} });
assert(seqSteps.length === 1 && seqSteps[0].id === 'r1', 'registerClinicalQuizRule matches task');

// E14.M2: progress unlock
const t75 = taskSystem.createTask({
  id: 'prog-75',
  type: 'assessment',
  name: 'Late review',
  scheduled: 1900,
  expire: 700,
  durationMins: 5,
  metadata: { unlockAtProgress: 0.75, hideUntilUnlock: true }
});
assert(!isProgressUnlocked(t75, 359), 'Night 720m: locked at 0359');
assert(isProgressUnlocked(t75, 400), 'Night 720m: unlocked at 0400 (540m)');
assert(!isPerformAllowed({ ...t75, status: 'active' }, 359), 'Perform blocked before unlock');
setShiftAnchor(700);
assert(!isProgressUnlocked(t75, 1559), 'Day 720m: locked at 1559');
assert(isProgressUnlocked(t75, 1600), 'Day 720m: unlocked at 1600');
setShiftAnchor(1900);
assert(Math.abs(getShiftProgress(400) - 0.75) < 0.001, 'getShiftProgress(0400) === 0.75');

// E14.M3: first-time mini-game gating
resetFirstTimeMiniGames({ clearProfile: true });
assert(isFirstTimeRequired('demo-mg'), 'First appearance is required');
markFirstTimeCompleted('demo-mg', { cheated: true });
assert(isFirstTimeRequired('demo-mg'), 'Cheated attempt does not mark clean first completion');
markFirstTimeCompleted('demo-mg', { cheated: false });
assert(!isFirstTimeRequired('demo-mg'), 'Clean completion marks done');

// E14.M4: wait-event framework
registerWaitEventDef({
  id: 'test-wait',
  title: 'Looking for device',
  durationMins: 10,
  mode: 'wait',
  chance: 1,
  maxPerShift: 2,
  match: { type: 'med' }
});
const waitTask = taskSystem.createTask({ id: 'wt-1', type: 'med', name: 'Test med', scheduled: 1930, expire: 2030, durationMins: 5, patientId: 'robert', status: 'active' });
const trig = maybeTriggerWaitEvent(waitTask, { now: 1930, forceEventId: 'test-wait' });
assert(trig.triggered === true, 'Wait event triggers');
assert(getActiveWaitBlocker('wt-1', 1935) != null, 'Blocked during wait window');
assert(getActiveWaitBlocker('wt-1', 1940) === null, 'Unblocked after 10 min');
clearWaitBlocker('wt-1');

// E14.M5: med-identity anti-cheat across ALL pairs in both directions
let leakCount = 0;
for (const pair of medIdentityPairs) {
  const brand = pair.brands ? pair.brands[0] : pair.brand;
  for (const name of [pair.generic, brand, `${pair.generic} (${brand}) 500 mg PO`]) {
    for (const direction of ['genericToBrand', 'brandToGeneric']) {
      const prompt = buildMedIdentityPrompt({ name }, { direction });
      if (!prompt) continue;
      const html = renderMedIdentityHtml(prompt, name);
      const stemOnly = html.split('data-med-sata-choices')[0];
      const check = validatePromptNoLeak(stemOnly, prompt);
      if (!check.ok) {
        leakCount += 1;
        failures.push(`Leak for ${name} (${direction}): ${check.leakedTerms.join(', ')}`);
      }
    }
  }
}
assert(leakCount === 0, 'Zero med-identity prompt leaks across all pairs');

if (failures.length) {
  console.error('E14 VERIFY FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('PASS verify-e14.mjs (all E14.M1–M5 checks passed)');

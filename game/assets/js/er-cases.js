/**
 * E19.M3: ER case replay & full chest-pain case runner (isolated replay).
 */
import gameState from './game-state.js';
import { addMinutesToHhmm } from './availability-windows.js';
import { registerShiftReadyHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';
import { ER_CHEST_PAIN_CASE } from './clinical-data/er-chest-pain.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';

let initialized = false;

export function seedErChestPainCase(force = false) {
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();
  if (!force && dept !== 'ed') return null;
  const first = Array.from(gameState.getStateSlice('patients')?.values() || [])[0];
  if (!first) return null;
  const start = gameState.getStateSlice('game')?.startTime ?? 1900;
  return createIdempotentTask({
    id: `${first.id}-er-chest-pain`,
    type: 'assessment',
    name: 'ER Case: Acute Chest Pain (EKG, MONA, Serial Troponins)',
    patientId: first.id,
    scheduled: start,
    expire: addMinutesToHhmm(start, 120),
    durationMins: 10,
    status: 'active',
    description: ER_CHEST_PAIN_CASE.vignette,
    metadata: { kind: 'er-case', caseId: ER_CHEST_PAIN_CASE.id, replayable: true }
  });
}

/**
 * Isolated ER case replay: resets only the ER case task to active without mutating other shift patients/tasks.
 */
export function replayErCase(taskId) {
  const tasks = gameState.getStateSlice('tasks');
  const t = tasks?.get(taskId);
  if (!t || t.metadata?.kind !== 'er-case') return null;
  const count = Number(getClinicalState().erCaseReplays || 0) + 1;
  patchClinicalState({ erCaseReplays: count });
  gameState.dispatch('UPDATE_TASK', {
    taskId,
    status: 'active',
    metadata: { ...t.metadata, replayCount: count }
  });
  return gameState.getStateSlice('tasks')?.get(taskId) || null;
}

export function initErCases() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e19-er-chest-pain-quiz',
    priority: 66,
    match: (task) => task?.metadata?.kind === 'er-case',
    buildSteps: () => ER_CHEST_PAIN_CASE.steps
  });

  registerShiftReadyHook('e19-er-cases', () => {
    seedErChestPainCase(false);
  });
}

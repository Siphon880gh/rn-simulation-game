/**
 * E18.M3: Targeted Temperature Management (TTM) mini-game — strictly gated to ICU.
 */
import gameState from '../../../game-state.js';
import { ttmChallengeConfig } from './config.js';
import { registerClinicalQuizRule } from '../clinical-sequence/config.js';
import { registerShiftReadyHook, createIdempotentTask } from '../../../shift-features.js';
import { addMinutesToHhmm } from '../../../availability-windows.js';

let registered = false;

export function isTtmAllowedInCurrentUnit(packOverride = null) {
  const pack = packOverride || gameState.getStateSlice('scenarioPack');
  const dept = String(pack?.department || '').toLowerCase();
  return ttmChallengeConfig.allowedDepartments.includes(dept);
}

export function seedIcuTtmTask(patient) {
  if (!isTtmAllowedInCurrentUnit()) return null;
  if (!patient?.id) return null;
  // Seed on first ICU patient if post-arrest/neuro/sepsis/ICU
  const startTime = gameState.getStateSlice('game')?.startTime ?? 1900;
  return createIdempotentTask({
    id: `${patient.id}-icu-ttm`,
    type: 'assessment',
    name: 'Targeted Temperature Management (TTM) check',
    patientId: patient.id,
    scheduled: addMinutesToHhmm(startTime, 90),
    expire: addMinutesToHhmm(startTime, 300),
    durationMins: 8,
    status: 'active',
    description: 'ICU-only post-ROSC TTM protocol verification (target temp, shivering control, rewarming & K+ shifts).',
    metadata: { kind: 'ttm', departmentGate: 'icu' }
  });
}

export function initTtmChallenge() {
  if (registered) return;
  registered = true;

  registerClinicalQuizRule({
    id: 'e18-icu-ttm-quiz',
    priority: 66,
    match: (task) =>
      isTtmAllowedInCurrentUnit() &&
      (task?.metadata?.kind === 'ttm' || /targeted\s*temperature|\bttm\b/i.test(String(task?.name || ''))),
    buildSteps: () => ttmChallengeConfig.steps
  });

  registerShiftReadyHook('e18-icu-ttm-seed', () => {
    if (!isTtmAllowedInCurrentUnit()) return;
    const first = Array.from(gameState.getStateSlice('patients')?.values() || [])[0];
    if (first) seedIcuTtmTask(first);
  });
}

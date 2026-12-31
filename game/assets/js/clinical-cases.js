/**
 * E19.M5: Seven specific clinical cases runner & seeder.
 */
import gameState from './game-state.js';
import { addMinutesToHhmm } from './availability-windows.js';
import { registerShiftReadyHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';
import { SPECIFIC_CLINICAL_CASES } from './clinical-data/specific-cases.js';

let initialized = false;

export function getSpecificCaseById(caseId) {
  return SPECIFIC_CLINICAL_CASES.find((c) => c.id === caseId) || null;
}

export function seedSpecificClinicalCaseForShift() {
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || 'medsurg').toLowerCase();
  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  if (!patients.length) return null;
  const start = gameState.getStateSlice('game')?.startTime ?? 1900;
  const pool = SPECIFIC_CLINICAL_CASES.filter((c) => c.departments.includes(dept));
  const chosen = pool[0] || SPECIFIC_CLINICAL_CASES[0];
  const target = patients[0];
  return createIdempotentTask({
    id: `${target.id}-specific-case-${chosen.id}`,
    type: 'assessment',
    name: `Clinical Case: ${chosen.title}`,
    patientId: target.id,
    scheduled: addMinutesToHhmm(start, 120),
    expire: addMinutesToHhmm(start, 360),
    durationMins: 6,
    status: 'active',
    description: `Clinical reasoning scenario: ${chosen.title}`,
    metadata: { kind: 'specific-clinical-case', caseId: chosen.id }
  });
}

export function initClinicalCases() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e19-specific-cases-quiz',
    priority: 64,
    match: (task) => task?.metadata?.kind === 'specific-clinical-case',
    buildSteps: (task) => {
      const c = getSpecificCaseById(task?.metadata?.caseId) || SPECIFIC_CLINICAL_CASES[0];
      return [c.step];
    }
  });

  registerShiftReadyHook('e19-specific-cases-seed', () => {
    seedSpecificClinicalCaseForShift();
  });
}

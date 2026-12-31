/**
 * E19.M4: General transfer & discharge flow, mobility assessment (walk before bed rest),
 * bed safety (bed alarm, lowest bed, rails), and clean task closure.
 */
import gameState from './game-state.js';
import { addMinutesToHhmm } from './availability-windows.js';
import { registerShiftReadyHook, registerTaskCompleteHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';

let initialized = false;

export const MOBILITY_BED_SAFETY_STEPS = [
  {
    id: 'disp-mobility-walk',
    type: 'choice',
    prompt: 'A stable Med-Surg patient with no bed-rest order asks to use the restroom. What is best practice for mobility?',
    correct: 'Assess strength, gait, orthostatics & assistive device needs — encourage safe ambulation rather than defaulting to bed rest',
    choices: [
      'Assess strength, gait, orthostatics & assistive device needs — encourage safe ambulation rather than defaulting to bed rest',
      'Default every hospitalized patient to strict bed rest to save time',
      'Let a high-fall-risk patient walk unassisted in socks without checking gait',
      'Insert a Foley catheter so they never have to get up'
    ]
  },
  {
    id: 'disp-bed-safety',
    type: 'sata',
    prompt: 'Bed Safety Check before leaving the room — select ALL correct safety measures:',
    options: [
      'Bed in lowest locked position',
      'Bed/chair exit alarm ON for fall-risk patients & call light within reach',
      'Raise 2–3 side rails (never all 4 full rails as an unprescribed restraint)',
      'Raise all 4 side rails to keep a confused patient from climbing out'
    ],
    correct: [
      'Bed in lowest locked position',
      'Bed/chair exit alarm ON for fall-risk patients & call light within reach',
      'Raise 2–3 side rails (never all 4 full rails as an unprescribed restraint)'
    ]
  },
  {
    id: 'disp-handoff-dc',
    type: 'choice',
    prompt: 'Before completing a patient transfer or discharge, what must the RN confirm?',
    correct: 'Discharge/transfer orders, medication reconciliation/teach-back, IV/line removal (for DC) or SBAR handoff (for transfer), and follow-up plan',
    choices: [
      'Discharge/transfer orders, medication reconciliation/teach-back, IV/line removal (for DC) or SBAR handoff (for transfer), and follow-up plan',
      'Send the patient home with their peripheral IV still in place',
      'Skip verbal SBAR handoff to the receiving unit',
      'Leave pending active meds open on the MAR as missed'
    ]
  }
];

/**
 * Cleanly close all remaining active/held tasks for a discharged or transferred patient
 * using CLOSE_TASK so they do NOT count as missed.
 */
export function closeRemainingTasksForDisposition(patientId, reason = 'Discharged / transferred') {
  if (!patientId) return 0;
  const tasks = Array.from(gameState.getStateSlice('tasks')?.values() || []);
  let closed = 0;
  for (const t of tasks) {
    if (t.patientId === patientId && (t.status === 'active' || t.status === 'held')) {
      gameState.dispatch('CLOSE_TASK', { taskId: t.id, reason });
      closed += 1;
    }
  }
  return closed;
}

export function seedDispositionTaskForLastPatient() {
  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  if (!patients.length) return null;
  const target = patients[patients.length - 1];
  const start = gameState.getStateSlice('game')?.startTime ?? 1900;
  return createIdempotentTask({
    id: `${target.id}-disposition-mobility`,
    type: 'assessment',
    name: 'Mobility, Bed Safety & Transfer/Discharge Prep',
    patientId: target.id,
    scheduled: addMinutesToHhmm(start, 360),
    expire: addMinutesToHhmm(start, 660),
    durationMins: 8,
    status: 'active',
    description: 'Assess ambulation safely, verify bed alarm/lowest position/rails, and prepare transfer/discharge closure.',
    metadata: {
      kind: 'disposition-prep',
      unlockAtProgress: 0.5,
      hideUntilUnlock: true
    }
  });
}

export function initDispositionSystem() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e19-disposition-quiz',
    priority: 61,
    match: (task) => task?.metadata?.kind === 'disposition-prep',
    buildSteps: () => MOBILITY_BED_SAFETY_STEPS
  });

  registerShiftReadyHook('e19-disposition-seed', () => {
    seedDispositionTaskForLastPatient();
  });

  registerTaskCompleteHook('e19-disposition-close', (task) => {
    if (task?.metadata?.kind === 'disposition-prep' && task?.metadata?.autoCloseOnComplete) {
      closeRemainingTasksForDisposition(task.patientId, 'Patient transferred/discharged');
    }
  });
}

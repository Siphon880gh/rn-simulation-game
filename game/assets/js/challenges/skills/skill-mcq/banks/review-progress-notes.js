/**
 * Late-shift "Review/Think thru progress notes" task (E15.M3).
 * Unlocks at 75% shift progress (hideUntilUnlock: true) with diagnosis-tied anatomy questions.
 */
import gameState from '../../../../game-state.js';
import { resolveProgressNoteProfile } from '../../../../clinical-data/progress-notes.js';
import { registerPatientInitHook, registerTimeHook, shouldRunShiftFeatures, createIdempotentTask } from '../../../../shift-features.js';
import { getShiftAnchor, getShiftDurationMins, isProgressUnlocked } from '../../../../availability-windows.js';
import { mountTaskDom } from '../../../../dynamic-tasks.js';
import { getClinicalState, patchClinicalState } from '../../../../clinical-records.js';

export function buildProgressNoteStepsForPatient(patient) {
  const prof = resolveProgressNoteProfile(patient?.diagnosis || '');
  const contextHtml = `
    <div class="font-semibold text-slate-700">${patient?.name || 'Patient'} — ${patient?.diagnosis || 'Inpatient'}</div>
    <p>${prof.note}</p>
  `;
  return prof.questions.map((q) => ({
    ...q,
    title: 'Review/Think thru progress notes',
    contextHtml
  }));
}

export function initReviewProgressNotes() {
  registerPatientInitHook('e15-review-progress-notes', (patient) => {
    if (!shouldRunShiftFeatures('reviewProgressNotes')) return;
    const clinical = getClinicalState();
    const spawned = Object.keys(clinical.reviews?.notesSpawned || {}).length;
    const totalPatients = gameState.getStateSlice('scenarioPack')?.patients?.length || 5;
    if (totalPatients > 6 && spawned >= 5) return;

    const steps = buildProgressNoteStepsForPatient(patient);
    const dur = getShiftDurationMins();
    const unlockOffset = Math.round(0.75 * dur);
    createIdempotentTask({
      id: `${patient.id}-review-progress-notes`,
      type: 'assessment',
      taskClass: 'routine',
      name: 'Review/Think thru progress notes',
      patientId: patient.id,
      offsetMins: unlockOffset,
      expire: `+${Math.max(60, dur - unlockOffset)}`,
      durationMins: 5,
      metadata: {
        kind: 'review-progress-notes',
        challenge: 'clinical-sequence',
        quizSequence: steps,
        unlockAtProgress: 0.75,
        hideUntilUnlock: true
      }
    });
    patchClinicalState({
      reviews: {
        ...(clinical.reviews || {}),
        notesSpawned: { ...(clinical.reviews?.notesSpawned || {}), [patient.id]: true }
      }
    });
  });

  // Mount newly unlocked progress-note tasks once shift hits 75%
  registerTimeHook('e15-progress-notes-unlock', (now) => {
    if (typeof document === 'undefined') return;
    const tasks = gameState.getStateSlice('tasks');
    if (!tasks) return;
    tasks.forEach((task) => {
      if (task.metadata?.kind !== 'review-progress-notes') return;
      if (isProgressUnlocked(task, now) && !document.getElementById(task.id)) {
        mountTaskDom(task);
      }
    });
  });
}

export default {
  buildProgressNoteStepsForPatient,
  initReviewProgressNotes
};

/**
 * NPO by procedure quiz (E16.M6).
 * If a patient has ANY procedure (authored or doctor-order injected), spawns one NPO quiz
 * quizzing ALL procedures in GameConfig.procedures.catalog (NPO vs NOT NPO).
 * Honors Weng's rule: CT abdomen and pelvis without contrast is NOT NPO.
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import {
  registerPatientInitHook,
  shouldRunShiftFeatures,
  createIdempotentTask
} from './shift-features.js';

export const DEFAULT_PROCEDURE_CATALOG = [
  { id: 'ct-abd-pelvis-no-contrast', name: 'CT abdomen and pelvis without contrast', requiresNpo: false, notes: 'Non-contrast CT imaging does not require NPO.' },
  { id: 'kub-xray', name: 'KUB abdominal X-ray', requiresNpo: false, notes: 'Plain KUB X-ray does not require NPO.' },
  { id: 'cardiac-cath', name: 'Cardiac catheterization', requiresNpo: true, notes: 'Requires NPO for sedation/contrast and vascular access.' },
  { id: 'bronchoscopy', name: 'Bronchoscopy', requiresNpo: true, notes: 'Requires NPO to reduce aspiration risk with airway sedation.' },
  { id: 'ercp', name: 'ERCP', requiresNpo: true, notes: 'Requires NPO for endoscopic airway/sedation safety.' }
];

export function getProcedureCatalog() {
  return GameConfig.procedures?.catalog || DEFAULT_PROCEDURE_CATALOG;
}

export function findProcedureInCatalog(nameOrId) {
  const q = String(nameOrId || '').toLowerCase();
  return getProcedureCatalog().find((p) => p.id === q || p.name.toLowerCase() === q || q.includes(p.name.toLowerCase())) || null;
}

export function buildNpoQuizStepsForAllProcedures(patientProcedureName = null) {
  const catalog = getProcedureCatalog();
  return catalog.map((proc) => ({
    id: `npo-proc-${proc.id}`,
    category: 'NPO by procedure',
    title: 'Procedure NPO check',
    type: 'choice',
    contextHtml: patientProcedureName
      ? `<div>This patient has a scheduled procedure (<strong>${patientProcedureName}</strong>). Review NPO requirements across procedures:</div>`
      : undefined,
    prompt: `Does "${proc.name}" require the patient to be NPO?`,
    choices: ['NPO required', 'NOT NPO'],
    correct: proc.requiresNpo ? 'NPO required' : 'NOT NPO',
    rationale: proc.notes || (proc.requiresNpo ? 'NPO is required.' : 'NPO is NOT required.')
  }));
}

export function ensureNpoQuizForPatient(patientId, procedureName = null, nowHhmm = null) {
  if (!patientId) return null;
  if (!shouldRunShiftFeatures('npoQuiz') && !procedureName) return null;
  const clinical = getClinicalState();
  if (clinical.npoQuizzes?.[patientId]) return null;

  const steps = buildNpoQuizStepsForAllProcedures(procedureName);
  const task = createIdempotentTask({
    id: `${patientId}-npo-procedure-quiz`,
    type: 'procedure',
    taskClass: 'urgent',
    name: `NPO quiz — ${procedureName || 'scheduled procedure'}`,
    patientId,
    scheduled: nowHhmm ?? gameState.getStateSlice('currentTime') ?? 1900,
    expire: '+120',
    durationMins: 5,
    metadata: {
      kind: 'npo-procedure-quiz',
      challenge: 'clinical-sequence',
      quizSequence: steps,
      procedureName: procedureName || 'Procedure'
    }
  });

  patchClinicalState({
    npoQuizzes: { ...(clinical.npoQuizzes || {}), [patientId]: task.id }
  });
  return task;
}

export function initNpoProcedures() {
  registerPatientInitHook('e16-npo-procedures', (patient) => {
    if (!shouldRunShiftFeatures('npoQuiz')) return;
    const pack = gameState.getStateSlice('scenarioPack');
    const authored = patient.procedures || pack?.patientOverrides?.[patient.id]?.procedures || [];
    if (Array.isArray(authored) && authored.length > 0) {
      ensureNpoQuizForPatient(patient.id, authored[0].name || authored[0]);
    }
  });
}

export default {
  DEFAULT_PROCEDURE_CATALOG,
  getProcedureCatalog,
  findProcedureInCatalog,
  buildNpoQuizStepsForAllProcedures,
  ensureNpoQuizForPatient,
  initNpoProcedures
};

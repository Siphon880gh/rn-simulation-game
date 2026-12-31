/**
 * Medication safety & clinical pharmacy rules (E16.M1–M5, M7):
 * - Hold / unhold any medication task with visual hold icon & no miss penalty
 * - Order-specific BP / HR / lab hold-parameter checks + error logging
 * - Accucheck before Solu-Medrol prerequisite
 * - Zosyn (piperacillin-tazobactam) shake-powder quiz rule (Zosyn tasks only)
 * - B. Braun DUPLEX® dual-chamber IVPB bag hotspot question
 * - Morphine Carpuject fast palliative dose quiz
 * - Fever management (PRN interval + rolling 24h cumulative dose check)
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import {
  resolveDrugId,
  getLatestVitals,
  recordMedAdmin,
  getMedLedgerForPatient,
  recordMedError
} from './clinical-records.js';
import { getPatientLabPanel } from './lab-panels.js';
import { isIvpbTask } from './challenges/skills/ivpb-hang/challenge.js';
import { isAccucheckTask } from './challenges/skills/accucheck/challenge.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';
import {
  registerPatientInitHook,
  registerTaskCompleteHook,
  shouldRunShiftFeatures,
  createIdempotentTask
} from './shift-features.js';
import { adjustScore } from './scoring.js';
import { minutesFromShiftAnchor } from './availability-windows.js';

/** Default hold parameters per drugId (orders may override via metadata.holdParameters). */
export const DEFAULT_HOLD_PARAMETERS = {
  lisinopril: { minSbp: 100, label: 'Hold if SBP < 100 mmHg' },
  doxazosin: { minSbp: 100, label: 'Hold if SBP < 100 mmHg' },
  metoprolol: { minSbp: 100, minHr: 60, label: 'Hold if SBP < 100 mmHg or HR < 60 bpm' },
  diltiazem: { minSbp: 100, minHr: 60, label: 'Hold if SBP < 100 mmHg or HR < 60 bpm' },
  digoxin: { minHr: 60, label: 'Hold if apical HR < 60 bpm' },
  'potassium-chloride': { maxK: 5.0, label: 'Hold if K+ > 5.0 mEq/L' }
};

export function canHoldTask(task) {
  if (!task) return false;
  if (String(task.type || '').toLowerCase() !== 'med') return false;
  if (isAccucheckTask(task)) return false;
  const st = task.status;
  return st === GameConfig.tasks.statuses.ACTIVE || st === GameConfig.tasks.statuses.NOT_YET;
}

export function getHoldParametersForTask(task) {
  if (!task) return null;
  if (task.metadata?.holdParameters) return task.metadata.holdParameters;
  const drugId = resolveDrugId(task);
  return drugId ? (DEFAULT_HOLD_PARAMETERS[drugId] || null) : null;
}

/**
 * Evaluate whether a medication SHOULD be held given latest vitals/labs.
 * @returns {{ shouldHold: boolean, reasons: string[], params: object|null, vitals: object|null }}
 */
export function evaluateMedicationHold(task) {
  const params = getHoldParametersForTask(task);
  if (!params || !task?.patientId) return { shouldHold: false, reasons: [], params, vitals: null };
  const vitals = getLatestVitals(task.patientId);
  const labs = getPatientLabPanel(task.patientId)?.entries || {};
  const reasons = [];

  if (params.minSbp != null && vitals?.systolic != null && vitals.systolic < params.minSbp) {
    reasons.push(`SBP ${vitals.systolic} < ordered hold parameter (${params.minSbp} mmHg)`);
  }
  if (params.minHr != null && vitals?.hr != null && vitals.hr < params.minHr) {
    reasons.push(`HR ${vitals.hr} < ordered hold parameter (${params.minHr} bpm)`);
  }
  if (params.maxK != null && labs.k?.value != null && Number(labs.k.value) > params.maxK) {
    reasons.push(`K+ ${labs.k.value} mEq/L > hold limit (${params.maxK} mEq/L)`);
  }
  return { shouldHold: reasons.length > 0, reasons, params, vitals };
}

export function holdMedicationTask(taskId, reason = 'Held per nursing judgment') {
  const task = gameState.getStateSlice('tasks')?.get(taskId);
  if (!task) return false;
  gameState.dispatch('HOLD_MEDICATION', { taskId, reason });
  const updated = gameState.getStateSlice('tasks')?.get(taskId);
  if (updated) taskSystem.taskRegistry?.set?.(taskId, updated);

  // Close linked Accucheck if Solu-Medrol is held
  const linkedAc = task.metadata?.requiresCompletedTaskId;
  if (linkedAc && String(linkedAc).includes('solumedrol-accucheck')) {
    gameState.dispatch('CLOSE_TASK', { taskId: linkedAc, reason: 'Linked Solu-Medrol held' });
  }

  paintHeldTaskDom(taskId, true, reason);
  gameState.dispatch('APPEND_SHIFT_LOG', {
    message: `Medication held: ${task.name} (${reason})`,
    timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
  });
  return true;
}

export function unholdMedicationTask(taskId) {
  const task = gameState.getStateSlice('tasks')?.get(taskId);
  if (!task || task.status !== GameConfig.tasks.statuses.HELD) return false;
  gameState.dispatch('UNHOLD_MEDICATION', { taskId });
  const updated = gameState.getStateSlice('tasks')?.get(taskId);
  if (updated) taskSystem.taskRegistry?.set?.(taskId, updated);
  paintHeldTaskDom(taskId, false);
  gameState.dispatch('APPEND_SHIFT_LOG', {
    message: `Medication unheld: ${task.name}`,
    timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
  });
  return true;
}

export function paintHeldTaskDom(taskId, held, reason = '') {
  if (typeof document === 'undefined' || !taskId) return;
  const el = document.getElementById(taskId);
  if (!el) return;
  el.querySelector('.med-hold-badge')?.remove();
  if (held) {
    el.setAttribute('data-status', GameConfig.tasks.statuses.HELD);
    el.classList.add('task-status-held');
    el.classList.remove('task-status-active');
    const badge = document.createElement('span');
    badge.className = 'med-hold-badge ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[11px] font-semibold';
    badge.setAttribute('aria-label', `Held: ${reason}`);
    badge.title = reason || 'Held';
    badge.innerHTML = '<i class="fas fa-hand-paper" aria-hidden="true"></i> HELD';
    const label = el.querySelector('.font-medium');
    if (label) label.after(badge);
    else el.appendChild(badge);
  } else {
    el.classList.remove('task-status-held');
    el.setAttribute('data-status', GameConfig.tasks.statuses.ACTIVE);
  }
}

/**
 * Called when a medication task completes/is administered.
 * Records error if it should have been held, and logs dose to medLedger.
 */
export function checkAdministrationSafetyOnGive(task) {
  if (!task || String(task.type || '').toLowerCase() !== 'med') return { error: false };
  const evalRes = evaluateMedicationHold(task);
  if (evalRes.shouldHold) {
    const reason = `Gave ${task.name} despite hold parameter: ${evalRes.reasons.join('; ')}`;
    recordMedError({
      patientId: task.patientId,
      taskId: task.id,
      drug: task.name,
      reason,
      severity: 'patient-safety'
    });
    adjustScore({
      delta: -12,
      reason,
      dimension: 'patientSafety'
    });
    gameState.dispatch('APPEND_SHIFT_LOG', {
      message: `MED ERROR: ${reason}`,
      timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
    });
    return { error: true, reason };
  }
  recordMedAdmin({
    patientId: task.patientId,
    drugId: resolveDrugId(task),
    name: task.name,
    dose: task.metadata?.dose ?? null,
    unit: task.metadata?.unit || '',
    route: task.metadata?.route || ''
  });
  return { error: false };
}

/**
 * E16.M2: Check if a patient has a recent completed Accucheck (within windowMins) for Solu-Medrol.
 */
export function hasRecentCompletedAccucheck(patientId, nowHhmm = null, windowMins = 60) {
  if (!patientId) return false;
  const tasks = gameState.getStateSlice('tasks');
  if (!tasks) return false;
  const nowRel = minutesFromShiftAnchor(nowHhmm ?? gameState.getStateSlice('currentTime')) ?? 0;
  for (const t of tasks.values()) {
    if (t.patientId !== patientId) continue;
    if (t.status !== GameConfig.tasks.statuses.COMPLETED) continue;
    if (!isAccucheckTask(t)) continue;
    const doneAt = t.metadata?.completedAtHhmm ?? t.scheduled;
    const doneRel = minutesFromShiftAnchor(doneAt);
    if (doneRel != null && Math.abs(nowRel - doneRel) <= windowMins) return true;
  }
  return false;
}

/**
 * E16.M2: Create a Solu-Medrol task with an automatic prerequisite Accucheck.
 */
export function createSoluMedrolWithAccucheck({ patientId, scheduled = 2000, dose = '125 mg IV' }) {
  const acId = `${patientId}-solumedrol-accucheck-${scheduled}`;
  const medId = `${patientId}-solumedrol-${scheduled}`;
  const acTask = createIdempotentTask({
    id: acId,
    type: 'med',
    taskClass: 'urgent',
    name: 'Accucheck before Solu-Medrol',
    patientId,
    scheduled,
    expire: '+60',
    durationMins: 5,
    metadata: {
      kind: 'accucheck-pre-steroid',
      challenge: 'accucheck',
      forMedTaskId: medId,
      clinicalNote: 'Corticosteroids (Solu-Medrol) can significantly elevate blood glucose; obtain baseline Accucheck first.'
    }
  });
  const medTask = createIdempotentTask({
    id: medId,
    type: 'med',
    taskClass: 'routine',
    name: `Solu-Medrol ${dose}`,
    patientId,
    scheduled,
    expire: '+90',
    durationMins: 10,
    metadata: {
      drugId: 'methylprednisolone',
      route: 'IV',
      requiresCompletedTaskId: acId,
      clinicalNote: 'Requires completed Accucheck before administration.'
    }
  });
  return { acTask, medTask };
}

/**
 * E16.M4: Inline SVG for B. Braun DUPLEX® dual-chamber IVPB bag.
 */
export function buildBraunDuplexStep() {
  const svgHtml = `
    <svg viewBox="0 0 320 210" class="w-full h-auto block select-none" role="img" aria-label="B. Braun DUPLEX dual-chamber IVPB bag diagram">
      <rect x="40" y="16" width="240" height="178" rx="22" fill="#e0f2fe" stroke="#0284c7" stroke-width="3" />
      <rect x="52" y="28" width="102" height="154" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="2" />
      <text x="103" y="96" text-anchor="middle" font-size="12" font-weight="600" fill="#92400e">Drug Chamber</text>
      <text x="103" y="114" text-anchor="middle" font-size="10" fill="#92400e">(Powder)</text>
      <rect x="166" y="28" width="102" height="154" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2" />
      <text x="217" y="96" text-anchor="middle" font-size="12" font-weight="600" fill="#1e40af">Diluent</text>
      <text x="217" y="114" text-anchor="middle" font-size="10" fill="#1e40af">(50 mL)</text>
      <line data-duplex-seal x1="160" y1="26" x2="160" y2="184" stroke="#0f172a" stroke-width="5" />
      <text x="160" y="12" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">B. Braun DUPLEX®</text>
    </svg>
  `;
  return {
    id: 'braun-duplex-seal',
    category: 'IVPB preparation',
    title: 'B. Braun DUPLEX® dual-chamber IVPB bag',
    type: 'hotspot',
    prompt: 'You are preparing a B. Braun DUPLEX® dual-chamber IVPB bag. Click the two spots to break the inner seal.',
    svgHtml,
    expectedLabel: 'Click both upper and lower spots along the inner seal',
    rationale: 'Breaking the inner seal at both points opens the dual-chamber barrier so drug and diluent mix completely before hanging.',
    hotspots: [
      { id: 'seal-upper', x: 50, y: 34, w: 14, h: 16, correct: true, ariaLabel: 'Upper center chamber divider' },
      { id: 'seal-lower', x: 50, y: 68, w: 14, h: 16, correct: true, ariaLabel: 'Lower center chamber divider' },
      { id: 'outer-left', x: 24, y: 50, w: 16, h: 18, correct: false, ariaLabel: 'Left outer bag edge' },
      { id: 'outer-right', x: 76, y: 50, w: 16, h: 18, correct: false, ariaLabel: 'Right outer bag edge' }
    ]
  };
}

/**
 * E16.M3: Zosyn shake-powder question (ONLY when a Zosyn task is involved).
 */
export function buildZosynStep() {
  return {
    id: 'zosyn-shake-powder',
    category: 'Zosyn preparation',
    title: 'Zosyn (piperacillin-tazobactam) prep',
    type: 'choice',
    prompt: 'Before reconstituting/mixing this Zosyn (piperacillin-tazobactam) dose, what key trick helps prevent clumping?',
    choices: [
      'Shake/tap the dry powder first to loosen it before adding diluent, then shake thoroughly until dissolved',
      'Freeze the vial for 10 minutes before adding diluent',
      'Do not shake the vial at all — let it sit unmixed',
      'Mix with lactated Ringer’s only and never inspect for particles'
    ],
    correct: 'Shake/tap the dry powder first to loosen it before adding diluent, then shake thoroughly until dissolved',
    rationale: 'Loosening the Zosyn powder first prevents caking/clumping and speeds complete dissolution.'
  };
}

/**
 * E16.M5: Morphine Carpuject fast palliative dosing quiz.
 */
export function buildCarpujectSteps(task) {
  const orderedMg = Number(task?.metadata?.orderedMg ?? 2);
  const concMgPerMl = Number(task?.metadata?.concMgPerMl ?? 4);
  const expectedMl = Math.round((orderedMg / concMgPerMl) * 100) / 100;
  return [
    {
      id: 'carpuject-calc',
      category: 'Palliative morphine Carpuject',
      title: 'Morphine Carpuject — dose calculation',
      type: 'numeric',
      unit: 'mL',
      prompt: `Palliative patient needs a fast comfort dose: Morphine ${orderedMg} mg IV push. Carpuject cartridge is ${concMgPerMl} mg/mL. How many mL will you administer?`,
      correct: expectedMl,
      tolerance: 0.02,
      rationale: `${orderedMg} mg ÷ ${concMgPerMl} mg/mL = ${expectedMl} mL.`
    },
    {
      id: 'carpuject-prep',
      category: 'Palliative morphine Carpuject',
      title: 'Morphine Carpuject — preparation & reassessment',
      type: 'sequence',
      prompt: 'Order the steps to prepare and give a fast palliative dose using a Morphine Carpuject:',
      correct: [
        'Verify order, patient ID, and Carpuject cartridge concentration',
        'Load cartridge into Carpuject holder and engage plunger rod',
        'Waste any excess with a witness per policy and administer slowly IVP',
        'Reassess comfort/pain and respiratory status'
      ],
      options: [
        'Verify order, patient ID, and Carpuject cartridge concentration',
        'Load cartridge into Carpuject holder and engage plunger rod',
        'Waste any excess with a witness per policy and administer slowly IVP',
        'Reassess comfort/pain and respiratory status',
        'Skip checking cartridge concentration because all Carpujects are identical'
      ],
      rationale: 'Verify, assemble holder/plunger, witness waste if needed, give slowly, and reassess comfort and breathing.'
    }
  ];
}

/**
 * E16.M7: Fever management rolling 24-hour antipyretic check.
 */
export function evaluateFeverAntipyretic({ patientId, orderedDoseMg = 650, max24hMg = 3000, intervalMins = 240, nowShiftMins = 120 }) {
  const history = getMedLedgerForPatient(patientId, {
    drugId: 'acetaminophen',
    nowShiftMins,
    withinMins: 1440
  });
  const total24h = history.reduce((sum, r) => sum + (Number(r.dose) || 0), 0);
  const latest = history.length ? history[history.length - 1] : null;
  const minsSinceLast = latest ? (nowShiftMins - Number(latest.shiftMins)) : Infinity;

  if (total24h + orderedDoseMg > max24hMg) {
    return { decision: 'hold-max-24h', total24h, minsSinceLast, reason: `Adding ${orderedDoseMg} mg would exceed 24h limit (${total24h}/${max24hMg} mg)` };
  }
  if (minsSinceLast < intervalMins) {
    return { decision: 'wait-not-due', total24h, minsSinceLast, reason: `Last dose was ${minsSinceLast} min ago (Q${Math.round(intervalMins / 60)}H interval)` };
  }
  return { decision: 'give', total24h, minsSinceLast, reason: `Due and within 24h limit (${total24h + orderedDoseMg}/${max24hMg} mg)` };
}

export function buildFeverManagementStep(patient, evalRes, opts = {}) {
  const max24 = opts.max24hMg ?? 3000;
  const dose = opts.orderedDoseMg ?? 650;
  const choices = [
    'Give ordered acetaminophen dose now',
    'Wait — PRN interval has not elapsed yet',
    'Hold and notify provider — would exceed rolling 24-hour acetaminophen limit'
  ];
  const correct = evalRes.decision === 'give'
    ? choices[0]
    : evalRes.decision === 'wait-not-due'
      ? choices[1]
      : choices[2];

  return {
    id: `fever-check-${patient.id}`,
    category: 'Fever management',
    title: 'Fever management — PRN & 24h dose check',
    type: 'choice',
    contextHtml: `
      <div><strong>${patient.name}</strong> · Temp: ${patient.vitals?.temp || '101.2°F'}</div>
      <div>Order: Acetaminophen ${dose} mg PO Q4H PRN fever (24h max: ${max24} mg)</div>
      <div>Prior 24h acetaminophen total (including combo meds): <strong>${evalRes.total24h} mg</strong></div>
    `,
    prompt: 'Based on the MAR and rolling 24-hour dose total, what is the safest action?',
    choices,
    correct,
    rationale: evalRes.reason
  };
}

export function registerMedicationQuizRules() {
  // E16.M3: Zosyn ONLY
  registerClinicalQuizRule({
    id: 'zosyn-shake-rule',
    enabledFlag: 'zosynQuiz',
    match: (task) => resolveDrugId(task) === 'piperacillin-tazobactam',
    buildSteps: () => [buildZosynStep()]
  });

  // E16.M4: B. Braun DUPLEX® dual-chamber IVPB bag on IVPB tasks
  registerClinicalQuizRule({
    id: 'braun-duplex-ivpb-rule',
    enabledFlag: 'duplexIvpb',
    match: (task) => isIvpbTask(task),
    buildSteps: () => [buildBraunDuplexStep()]
  });

  // E16.M5: Morphine Carpuject (only when device === 'carpuject')
  registerClinicalQuizRule({
    id: 'morphine-carpuject-rule',
    enabledFlag: 'carpujectQuiz',
    match: (task) => String(task?.metadata?.device || '').toLowerCase() === 'carpuject',
    buildSteps: (task) => buildCarpujectSteps(task)
  });
}

export function initMedicationSafety() {
  registerMedicationQuizRules();

  // Seed representative orders in normal unit shifts so Weng can play them directly
  registerPatientInitHook('e16-med-safety-seed', (patient) => {
    if (!shouldRunShiftFeatures('medHold')) return;

    // Seed Zosyn IVPB on Maria (pneumonia)
    if (patient.id === 'maria' && shouldRunShiftFeatures('zosynQuiz')) {
      createIdempotentTask({
        id: 'maria-zosyn-ivpb',
        type: 'med',
        taskClass: 'routine',
        name: 'Zosyn 4.5 g IVPB',
        patientId: 'maria',
        offsetMins: 90,
        expire: '+90',
        durationMins: 12,
        metadata: {
          drugId: 'piperacillin-tazobactam',
          route: 'ivpb',
          challenge: 'ivpb',
          ivBagType: 'braun-duplex'
        }
      });
    }

    // Seed Solu-Medrol + prerequisite Accucheck on Derek (COPD)
    if (patient.id === 'derek' && shouldRunShiftFeatures('accucheckBeforeSoluMedrol')) {
      createSoluMedrolWithAccucheck({ patientId: 'derek', scheduled: 2000, dose: '125 mg IV' });
    }

    // Seed fever management on patients with fever >= 100.4°F (e.g. Maria 100.8°F)
    if (shouldRunShiftFeatures('feverManagement') && patient.vitals?.tempF != null && patient.vitals.tempF >= 100.4) {
      recordMedAdmin({
        id: `pre-apap-${patient.id}-1`,
        patientId: patient.id,
        drugId: 'acetaminophen',
        name: 'Acetaminophen 650 mg PO (prior shift)',
        dose: 650,
        unit: 'mg',
        shiftMins: -300,
        source: 'pre-shift'
      });
      const evalRes = evaluateFeverAntipyretic({ patientId: patient.id, orderedDoseMg: 650, max24hMg: 3000, intervalMins: 240, nowShiftMins: 60 });
      createIdempotentTask({
        id: `${patient.id}-fever-management`,
        type: 'assessment',
        taskClass: 'urgent',
        name: 'Fever management — check PRN & 24h dose',
        patientId: patient.id,
        offsetMins: 60,
        expire: '+90',
        durationMins: 6,
        metadata: {
          kind: 'fever-management',
          challenge: 'clinical-sequence',
          quizSequence: [buildFeverManagementStep(patient, evalRes)]
        }
      });
    }
  });

  registerTaskCompleteHook('e16-med-give-check', (task) => {
    if (String(task.type || '').toLowerCase() === 'med') {
      checkAdministrationSafetyOnGive(task);
    }
  });
}

export default {
  DEFAULT_HOLD_PARAMETERS,
  canHoldTask,
  getHoldParametersForTask,
  evaluateMedicationHold,
  holdMedicationTask,
  unholdMedicationTask,
  paintHeldTaskDom,
  checkAdministrationSafetyOnGive,
  hasRecentCompletedAccucheck,
  createSoluMedrolWithAccucheck,
  buildBraunDuplexStep,
  buildZosynStep,
  buildCarpujectSteps,
  evaluateFeverAntipyretic,
  buildFeverManagementStep,
  registerMedicationQuizRules,
  initMedicationSafety
};

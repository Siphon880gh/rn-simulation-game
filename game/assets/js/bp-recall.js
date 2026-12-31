/**
 * Random Blood Pressure Recall (E15.M4).
 * After an initial report grace period, collapses/hides static BP on patient charts
 * (with a BP recheck button available) and randomly quizzes the player on a named patient's BP
 * so they must keep it on their brainsheet.
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import { getClinicalState, patchClinicalState, getLatestVitals, recordPatientVitals } from './clinical-records.js';
import { minutesFromShiftAnchor } from './availability-windows.js';
import { registerTimeHook, shouldRunShiftFeatures, createIdempotentTask } from './shift-features.js';
import { isChallengeActive } from './challenges/challenge-gate.js';

function cfg() {
  return GameConfig.bpRecall || {
    enabled: true,
    hideChartAfterMins: 15,
    firstAskAfterMins: 45,
    minGapMins: 90,
    maxPerShift: 2
  };
}

function formatHHMM(hhmm) {
  if (hhmm == null) return '—';
  const n = Number(hhmm) || 0;
  return `${String(Math.floor(n / 100)).padStart(2, '0')}:${String(n % 100).padStart(2, '0')}`;
}

export function buildBpDistractors(actualBp) {
  const m = String(actualBp || '').match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!m) return ['110/70', '138/84', '96/60'];
  const s = Number(m[1]);
  const d = Number(m[2]);
  const cands = [
    `${s + 14}/${d + 8}`,
    `${Math.max(70, s - 16)}/${Math.max(40, d - 10)}`,
    `${s + 6}/${Math.max(40, d - 6)}`
  ];
  return cands.filter((c) => c !== `${s}/${d}`);
}

export function buildBpRecallTaskForPatient(patientId, nowHhmm) {
  const pat = gameState.getStateSlice('patients')?.get(patientId);
  const vitals = getLatestVitals(patientId);
  if (!pat || !vitals?.bp) return null;

  const atLabel = formatHHMM(vitals.timeHhmm);
  const distractors = buildBpDistractors(vitals.bp);
  const step = {
    id: `bp-recall-${patientId}-${nowHhmm}`,
    category: 'Brainsheet recall',
    title: 'Blood pressure recall',
    type: 'choice',
    prompt: `From your brainsheet, what was ${pat.name}'s blood pressure recorded at ${atLabel}?`,
    choices: [vitals.bp, ...distractors],
    correct: vitals.bp,
    rationale: `${pat.name}'s BP at ${atLabel} was ${vitals.bp} mmHg.`
  };

  return createIdempotentTask({
    id: `bp-recall-${patientId}-${nowHhmm}`,
    type: 'assessment',
    taskClass: 'urgent',
    name: `BP recall — ${pat.name}`,
    patientId,
    scheduled: nowHhmm,
    expire: '+45',
    durationMins: 2,
    metadata: {
      kind: 'bp-recall',
      challenge: 'clinical-sequence',
      quizSequence: [step],
      expectedBp: vitals.bp,
      recordedAt: vitals.timeHhmm
    }
  });
}

export function hideStaticChartBp() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('.patient-panel-host .patient').forEach((card) => {
    const host = card.closest('.patient-panel-host');
    const patientId = host?.getAttribute('data-patient-id');
    if (!patientId) return;
    card.querySelectorAll('div').forEach((div) => {
      if (div.children.length === 0 && /^\s*BP:\s*\d+\/\d+/i.test(div.textContent || '')) {
        div.setAttribute('data-bp-hidden', '1');
        div.innerHTML = `BP: <span class="text-slate-400 italic">On brainsheet</span> <button type="button" class="text-[11px] text-blue-600 underline ml-1" data-bp-recheck="${patientId}">Recheck</button>`;
        const btn = div.querySelector('[data-bp-recheck]');
        btn?.addEventListener('click', (e) => {
          e.stopPropagation();
          const v = getLatestVitals(patientId);
          const now = gameState.getStateSlice('currentTime');
          if (v?.bp) {
            recordPatientVitals(patientId, v, now, 'recheck');
            div.innerHTML = `BP: ${v.bp} <span class="text-[10px] text-slate-500">(${formatHHMM(now)})</span>`;
          }
        });
      }
    });
  });
}

export function maybeTriggerBpRecall(nowHhmm, opts = {}) {
  if (!shouldRunShiftFeatures('bpRecall') && !opts.force) return null;
  const c = cfg();
  if (c.enabled === false && !opts.force) return null;
  if (isChallengeActive() && !opts.force) return null;

  const elapsed = minutesFromShiftAnchor(nowHhmm);
  if (elapsed == null) return null;

  const clinical = getClinicalState();
  const state = clinical.bpRecalls || { asked: [], hiddenCharts: false };

  if (!state.hiddenCharts && elapsed >= (Number(c.hideChartAfterMins) || 15)) {
    hideStaticChartBp();
    patchClinicalState({ bpRecalls: { ...state, hiddenCharts: true } });
  }

  const asked = Array.isArray(state.asked) ? state.asked : [];
  if (!opts.force) {
    if (elapsed < (Number(c.firstAskAfterMins) || 45)) return null;
    if (asked.length >= (Number(c.maxPerShift) || 2)) return null;
    const last = asked[asked.length - 1];
    if (last && (elapsed - last.elapsed) < (Number(c.minGapMins) || 90)) return null;
  }

  const patients = [...(gameState.getStateSlice('patients')?.values() || [])].filter((p) => {
    if (p.status !== 'active') return false;
    const v = getLatestVitals(p.id);
    return Boolean(v?.bp);
  });
  if (!patients.length) return null;

  const rand = typeof opts.random === 'function' ? opts.random : Math.random;
  const chosen = opts.patientId
    ? patients.find((p) => p.id === opts.patientId) || patients[0]
    : patients[Math.floor(rand() * patients.length)];

  const task = buildBpRecallTaskForPatient(chosen.id, nowHhmm);
  if (!task) return null;

  patchClinicalState({
    bpRecalls: {
      ...state,
      hiddenCharts: true,
      asked: [...asked, { patientId: chosen.id, elapsed, at: nowHhmm, taskId: task.id }]
    }
  });
  return task;
}

export function initBpRecall() {
  registerTimeHook('e15-bp-recall', (now) => {
    maybeTriggerBpRecall(now);
  });
}

export default {
  buildBpDistractors,
  buildBpRecallTaskForPatient,
  hideStaticChartBp,
  maybeTriggerBpRecall,
  initBpRecall
};

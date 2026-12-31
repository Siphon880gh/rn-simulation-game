/**
 * E17.M5: Charge nurse reminders, unit/condition charting frequency (ICU sepsis Q2),
 * outstanding charting tracker in right rail, and separate patientSafety vs jobSafety scoring helpers.
 */
import gameState from './game-state.js';
import { addMinutesToHhmm as addMinutesToMilitaryTime } from './availability-windows.js';
import { registerShiftReadyHook, registerTimeHook, createIdempotentTask } from './shift-features.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import { showShellToast } from './critical-labs.js';

let initialized = false;

export function getChartingFrequencyHours(patient, department) {
  const dept = String(department || gameState.getStateSlice('scenarioPack')?.department || 'medsurg').toLowerCase();
  const dx = String(patient?.diagnosis || '').toLowerCase();
  if (dept === 'icu' && /sepsis|septic|shock/.test(dx)) return 2; // ICU sepsis Q2h
  if (dept === 'icu') return 4;
  if (dept === 'tele' || dept === 'ed') return 4;
  return 8; // Med-Surg / Subacute baseline Q8h (once per shift minimum + PRN)
}

export function seedChartingTasks() {
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || 'medsurg').toLowerCase();
  const startTime = gameState.getStateSlice('game')?.startTime ?? 1900;
  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  const created = [];

  for (const p of patients) {
    const freqH = getChartingFrequencyHours(p, dept);
    if (freqH <= 2) {
      // ICU sepsis Q2h charting checkpoints (first 2 checkpoints visible early)
      for (let i = 1; i <= 2; i++) {
        const sched = addMinutesToMilitaryTime(startTime, i * 120);
        const exp = addMinutesToMilitaryTime(sched, 60);
        const t = createIdempotentTask({
          id: `${p.id}-chart-q2h-${i}`,
          type: 'assessment',
          name: `Chart ICU Sepsis Q2h Assessment (#${i})`,
          patientId: p.id,
          scheduled: sched,
          expire: exp,
          durationMins: 5,
          status: 'active',
          description: 'ICU sepsis requires Q2h focused assessment & lactate/hemodynamic charting.',
          metadata: { kind: 'chart-assessment', chartingFrequencyHours: 2 }
        });
        if (t) created.push(t);
      }
    }
  }
  renderOutstandingChartingTracker();
  return created;
}

export function getOutstandingChartingTasks() {
  const tasks = Array.from(gameState.getStateSlice('tasks')?.values() || []);
  return tasks.filter((t) =>
    t.status === 'active' &&
    (t.metadata?.kind === 'chart-assessment' || /charts+/i.test(String(t.name || '')))
  );
}

export function renderOutstandingChartingTracker() {
  if (typeof document === 'undefined') return;
  const rail = document.querySelector('#right-panel, .right-rail, aside, #task-sidebar, #game-alerts');
  if (!rail) return;
  const outstanding = getOutstandingChartingTasks();
  let host = document.getElementById('e17-charting-tracker');
  if (!host) {
    host = document.createElement('section');
    host.id = 'e17-charting-tracker';
    host.className = 'mt-3 p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/70 text-xs';
    rail.appendChild(host);
  }
  host.innerHTML = `
    <div class="font-semibold text-indigo-900 flex items-center justify-between">
      <span><i class="fas fa-clipboard-list mr-1"></i>Outstanding Charting</span>
      <span class="px-1.5 py-0.5 rounded bg-indigo-200 text-indigo-900 font-bold" data-outstanding-charting-count>${outstanding.length}</span>
    </div>
    ${outstanding.length === 0
      ? '<p class="mt-1 text-emerald-700">All required charting up to date.</p>'
      : `<ul class="mt-1 space-y-0.5 text-indigo-900">${outstanding.slice(0, 6).map((t) => `<li>• ${t.name}</li>`).join('')}</ul>`}
  `;
}

export function maybeTriggerChargeNurseReminder(now) {
  const outstanding = getOutstandingChartingTasks();
  if (!outstanding.length) return false;
  const lastRem = getClinicalState().lastChargeReminderTime;
  if (lastRem === now) return false;
  patchClinicalState({ lastChargeReminderTime: now });
  showShellToast(`Charge Nurse Reminder: You have ${outstanding.length} outstanding charting item(s) due.`, 'info');
  return true;
}

/**
 * Compute separate Patient Safety (clinical harm) and Job Safety / Reputation (charting, duties, timeliness) scores.
 */
export function computeDualSafetyScores(tasksMap, clinicalState) {
  const tasks = Array.from(tasksMap?.values ? tasksMap.values() : []);
  const medErrors = (clinicalState?.medErrors || []).length;
  const missedClinical = tasks.filter((t) =>
    t.status === 'missed' &&
    !t.metadata?.informational &&
    ['med', 'iv', 'criticallab', 'procedure'].includes(t.type)
  ).length;
  const patientSafety = Math.max(0, Math.min(100, 100 - medErrors * 15 - missedClinical * 10));

  const missedCharting = tasks.filter((t) =>
    t.status === 'missed' &&
    (t.metadata?.kind === 'chart-assessment' || /chart/i.test(String(t.name || '')))
  ).length;
  const dutyPenalties = Number(clinicalState?.jobSafetyPenalties || 0);
  const jobSafety = Math.max(0, Math.min(100, 100 - missedCharting * 10 - dutyPenalties));

  return { patientSafety, jobSafety, medErrors, missedClinical, missedCharting, dutyPenalties };
}

export function initChartingTracker() {
  if (initialized) return;
  initialized = true;

  registerShiftReadyHook('e17-charting-tracker', () => {
    seedChartingTasks();
  });

  registerTimeHook('e17-charting-tick', (now) => {
    renderOutstandingChartingTracker();
    // Remind at 4h and 8h into shift if charting is still outstanding
    const start = gameState.getStateSlice('game')?.startTime ?? 1900;
    const rem1 = addMinutesToMilitaryTime(start, 240);
    const rem2 = addMinutesToMilitaryTime(start, 480);
    if (now === rem1 || now === rem2) {
      maybeTriggerChargeNurseReminder(now);
    }
  });
}

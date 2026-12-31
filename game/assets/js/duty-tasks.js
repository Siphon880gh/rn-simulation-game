/**
 * E17.M2: Hidden Duty Tasks (night G-tube/suction supply changes, wound care, IV tubing changes).
 * Hidden behind a collapsed accordion showing count only; includes local "Cheat: reveal duties" button
 * that calls recordCheatUsed(). Missed hidden duties penalize reputation/jobSafety once.
 */
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import { addMinutesToHhmm as addMinutesToMilitaryTime, minutesFromShiftAnchor } from './availability-windows.js';
import { registerShiftReadyHook, registerTimeHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';
import { recordCheatUsed } from './scoring.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import { showShellToast } from './critical-labs.js';

let initialized = false;

export const HIDDEN_DUTY_CATALOG = [
  {
    id: 'night-gtube-suction-supplies',
    name: 'Night supply change: G-tube & suction canister/tubing',
    shiftKind: 'night',
    departments: ['subacute', 'icu', 'medsurg'],
    offsetMins: 180,
    expireOffsetMins: 480,
    durationMins: 10,
    quiz: [
      {
        id: 'duty-supply-date',
        type: 'choice',
        prompt: 'When changing G-tube feeding bags/sets and suction tubing on night shift, what must you always do?',
        correct: 'Date/time-label new tubing and verify enteral pump rate & suction settings',
        choices: [
          'Date/time-label new tubing and verify enteral pump rate & suction settings',
          'Reuse the previous shift bag for 72 hours without labeling',
          'Disconnect suction permanently after replacing the canister',
          'Skip flushing the G-tube before restarting feeds'
        ]
      }
    ]
  },
  {
    id: 'wound-care-dressing',
    name: 'Scheduled wound care / dressing change',
    shiftKind: 'any',
    departments: ['medsurg', 'subacute', 'tele', 'icu'],
    offsetMins: 120,
    expireOffsetMins: 420,
    durationMins: 12,
    quiz: [
      {
        id: 'duty-wound-step',
        type: 'choice',
        prompt: 'Before applying a new sterile/clean dressing during scheduled wound care, what should you document?',
        correct: 'Wound dimensions, drainage character/amount, surrounding skin, and patient tolerance',
        choices: [
          'Wound dimensions, drainage character/amount, surrounding skin, and patient tolerance',
          'Only that gauze was placed, without inspecting the wound bed',
          'Nothing until the physician rounds tomorrow',
          'Skip hand hygiene if wearing non-sterile gloves'
        ]
      }
    ]
  },
  {
    id: 'iv-tubing-change-duty',
    name: 'IV tubing change due (label & prime new set)',
    shiftKind: 'any',
    departments: ['medsurg', 'tele', 'icu', 'ed'],
    offsetMins: 240,
    expireOffsetMins: 540,
    durationMins: 8,
    quiz: [
      {
        id: 'duty-iv-tubing',
        type: 'choice',
        prompt: 'Primary continuous IV tubing vs intermittent secondary IVPB tubing change frequency (facility policy varies):',
        correct: 'Primary typically up to 4 days (96h); intermittent secondary typically every 1 day (24h)',
        choices: [
          'Primary typically up to 4 days (96h); intermittent secondary typically every 1 day (24h)',
          'Both primary and secondary tubing are kept for 14 days',
          'Never date IV tubing labels',
          'Change primary tubing only when the bag runs dry'
        ]
      }
    ]
  }
];

function getHiddenDutiesList() {
  return getClinicalState().hiddenDuties || [];
}

function saveHiddenDutiesList(list) {
  patchClinicalState({ hiddenDuties: list });
}

export function seedHiddenDutiesForShift() {
  const pack = gameState.getStateSlice('scenarioPack');
  const dept = String(pack?.department || 'medsurg').toLowerCase();
  const shiftKind = String(gameState.getStateSlice('game')?.shiftKind || 'night').toLowerCase();
  const startTime = gameState.getStateSlice('game')?.startTime ?? 1900;
  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  if (!patients.length) return [];

  const matching = HIDDEN_DUTY_CATALOG.filter((d) =>
    (d.shiftKind === 'any' || d.shiftKind === shiftKind) &&
    d.departments.includes(dept)
  );

  const duties = [];
  matching.forEach((def, idx) => {
    const patient = patients[idx % patients.length];
    const scheduled = addMinutesToMilitaryTime(startTime, def.offsetMins);
    const expire = addMinutesToMilitaryTime(startTime, def.expireOffsetMins);
    const taskId = `hidden-duty-${def.id}-${patient.id}`;
    const task = createIdempotentTask({
      id: taskId,
      type: 'assessment',
      name: def.name,
      patientId: patient.id,
      scheduled,
      expire,
      durationMins: def.durationMins,
      status: 'active',
      description: 'Recurring unit duty not always listed on the handoff checklist.',
      metadata: {
        kind: 'hidden-duty',
        dutyId: def.id,
        hiddenDuty: true
      }
    });
    if (task) {
      duties.push({
        taskId: task.id,
        dutyId: def.id,
        patientId: patient.id,
        patientName: patient.name,
        name: def.name,
        scheduled,
        expire,
        penalized: false
      });
    }
  });

  saveHiddenDutiesList(duties);
  renderHiddenDutiesAccordion();
  return duties;
}

export function revealHiddenDutiesWithCheat() {
  recordCheatUsed('reveal-hidden-duties');
  patchClinicalState({ hiddenDutiesRevealed: true });
  renderHiddenDutiesAccordion();
  return true;
}

export function checkMissedHiddenDuties(currentTime) {
  const duties = getHiddenDutiesList();
  if (!duties.length) return 0;
  const tasks = gameState.getStateSlice('tasks');
  let newlyMissed = 0;
  const updated = duties.map((d) => {
    if (d.penalized) return d;
    const t = tasks?.get(d.taskId);
    if (!t || t.status === 'completed' || t.status === 'closed') return d;
    const past = minutesFromShiftAnchor(currentTime) - minutesFromShiftAnchor(d.expire);
    if (past > 0 && past < 720) {
      newlyMissed += 1;
      return { ...d, penalized: true };
    }
    return d;
  });
  if (newlyMissed > 0) {
    saveHiddenDutiesList(updated);
    const cur = getClinicalState().jobSafetyPenalties || 0;
    patchClinicalState({ jobSafetyPenalties: cur + newlyMissed * 5 });
    showShellToast(`Missed ${newlyMissed} hidden unit dut${newlyMissed === 1 ? 'y' : 'ies'} — charge nurse noted.`, 'warning');
    renderHiddenDutiesAccordion();
  }
  return newlyMissed;
}

export function renderHiddenDutiesAccordion() {
  if (typeof document === 'undefined') return;
  const rail = document.querySelector('#right-panel, .right-rail, aside, #task-sidebar, #game-alerts');
  if (!rail) return;
  const duties = getHiddenDutiesList();
  const tasks = gameState.getStateSlice('tasks');
  const activeCount = duties.filter((d) => {
    const t = tasks?.get(d.taskId);
    return t && t.status === 'active';
  }).length;
  const revealed = Boolean(getClinicalState().hiddenDutiesRevealed);

  let host = document.getElementById('e17-hidden-duties-host');
  if (!host) {
    host = document.createElement('section');
    host.id = 'e17-hidden-duties-host';
    host.className = 'mt-3 p-2.5 rounded-lg border border-slate-200 bg-white shadow-sm text-xs';
    rail.appendChild(host);
  }

  host.innerHTML = `
    <details ${revealed ? 'open' : ''} data-hidden-duties-accordion>
      <summary class="cursor-pointer font-semibold text-slate-800 flex items-center justify-between">
        <span>Hidden Duties (<span data-hidden-duties-count>${activeCount}</span>)</span>
        <span class="text-[11px] text-slate-500">${revealed ? 'Revealed' : 'Count only'}</span>
      </summary>
      <div class="mt-2 space-y-2">
        ${!revealed ? `
          <p class="text-slate-600">There are <strong>${activeCount}</strong> recurring unit duties due this shift. Check patient rooms/supplies or reveal below.</p>
          <button type="button" data-cheat-reveal-duties class="px-2 py-1 rounded bg-amber-100 text-amber-900 border border-amber-300 font-medium hover:bg-amber-200">
            Cheat: reveal duties
          </button>
        ` : duties.map((d) => {
          const t = tasks?.get(d.taskId);
          const done = t?.status === 'completed';
          return `
            <details class="rounded border border-slate-200 p-1.5 bg-slate-50">
              <summary class="cursor-pointer font-medium ${done ? 'line-through text-emerald-700' : 'text-slate-800'}">
                ${d.name} (${d.patientName})
              </summary>
              <div class="mt-1 text-[11px] text-slate-600">
                Due before ${String(d.expire).padStart(4, '0')} · Status: ${t?.status || 'active'}
              </div>
            </details>
          `;
        }).join('')}
      </div>
    </details>
  `;

  const btn = host.querySelector('[data-cheat-reveal-duties]');
  if (btn) {
    btn.addEventListener('click', () => revealHiddenDutiesWithCheat());
  }
}

export function initDutyTasks() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e17-hidden-duty-quiz',
    priority: 45,
    matches: (task) => Boolean(task?.metadata?.hiddenDuty),
    buildSteps: (task) => {
      const def = HIDDEN_DUTY_CATALOG.find((d) => d.id === task?.metadata?.dutyId);
      return def ? def.quiz : [];
    }
  });

  registerShiftReadyHook('e17-hidden-duties', () => {
    seedHiddenDutiesForShift();
  });

  registerTimeHook('e17-hidden-duties-check', (now) => {
    checkMissedHiddenDuties(now);
  });
}

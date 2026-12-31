/**
 * E19.M2: Subacute report flow (bathing, G-tube feeds, vents/trachs),
 * crushing meds quiz, and night supply & dressing changes.
 */
import gameState from './game-state.js';
import { addMinutesToHhmm } from './availability-windows.js';
import { registerShiftReadyHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';

let initialized = false;

export const SUBACUTE_REPORT_STEPS = [
  {
    id: 'subacute-gtube-vent-check',
    type: 'sata',
    prompt: 'Subacute Shift Report & Room Safety Check — select ALL items to verify during handoff for a G-tube + trach/vent resident:',
    options: [
      'G-tube formula, pump rate, HOB elevated ≥30°, and flush schedule',
      'Trach/vent settings, emergency bedside trach kit (same size + one size smaller) & working suction',
      'Scheduled bathing / skin integrity turning schedule & wound dressings',
      'Turn off the ventilator low-pressure alarm so the resident sleeps better'
    ],
    correct: [
      'G-tube formula, pump rate, HOB elevated ≥30°, and flush schedule',
      'Trach/vent settings, emergency bedside trach kit (same size + one size smaller) & working suction',
      'Scheduled bathing / skin integrity turning schedule & wound dressings'
    ]
  }
];

export const CRUSH_MEDS_STEPS = [
  {
    id: 'subacute-crush-meds',
    type: 'sata',
    prompt: 'Crushing Meds for G-tube Administration — select ALL medications that must NOT be crushed:',
    options: [
      'Metoprolol succinate ER (extended-release)',
      'Omeprazole delayed-release enteric-coated capsule/tablet',
      'Nitroglycerin sublingual tablet',
      'Acetaminophen 325 mg immediate-release plain tablet'
    ],
    correct: [
      'Metoprolol succinate ER (extended-release)',
      'Omeprazole delayed-release enteric-coated capsule/tablet',
      'Nitroglycerin sublingual tablet'
    ],
    rationale: 'Never crush ER/XR/SR, enteric-coated/delayed-release, or sublingual tablets; request liquid/alternative formulation from pharmacy/MD.'
  },
  {
    id: 'subacute-gtube-flush',
    type: 'choice',
    prompt: 'When administering multiple crushed immediate-release meds via G-tube, how should you give them?',
    correct: 'Give each medication separately, flushing with water before, between each med, and after',
    choices: [
      'Give each medication separately, flushing with water before, between each med, and after',
      'Mix all crushed pills together into the enteral feeding bag',
      'Never flush with water between medications',
      'Lay the patient completely flat while pushing medications'
    ]
  }
];

export function seedSubacuteTasks() {
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();
  if (dept !== 'subacute') return [];
  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  if (!patients.length) return [];
  const start = gameState.getStateSlice('game')?.startTime ?? 1900;
  const created = [];

  const rep = createIdempotentTask({
    id: `${patients[0].id}-subacute-report`,
    type: 'assessment',
    name: 'Subacute Report: Bathing, G-tube & Trach/Vent Check',
    patientId: patients[0].id,
    scheduled: start,
    expire: addMinutesToHhmm(start, 90),
    durationMins: 6,
    status: 'active',
    description: 'Verify bathing schedule, G-tube feeds/flushes, and trach/vent emergency equipment.',
    metadata: { kind: 'subacute-report' }
  });
  if (rep) created.push(rep);

  const p2 = patients[1] || patients[0];
  const crush = createIdempotentTask({
    id: `${p2.id}-subacute-crush-meds`,
    type: 'med',
    name: 'G-tube Med Pass (Check Crushable vs Do-Not-Crush)',
    patientId: p2.id,
    scheduled: addMinutesToHhmm(start, 60),
    expire: addMinutesToHhmm(start, 180),
    durationMins: 8,
    status: 'active',
    description: 'Verify which ordered medications can safely be crushed for G-tube administration.',
    metadata: { kind: 'subacute-crush-meds' }
  });
  if (crush) created.push(crush);

  return created;
}

export function initSubacuteReport() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e19-subacute-report-quiz',
    priority: 63,
    match: (task) => task?.metadata?.kind === 'subacute-report',
    buildSteps: () => SUBACUTE_REPORT_STEPS
  });

  registerClinicalQuizRule({
    id: 'e19-subacute-crush-quiz',
    priority: 63,
    match: (task) => task?.metadata?.kind === 'subacute-crush-meds',
    buildSteps: () => CRUSH_MEDS_STEPS
  });

  registerShiftReadyHook('e19-subacute-seed', () => {
    seedSubacuteTasks();
  });
}

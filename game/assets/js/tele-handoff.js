/**
 * E19.M1: Telemetry SBAR vs printed telemetry strip comparison.
 */
import gameState from './game-state.js';
import { addMinutesToHhmm } from './availability-windows.js';
import { registerShiftReadyHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';

let initialized = false;

export const TELE_STRIP_CASES = [
  {
    id: 'tele-mismatch-afib',
    verbalSbar: 'Normal sinus rhythm (NSR) at 78 bpm, no ectopy.',
    printedStrip: 'Irregularly irregular rhythm, absent P waves, ventricular rate 132 bpm (AFib with RVR).',
    matches: false,
    steps: [
      {
        id: 'tele-compare-1',
        type: 'choice',
        prompt: 'SBAR says "NSR at 78 bpm," but the printed telemetry strip shows irregularly irregular QRS complexes with absent P waves at 132 bpm. Does the strip match SBAR?',
        correct: 'No — discrepancy (AFib with RVR); assess patient immediately, verify leads/vitals, and notify provider',
        choices: [
          'No — discrepancy (AFib with RVR); assess patient immediately, verify leads/vitals, and notify provider',
          'Yes — close enough to NSR, file the strip without assessing',
          'Ignore the printed strip and chart NSR because SBAR said so',
          'Turn off the telemetry alarms to prevent alarm fatigue'
        ]
      }
    ]
  },
  {
    id: 'tele-match-nsr',
    verbalSbar: 'NSR at 72 bpm with occasional unifocal PVCs.',
    printedStrip: 'Regular sinus rhythm at 72 bpm, PR 0.16s, QRS 0.08s, 2 unifocal PVCs on 6-second strip.',
    matches: true,
    steps: [
      {
        id: 'tele-compare-2',
        type: 'choice',
        prompt: 'SBAR says "NSR at 72 bpm with occasional unifocal PVCs," and the printed strip confirms regular sinus rhythm at 72 bpm with 2 unifocal PVCs. Best documentation step?',
        correct: 'Confirm strip matches SBAR, document rhythm/measurements & baseline PVCs, and check K+/Mg2+ trends',
        choices: [
          'Confirm strip matches SBAR, document rhythm/measurements & baseline PVCs, and check K+/Mg2+ trends',
          'Call a Code Blue immediately for 2 unifocal PVCs in a stable patient',
          'Discard the printed strip without documenting',
          'Give IV adenosine for sinus rhythm at 72 bpm'
        ]
      }
    ]
  }
];

export function seedTeleHandoffTask() {
  const dept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();
  if (dept !== 'tele') return null;
  const first = Array.from(gameState.getStateSlice('patients')?.values() || [])[0];
  if (!first) return null;
  const start = gameState.getStateSlice('game')?.startTime ?? 1900;
  return createIdempotentTask({
    id: `${first.id}-tele-sbar-strip`,
    type: 'assessment',
    name: 'Compare Tele SBAR vs Printed Strip',
    patientId: first.id,
    scheduled: start,
    expire: addMinutesToHhmm(start, 90),
    durationMins: 5,
    status: 'active',
    description: 'Verify verbal SBAR rhythm against the printed 6-second telemetry strip.',
    metadata: { kind: 'tele-sbar-strip', caseId: TELE_STRIP_CASES[0].id }
  });
}

export function initTeleHandoff() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e19-tele-sbar-strip',
    priority: 64,
    match: (task) => task?.metadata?.kind === 'tele-sbar-strip',
    buildSteps: (task) => {
      const c = TELE_STRIP_CASES.find((x) => x.id === task?.metadata?.caseId) || TELE_STRIP_CASES[0];
      return c.steps;
    }
  });

  registerShiftReadyHook('e19-tele-handoff', () => {
    seedTeleHandoffTask();
  });
}

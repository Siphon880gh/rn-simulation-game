/**
 * E17.M4: Chaotic shift events (short staffed, missing patient, missing bladder scanner,
 * screaming patient, unresponsive doctors with escalation, abnormal daily weights).
 */
import gameState from './game-state.js';
import { addMinutesToHhmm as addMinutesToMilitaryTime } from './availability-windows.js';
import { registerShiftReadyHook, registerTimeHook, createIdempotentTask } from './shift-features.js';
import { registerClinicalQuizRule } from './challenges/skills/clinical-sequence/config.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import { showShellToast } from './critical-labs.js';

let initialized = false;

export const CHAOS_EVENT_TYPES = [
  {
    id: 'short-staffed',
    title: 'Short-staffed floor alert',
    offsetMins: 45,
    effect: 'CNA staffing reduced for this shift — plan delegation carefully.',
    quiz: {
      id: 'chaos-short-staff',
      type: 'choice',
      prompt: 'The unit is short-staffed with only one CNA for the wing. What is your best RN prioritization?',
      correct: 'Cluster care, delegate appropriate non-assessment tasks, and prioritize unstable patients first',
      choices: [
        'Cluster care, delegate appropriate non-assessment tasks, and prioritize unstable patients first',
        'Delegate initial nursing assessments and IV push meds to the CNA',
        'Skip safety checks to finish faster',
        'Refuse all call lights until shift change'
      ]
    }
  },
  {
    id: 'missing-patient',
    title: 'Missing patient from room',
    offsetMins: 150,
    effect: 'Patient is not in bed when you enter the room.',
    quiz: {
      id: 'chaos-missing-pt',
      type: 'choice',
      prompt: 'You enter the room and the patient is missing (bathroom empty, telemetry lead off). First steps?',
      correct: 'Check immediate unit/hallway, notify charge nurse & security per elopement protocol, and document',
      choices: [
        'Check immediate unit/hallway, notify charge nurse & security per elopement protocol, and document',
        'Wait 2 hours to see if they return before telling anyone',
        'Mark the patient discharged without notifying the provider',
        'Turn off the telemetry monitor alarm and move on'
      ]
    }
  },
  {
    id: 'missing-bladder-scanner',
    title: 'Missing bladder scanner',
    offsetMins: 210,
    effect: 'Bladder scanner is missing from the clean utility room.',
    quiz: {
      id: 'chaos-bladder-scanner',
      type: 'choice',
      prompt: 'You need a post-void residual check, but the unit bladder scanner is missing. Best action?',
      correct: 'Check adjacent pods/rooms or borrow from a neighboring unit, and assess the patient for distension/discomfort',
      choices: [
        'Check adjacent pods/rooms or borrow from a neighboring unit, and assess the patient for distension/discomfort',
        'Chart a normal PVR without scanning',
        'Insert an indwelling Foley catheter without an order',
        'Cancel the order yourself'
      ]
    }
  },
  {
    id: 'screaming-patient',
    title: 'Screaming / agitated patient down the hall',
    offsetMins: 270,
    effect: 'A patient is yelling loudly and disturbing the hall.',
    quiz: {
      id: 'chaos-screaming',
      type: 'choice',
      prompt: 'A patient is screaming in distress. What is your priority nursing response?',
      correct: 'Assess immediately for safety, hypoxia, pain, or delirium, use calm de-escalation, and notify provider if acute change',
      choices: [
        'Assess immediately for safety, hypoxia, pain, or delirium, use calm de-escalation, and notify provider if acute change',
        'Close the door so other rooms cannot hear',
        'Apply physical restraints immediately without assessment or order',
        'Ignore them until scheduled med pass'
      ]
    }
  },
  {
    id: 'unresponsive-doctor',
    title: 'Unresponsive doctor page — escalate',
    offsetMins: 330,
    effect: 'Primary doctor has not returned two urgent pages.',
    quiz: {
      id: 'chaos-unresponsive-md',
      type: 'choice',
      prompt: 'You paged the primary provider twice for a concerning clinical change with no response. Next step?',
      correct: 'Escalate via chain of command (charge nurse, covering/attending MD, or Rapid Response if unstable) and document times',
      choices: [
        'Escalate via chain of command (charge nurse, covering/attending MD, or Rapid Response if unstable) and document times',
        'Stop paging and wait for morning rounds',
        'Give unprescribed medications while waiting',
        'Delete the earlier page from the log'
      ]
    }
  },
  {
    id: 'abnormal-daily-weight',
    title: 'Abnormal daily weight (+2.8 kg overnight)',
    offsetMins: 90,
    effect: 'Daily weight jumped sharply compared to yesterday.',
    quiz: {
      id: 'chaos-daily-weight',
      type: 'choice',
      prompt: 'A CHF patient gained +2.8 kg (6.2 lb) overnight. What should you do?',
      correct: 'Verify scale/reweigh consistently, assess lungs/edema/I&O, and notify the provider promptly',
      choices: [
        'Verify scale/reweigh consistently, assess lungs/edema/I&O, and notify the provider promptly',
        'Ignore it because daily weights always fluctuate by 3 kg',
        'Double the diuretic dose without an order',
        'Encourage 3 liters of extra oral fluids'
      ]
    }
  }
];

export function triggerChaosEvent(eventId, currentTime) {
  const def = CHAOS_EVENT_TYPES.find((e) => e.id === eventId);
  if (!def) return null;
  const fired = new Set(getClinicalState().firedChaosEvents || []);
  if (fired.has(eventId)) return null;

  const patients = Array.from(gameState.getStateSlice('patients')?.values() || []);
  const patient = patients[0] || null;
  const now = currentTime ?? gameState.getStateSlice('game')?.currentTime ?? 1900;
  const task = createIdempotentTask({
    id: `chaos-${def.id}`,
    type: 'assessment',
    name: def.title,
    patientId: patient?.id || null,
    scheduled: now,
    expire: addMinutesToMilitaryTime(now, 90),
    durationMins: 6,
    status: 'active',
    description: def.effect,
    metadata: {
      kind: 'chaos-event',
      chaosEventId: def.id
    }
  });

  fired.add(eventId);
  patchClinicalState({ firedChaosEvents: Array.from(fired) });
  showShellToast(`Unit Event: ${def.title}`, 'warning');
  return task;
}

export function initChaosEvents() {
  if (initialized) return;
  initialized = true;

  registerClinicalQuizRule({
    id: 'e17-chaos-event-quiz',
    priority: 42,
    matches: (task) => task?.metadata?.kind === 'chaos-event',
    buildSteps: (task) => {
      const def = CHAOS_EVENT_TYPES.find((e) => e.id === task?.metadata?.chaosEventId);
      return def ? [def.quiz] : [];
    }
  });

  // Schedule 2 deterministic-per-shift chaos events at configured offsets
  registerShiftReadyHook('e17-chaos-schedule', () => {
    const startTime = gameState.getStateSlice('game')?.startTime ?? 1900;
    const dept = String(gameState.getStateSlice('scenarioPack')?.department || 'medsurg').toLowerCase();
    const picks = dept === 'icu'
      ? ['unresponsive-doctor', 'abnormal-daily-weight']
      : ['short-staffed', 'abnormal-daily-weight', 'missing-bladder-scanner'];
    patchClinicalState({
      scheduledChaos: picks.map((id) => {
        const def = CHAOS_EVENT_TYPES.find((e) => e.id === id);
        return { id, triggerAt: addMinutesToMilitaryTime(startTime, def?.offsetMins || 90) };
      })
    });
  });

  registerTimeHook('e17-chaos-tick', (now) => {
    const sched = getClinicalState().scheduledChaos || [];
    const fired = new Set(getClinicalState().firedChaosEvents || []);
    for (const item of sched) {
      if (!fired.has(item.id) && now === item.triggerAt) {
        triggerChaosEvent(item.id, now);
      }
    }
  });
}

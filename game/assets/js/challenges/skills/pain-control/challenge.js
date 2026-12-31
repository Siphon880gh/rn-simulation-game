/**
 * E18.M1: Dedicated Pain Control mini-game (first-time required) + 1h reassessment spawner.
 */
import { painControlChallengeConfig } from './config.js';
import { registerClinicalQuizRule } from '../clinical-sequence/config.js';
import { registerTaskCompleteHook, createIdempotentTask } from '../../../shift-features.js';
import { addMinutesToHhmm } from '../../../availability-windows.js';
import gameState from '../../../game-state.js';

let registered = false;

export function isPainControlTask(task) {
  if (!task) return false;
  if (task.metadata?.kind === 'pain-control' || task.metadata?.painControl) return true;
  const n = String(task.name || '').toLowerCase();
  return /pain\s*med|hydromorphone|dilaudid|oxycodone|norco|percocet|fentanyl|prn\s*pain/.test(n);
}

export function spawnPainReassessmentTask(parentTask, nowHhmm) {
  if (!parentTask?.patientId) return null;
  const now = nowHhmm ?? gameState.getStateSlice('game')?.currentTime ?? 1900;
  const sched = addMinutesToHhmm(now, painControlChallengeConfig.reassessDelayMins);
  const exp = addMinutesToHhmm(sched, 45);
  return createIdempotentTask({
    id: `${parentTask.id}-reassess-1h`,
    type: 'assessment',
    name: `Pain reassessment (1h post-${parentTask.name})`,
    patientId: parentTask.patientId,
    scheduled: sched,
    expire: exp,
    durationMins: 4,
    status: 'active',
    description: 'Reassess pain score, sedation level, and respiratory rate 1 hour after analgesic administration.',
    metadata: {
      kind: 'pain-reassessment',
      parentTaskId: parentTask.id
    }
  });
}

export function initPainControlChallenge() {
  if (registered) return;
  registered = true;
  registerClinicalQuizRule({
    id: 'e18-pain-control-quiz',
    priority: 62,
    miniGameId: 'pain-control',
    match: (task) => isPainControlTask(task),
    buildSteps: () => painControlChallengeConfig.steps
  });
  registerTaskCompleteHook('e18-pain-reassess', (task, now) => {
    if (isPainControlTask(task) && task.metadata?.kind !== 'pain-reassessment') {
      spawnPainReassessmentTask(task, now);
    }
  });
}

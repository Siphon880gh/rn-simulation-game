/**
 * E18.M1: Dedicated GCS quiz mini-game (first-time required).
 */
import { gcsChallengeConfig } from './config.js';
import { registerClinicalQuizRule } from '../clinical-sequence/config.js';

let registered = false;

export function buildGcsSteps(caseIndex = 0) {
  const c = gcsChallengeConfig.cases[caseIndex % gcsChallengeConfig.cases.length];
  return [
    {
      id: `${c.id}-total`,
      type: 'numeric',
      prompt: `GCS Assessment: ${c.vignette} What is the total GCS score (3–15)?`,
      correct: c.total,
      tolerance: 0,
      unit: 'points',
      rationale: `E${c.eye} + V${c.verbal} + M${c.motor} = ${c.total}. ${c.interpretation}.`
    },
    {
      id: `${c.id}-action`,
      type: 'choice',
      prompt: 'Which GCS threshold classically signals need to prepare for airway protection ("less than 8, intubate")?',
      correct: 'GCS ≤ 8',
      choices: ['GCS ≤ 8', 'GCS ≤ 13', 'GCS = 15', 'GCS only matters if eyes are open'],
      rationale: 'A GCS of 8 or less indicates severe coma and inability to reliably protect the airway.'
    }
  ];
}

export function initGcsChallenge() {
  if (registered) return;
  registered = true;
  registerClinicalQuizRule({
    id: 'e18-gcs-quiz',
    priority: 65,
    miniGameId: 'gcs',
    match: (task) => /\bgcs\b|glasgow\s*coma|neuro\s*check/i.test(String(task?.name || '')) || task?.metadata?.kind === 'gcs',
    buildSteps: (task) => buildGcsSteps(Number(task?.metadata?.caseIndex) || 0)
  });
}

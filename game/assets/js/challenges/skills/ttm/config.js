/**
 * E18.M3: Targeted Temperature Management (TTM) mini-game config — ICU ONLY.
 */
export const ttmChallengeConfig = {
  id: 'ttm',
  label: 'Targeted Temperature Management (TTM)',
  allowedDepartments: ['icu'],
  steps: [
    {
      id: 'ttm-target-range',
      type: 'choice',
      prompt: 'Post-cardiac arrest ROSC patient remains comatose in ICU. What is the classic TTM target temperature range (or fever prevention per current guidelines)?',
      correct: 'Maintain constant target between 32°C and 36°C (or actively prevent fever ≤37.5°C per unit protocol) for ≥24h',
      choices: [
        'Maintain constant target between 32°C and 36°C (or actively prevent fever ≤37.5°C per unit protocol) for ≥24h',
        'Cool rapidly to 26°C for 72 hours',
        'Allow fever up to 39.5°C to stimulate awakening',
        'Stop temperature monitoring once ROSC is achieved'
      ]
    },
    {
      id: 'ttm-shivering',
      type: 'choice',
      prompt: 'During TTM cooling, the patient begins shivering vigorously. Why must you treat shivering promptly?',
      correct: 'Shivering raises metabolic demand/O2 consumption and fights target cooling — treat per shivering protocol (surface counter-warming, buspirone/magnesium/sedation/paralytics as ordered)',
      choices: [
        'Shivering raises metabolic demand/O2 consumption and fights target cooling — treat per shivering protocol (surface counter-warming, buspirone/magnesium/sedation/paralytics as ordered)',
        'Shivering improves neurological recovery and should be encouraged',
        'Turn off the cooling pads immediately and leave the patient unmonitored',
        'Give oral ice water by mouth to a comatose patient'
      ]
    },
    {
      id: 'ttm-rewarming-rate',
      type: 'choice',
      prompt: 'What is the safe controlled rewarming rate after the TTM maintenance phase?',
      correct: 'Slowly at 0.25–0.5°C per hour while watching for rebound hyperkalemia and hypotension',
      choices: [
        'Slowly at 0.25–0.5°C per hour while watching for rebound hyperkalemia and hypotension',
        'Rapidly at 3°C per hour with hot blankets',
        'No electrolyte monitoring is needed during rewarming',
        'Rewarm to 39°C before stopping'
      ]
    }
  ]
};
export default ttmChallengeConfig;

/**
 * E18.M1: Dedicated Pain Control quiz config (2nd-nurse narcotic count, scan/give, 1h reassessment, frequent-request patient).
 */
export const painControlChallengeConfig = {
  id: 'pain-control',
  label: 'Pain Control & Narcotic Safety',
  reassessDelayMins: 60,
  steps: [
    {
      id: 'pain-2nd-nurse-count',
      type: 'choice',
      prompt: 'You are pulling an IV opioid (hydromorphone/morphine) and need to waste part of the vial. What is required?',
      correct: 'Have a second licensed nurse witness the controlled-substance count/waste before discarding',
      choices: [
        'Have a second licensed nurse witness the controlled-substance count/waste before discarding',
        'Discard the extra medication in the regular trash and document later',
        'Save the partial vial in your pocket for the next dose',
        'Ask the patient to cosign the waste log'
      ],
      rationale: 'Controlled-substance waste requires a 2nd licensed nurse witness at the time of waste.'
    },
    {
      id: 'pain-admin-sequence',
      type: 'sequence',
      prompt: 'Order the safe opioid pain medication workflow:',
      items: [
        { id: 'assess', label: 'Assess pain score, sedation/respiratory status & allergies' },
        { id: 'count', label: 'Pull med & complete 2nd-nurse count/waste if partial vial' },
        { id: 'scan', label: 'Scan patient wristband & medication barcode, then administer' },
        { id: 'reassess', label: 'Reassess pain & respiratory status within 1 hour (earlier for IV)' }
      ],
      correctOrder: ['assess', 'count', 'scan', 'reassess']
    },
    {
      id: 'pain-frequent-request',
      type: 'choice',
      prompt: 'A patient rings every 30 minutes requesting PRN IV opioids before the Q4h interval is due. Best RN response?',
      correct: 'Perform a focused pain/sedation assessment, offer non-pharmacologic or scheduled adjunct options, and update the provider if pain is uncontrolled',
      choices: [
        'Perform a focused pain/sedation assessment, offer non-pharmacologic or scheduled adjunct options, and update the provider if pain is uncontrolled',
        'Give the opioid early without an order to quiet the call light',
        'Ignore the call light until the 4 hours are up',
        'Accuse the patient of drug-seeking and refuse further assessments'
      ]
    }
  ]
};
export default painControlChallengeConfig;

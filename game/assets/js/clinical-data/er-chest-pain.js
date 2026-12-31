/**
 * E19.M3: ER Chest-Pain Case data (EKG <=10 min, MONA, ED-med check, serial troponins).
 */
export const ER_CHEST_PAIN_CASE = {
  id: 'er-chest-pain-acs',
  title: 'ER Chest Pain / Suspected ACS Case',
  vignette: '58yo male arrives in ED with substernal chest pressure radiating to left jaw, diaphoresis, BP 146/88, HR 96, SpO2 96% on room air.',
  steps: [
    {
      id: 'er-cp-ekg',
      type: 'choice',
      prompt: 'Priority #1 upon ED arrival for acute chest pain — target time for 12-lead EKG?',
      correct: 'Obtain and have provider interpret a 12-lead EKG within 10 minutes of arrival',
      choices: [
        'Obtain and have provider interpret a 12-lead EKG within 10 minutes of arrival',
        'Wait 2 hours for initial troponin before doing an EKG',
        'Send patient to outpatient radiology first',
        'Give oral antacids and discharge if pain improves'
      ]
    },
    {
      id: 'er-cp-mona',
      type: 'sata',
      prompt: 'MONA / ACS initial ED workup — select ALL appropriate nursing actions for this patient (BP 146/88, SpO2 96% RA):',
      options: [
        'Chewable Aspirin 162–325 mg PO (if no allergy/contraindication)',
        'Sublingual Nitroglycerin per order AFTER screening for PDE-5 inhibitors (sildenafil/tadalafil) and right-ventricular MI / hypotension',
        'Establish IV access, continuous cardiac monitoring, and draw baseline troponin + labs',
        'Give high-flow 15 L/min non-rebreather O2 routinely even though SpO2 is 96%'
      ],
      correct: [
        'Chewable Aspirin 162–325 mg PO (if no allergy/contraindication)',
        'Sublingual Nitroglycerin per order AFTER screening for PDE-5 inhibitors (sildenafil/tadalafil) and right-ventricular MI / hypotension',
        'Establish IV access, continuous cardiac monitoring, and draw baseline troponin + labs'
      ],
      rationale: 'Supplemental O2 is reserved for SpO2 < 90% or respiratory distress; always check for PDE-5 inhibitors before nitroglycerin.'
    },
    {
      id: 'er-cp-ed-med-check',
      type: 'choice',
      prompt: 'Before giving ED Aspirin or Nitroglycerin, what medication check is essential?',
      correct: 'Verify EMS/pre-hospital meds already given (e.g. aspirin 324 mg in ambulance) and home PDE-5 inhibitor or anticoagulant use',
      choices: [
        'Verify EMS/pre-hospital meds already given (e.g. aspirin 324 mg in ambulance) and home PDE-5 inhibitor or anticoagulant use',
        'Skip medication reconciliation in the ER because it takes too long',
        'Repeat aspirin automatically without asking EMS',
        'Assume no home medications were taken'
      ]
    },
    {
      id: 'er-cp-serial-trop',
      type: 'choice',
      prompt: 'The first troponin is normal, and initial EKG shows non-specific ST changes. What is needed to rule out NSTEMI?',
      correct: 'Serial troponins (per hospital protocol, typically at 0h and 1–3h for high-sensitivity or 3–6h standard) and repeat EKGs if pain recurs',
      choices: [
        'Serial troponins (per hospital protocol, typically at 0h and 1–3h for high-sensitivity or 3–6h standard) and repeat EKGs if pain recurs',
        'Discharge immediately after a single normal troponin at 0 hours',
        'Stop cardiac monitoring after 15 minutes',
        'Never repeat an EKG even if chest pain worsens'
      ]
    }
  ]
};
export default ER_CHEST_PAIN_CASE;

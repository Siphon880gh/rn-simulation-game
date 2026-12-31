/**
 * E18.M1: Dedicated Glasgow Coma Scale (GCS) quiz config.
 */
export const gcsChallengeConfig = {
  id: 'gcs',
  label: 'Glasgow Coma Scale (GCS)',
  cases: [
    {
      id: 'gcs-case-1',
      vignette: 'Patient opens eyes to verbal command (E3), speaks confused sentences (V4), and localizes to pain (M5).',
      eye: 3,
      verbal: 4,
      motor: 5,
      total: 12,
      interpretation: 'Moderate impairment (9–12); monitor neuro checks closely'
    },
    {
      id: 'gcs-case-2',
      vignette: 'Patient opens eyes only to painful stimulus (E2), makes incomprehensible sounds (V2), and shows abnormal flexion/decorticate posturing (M3).',
      eye: 2,
      verbal: 2,
      motor: 3,
      total: 7,
      interpretation: 'Severe impairment (≤8) — prepare for airway protection / intubation'
    },
    {
      id: 'gcs-case-3',
      vignette: 'Patient opens eyes spontaneously (E4), is oriented ×4 (V5), and obeys commands (M6).',
      eye: 4,
      verbal: 5,
      motor: 6,
      total: 15,
      interpretation: 'Normal baseline (15)'
    }
  ]
};
export default gcsChallengeConfig;

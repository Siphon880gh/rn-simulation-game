/**
 * Fictional progress notes & diagnosis-to-anatomy question bank (E15.M3).
 * Unlocks at ~75% shift progress via E14.M2 unlockAtProgress.
 */
export const PROGRESS_NOTE_PROFILES = [
  {
    id: 'cardiac',
    match: /nstemi|acs|chest pain|heart failure|chf|cardiac|afib|mi\b/i,
    note: 'Progress note: Cardiac telemetry ongoing. Trending serial biomarkers, hemodynamics, and volume status. Continue guideline-directed therapy and monitor for chest discomfort or dyspnea.',
    questions: [
      {
        id: 'anat-heart-valves',
        category: 'Review/Think thru progress notes · Anatomy',
        type: 'choice',
        prompt: 'In normal forward blood flow through the heart, which valve separates the left atrium from the left ventricle?',
        choices: [
          'Mitral (bicuspid) valve',
          'Tricuspid valve',
          'Pulmonic valve',
          'Aortic valve'
        ],
        correct: 'Mitral (bicuspid) valve',
        rationale: 'Blood flows RA → tricuspid → RV → pulmonic → lungs → LA → mitral (bicuspid) → LV → aortic → body.'
      }
    ]
  },
  {
    id: 'pulmonary',
    match: /pneumonia|copd|asthma|vent|trach|respiratory|pe\b/i,
    note: 'Progress note: Respiratory status stable on current O2 support. Continue bronchodilators/airway clearance and monitor breath sounds across all lung fields.',
    questions: [
      {
        id: 'anat-lung-lobes',
        category: 'Review/Think thru progress notes · Anatomy',
        type: 'choice',
        prompt: 'How many lobes do the human right and left lungs normally have?',
        choices: [
          'Right lung has 3 lobes; left lung has 2 lobes',
          'Right lung has 2 lobes; left lung has 3 lobes',
          'Both lungs have 3 lobes',
          'Both lungs have 2 lobes'
        ],
        correct: 'Right lung has 3 lobes; left lung has 2 lobes',
        rationale: 'The right lung has superior, middle, and inferior lobes; the left lung has superior and inferior lobes (cardiac notch).'
      }
    ]
  },
  {
    id: 'neuro',
    match: /stroke|cva|seizure|icp|spinal|als|neuro/i,
    note: 'Progress note: Serial neurologic checks ongoing. Monitoring mental status, motor strength, pupils, and airway protection.',
    questions: [
      {
        id: 'anat-brain-lobes',
        category: 'Review/Think thru progress notes · Anatomy',
        type: 'choice',
        prompt: 'Which cerebral lobe is primarily responsible for voluntary motor control and executive function?',
        choices: [
          'Frontal lobe',
          'Occipital lobe',
          'Cerebellum only',
          'Medulla oblongata'
        ],
        correct: 'Frontal lobe',
        rationale: 'The frontal lobe houses the primary motor cortex and executive/speech-production areas.'
      }
    ]
  },
  {
    id: 'ortho',
    match: /hip|fracture|ortho|traction/i,
    note: 'Progress note: Post-op / orthopedic alignment maintained. Monitoring neurovascular checks (CMS), pain control, DVT prophylaxis, and safe mobility.',
    questions: [
      {
        id: 'anat-hip-joint',
        category: 'Review/Think thru progress notes · Anatomy',
        type: 'choice',
        prompt: 'The hip joint is a ball-and-socket articulation between the head of the femur and which pelvic structure?',
        choices: [
          'Acetabulum',
          'Glenoid fossa',
          'Patella',
          'Acromion'
        ],
        correct: 'Acetabulum',
        rationale: 'The femoral head articulates with the acetabulum of the pelvis.'
      }
    ]
  },
  {
    id: 'gi',
    match: /chole|gallbladder|gi|ileostomy|ostomy|tube feed/i,
    note: 'Progress note: GI recovery progressing. Monitoring bowel sounds, abdominal exam, nutrition tolerance, and incision/stoma integrity.',
    questions: [
      {
        id: 'anat-ruq-biliary',
        category: 'Review/Think thru progress notes · Anatomy',
        type: 'choice',
        prompt: 'In which abdominal quadrant are the liver and gallbladder primarily located?',
        choices: [
          'Right upper quadrant (RUQ)',
          'Left lower quadrant (LLQ)',
          'Right lower quadrant (RLQ)',
          'Left upper quadrant (LUQ)'
        ],
        correct: 'Right upper quadrant (RUQ)',
        rationale: 'The liver and gallbladder sit primarily in the RUQ.'
      }
    ]
  }
];

export const GENERAL_ANATOMY_FALLBACK = {
  id: 'general',
  note: 'Progress note: Patient stable on current inpatient plan. Continue routine monitoring, scheduled medications, and interdisciplinary coordination.',
  questions: [
    {
      id: 'anat-general-nephron',
      category: 'Review/Think thru progress notes · Anatomy',
      type: 'choice',
      prompt: 'Which structure is the functional filtration unit of the kidney?',
      choices: [
        'Nephron',
        'Alveolus',
        'Sarcomere',
        'Neuron'
      ],
      correct: 'Nephron',
      rationale: 'Each kidney contains roughly one million nephrons responsible for filtration and reabsorption.'
    }
  ]
};

export function resolveProgressNoteProfile(diagnosis = '') {
  const diag = String(diagnosis || '');
  for (const prof of PROGRESS_NOTE_PROFILES) {
    if (prof.match.test(diag)) return prof;
  }
  return GENERAL_ANATOMY_FALLBACK;
}

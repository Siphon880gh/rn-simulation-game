/**
 * Start-of-shift "Review/Think thru labs" question bank (E15.M2).
 * Selects questions matching the patient's actual lab abnormalities so prompts never contradict the panel.
 */
import gameState from '../../../../game-state.js';
import { getPatientLabPanel, listAbnormalLabs, renderLabTableHtml } from '../../../../lab-panels.js';
import { registerPatientInitHook, shouldRunShiftFeatures, createIdempotentTask } from '../../../../shift-features.js';
import { getClinicalState, patchClinicalState } from '../../../../clinical-records.js';

export const LAB_REVIEW_QUESTIONS = {
  hyperkalemia: [
    {
      id: 'k-high-cocktail',
      category: 'Review/Think thru labs',
      type: 'sata',
      prompt: 'Potassium is elevated. Which medication interventions are commonly ordered as part of the acute hyperkalemia cocktail?',
      choices: [
        'IV calcium gluconate (stabilizes cardiac membrane)',
        'IV regular insulin with D50W (shifts K+ into cells)',
        'Potassium-binding / removal therapy (e.g., sodium zirconium cyclosilicate / loop diuretic / dialysis per order)',
        'Oral potassium chloride supplement',
        'Routine spironolactone bolus'
      ],
      correct: [
        'IV calcium gluconate (stabilizes cardiac membrane)',
        'IV regular insulin with D50W (shifts K+ into cells)',
        'Potassium-binding / removal therapy (e.g., sodium zirconium cyclosilicate / loop diuretic / dialysis per order)'
      ],
      rationale: 'Calcium protects the myocardium; insulin+dextrose shifts K+ intracellularly; binders/diuretics/dialysis remove K+.'
    },
    {
      id: 'k-high-rhythm',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'With elevated potassium on this patient’s panel, what ECG / rhythm changes should you immediately assess for?',
      choices: [
        'Peaked T waves, prolonged PR interval, and widened QRS',
        'Isolated U waves with flat T waves',
        'Sawtooth flutter waves only',
        'No rhythm changes occur with potassium abnormalities'
      ],
      correct: 'Peaked T waves, prolonged PR interval, and widened QRS',
      rationale: 'Hyperkalemia produces peaked T waves and progressive conduction delay (widened QRS) risking lethal arrhythmias.'
    }
  ],
  hypokalemia: [
    {
      id: 'k-low-rhythm',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'Potassium is low on this panel. What rhythm finding and nursing priority apply?',
      choices: [
        'Assess for flattened T waves / U waves / ectopy and verify ordered K+ repletion & magnesium',
        'Give IV insulin + D50W to lower potassium further',
        'Ignore until tomorrow morning',
        'Hold all telemetry monitoring'
      ],
      correct: 'Assess for flattened T waves / U waves / ectopy and verify ordered K+ repletion & magnesium',
      rationale: 'Hypokalemia predisposes to ventricular ectopy and flattened T / prominent U waves.'
    }
  ],
  troponin: [
    {
      id: 'trop-high',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'Troponin I is elevated on this patient’s labs. What is your nursing priority?',
      choices: [
        'Assess chest pain/vitals, place on continuous telemetry, ensure 12-lead ECG and notify provider',
        'Document as a routine normal finding',
        'Ambulate the patient briskly in the hallway',
        'Hold all antiplatelet orders without calling'
      ],
      correct: 'Assess chest pain/vitals, place on continuous telemetry, ensure 12-lead ECG and notify provider',
      rationale: 'Elevated troponin indicates myocardial injury; continuous rhythm monitoring, ECG, and timely notification are priorities.'
    }
  ],
  wbc: [
    {
      id: 'wbc-high',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'WBC count is elevated. What should you correlate on assessment?',
      choices: [
        'Temperature, signs of infection/sepsis, blood cultures/lactate, and timely ordered antibiotics',
        'Only check the patient’s shoe size',
        'Stop all IV access immediately',
        'Skip vitals for the rest of the shift'
      ],
      correct: 'Temperature, signs of infection/sepsis, blood cultures/lactate, and timely ordered antibiotics',
      rationale: 'Leukocytosis warrants evaluating for infection/sepsis and ensuring ordered cultures/antibiotics are timely.'
    }
  ],
  anemia: [
    {
      id: 'hgb-low',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'Hemoglobin and hematocrit are low. What is the key nursing focus?',
      choices: [
        'Assess for active bleeding, orthostasis/tachycardia, fatigue/dyspnea, and check type & screen / transfusion threshold',
        'Administer extra anticoagulants immediately',
        'Restrict all oxygen even if hypoxic',
        'No assessment is needed unless Hgb is 0'
      ],
      correct: 'Assess for active bleeding, orthostasis/tachycardia, fatigue/dyspnea, and check type & screen / transfusion threshold',
      rationale: 'Low Hgb/Hct requires monitoring for bleeding, perfusion/oxygenation, and provider parameters for transfusion.'
    }
  ],
  glucose: [
    {
      id: 'bg-high',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'Glucose is elevated on the BMP. What should you review next?',
      choices: [
        'Point-of-care glucose schedule, insulin orders, anion gap/bicarbonate if DKA, and hydration/electrolytes',
        'Give D50W IV push',
        'Stop all glucose checks for 24 hours',
        'Offer a high-sugar beverage'
      ],
      correct: 'Point-of-care glucose schedule, insulin orders, anion gap/bicarbonate if DKA, and hydration/electrolytes',
      rationale: 'Hyperglycemia requires correlating insulin orders, POC checks, and electrolytes/acid-base status.'
    }
  ],
  general: [
    {
      id: 'labs-wnl',
      category: 'Review/Think thru labs',
      type: 'choice',
      prompt: 'This patient’s baseline BMP and CBC are within normal reference ranges. Best start-of-shift nursing action?',
      choices: [
        'Note baseline values for trend comparison and monitor for any new clinical changes or ordered follow-up labs',
        'Order an immediate blood transfusion anyway',
        'Give hyperkalemia treatment prophylactically',
        'Ignore all future lab results for this patient'
      ],
      correct: 'Note baseline values for trend comparison and monitor for any new clinical changes or ordered follow-up labs',
      rationale: 'Normal baseline labs establish a reference point for detecting later trends.'
    }
  ]
};

export function buildLabReviewStepsForPatient(patientId) {
  const panel = getPatientLabPanel(patientId);
  const entries = panel?.entries || {};
  const contextHtml = `<div class="max-h-48 overflow-y-auto">${renderLabTableHtml(panel)}</div>`;
  const picked = [];

  if (entries.k?.flag === 'H') {
    picked.push(...LAB_REVIEW_QUESTIONS.hyperkalemia);
  } else if (entries.k?.flag === 'L') {
    picked.push(...LAB_REVIEW_QUESTIONS.hypokalemia);
  }
  if (entries.troponin?.flag === 'H') {
    picked.push(...LAB_REVIEW_QUESTIONS.troponin);
  }
  if (entries.wbc?.flag === 'H' && picked.length < 2) {
    picked.push(...LAB_REVIEW_QUESTIONS.wbc);
  }
  if ((entries.hgb?.flag === 'L' || entries.hct?.flag === 'L') && picked.length < 2) {
    picked.push(...LAB_REVIEW_QUESTIONS.anemia);
  }
  if (entries.glucose?.flag === 'H' && picked.length < 2) {
    picked.push(...LAB_REVIEW_QUESTIONS.glucose);
  }
  if (!picked.length) {
    picked.push(...LAB_REVIEW_QUESTIONS.general);
  }

  return picked.slice(0, 2).map((q) => ({
    ...q,
    title: 'Review/Think thru labs',
    contextHtml
  }));
}

export function initReviewLabs() {
  registerPatientInitHook('e15-review-labs', (patient) => {
    if (!shouldRunShiftFeatures('reviewLabs')) return;
    // Cap on very large censuses (e.g. > 6 patients), always prioritizing abnormal labs
    const clinical = getClinicalState();
    const count = Object.keys(clinical.reviews?.labsSpawned || {}).length;
    const totalPatients = gameState.getStateSlice('scenarioPack')?.patients?.length || 5;
    const abnormals = listAbnormalLabs(patient.id);
    if (totalPatients > 6 && count >= 5 && abnormals.length === 0) return;

    const steps = buildLabReviewStepsForPatient(patient.id);
    createIdempotentTask({
      id: `${patient.id}-review-labs`,
      type: 'assessment',
      taskClass: 'routine',
      name: 'Review/Think thru labs',
      patientId: patient.id,
      offsetMins: 0,
      expire: '+180',
      durationMins: 6,
      metadata: {
        kind: 'review-labs',
        challenge: 'clinical-sequence',
        quizSequence: steps
      }
    });
    patchClinicalState({
      reviews: {
        ...(clinical.reviews || {}),
        labsSpawned: { ...(clinical.reviews?.labsSpawned || {}), [patient.id]: true }
      }
    });
  });
}

export default {
  LAB_REVIEW_QUESTIONS,
  buildLabReviewStepsForPatient,
  initReviewLabs
};

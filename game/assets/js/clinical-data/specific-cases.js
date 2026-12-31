/**
 * E19.M5: Seven specific clinical cases from Weng's UpNote backlog.
 */
export const SPECIFIC_CLINICAL_CASES = [
  {
    id: 'case-k84-supplements',
    title: 'Critical K+ 8.4 mEq/L on K+ Supplements',
    departments: ['medsurg', 'tele', 'icu', 'ed'],
    step: {
      id: 'sc-k84',
      type: 'choice',
      prompt: 'Lab returns critical Potassium 8.4 mEq/L and the patient has scheduled KCl 40 mEq PO due now. Priority actions?',
      correct: 'Hold K+ supplement immediately, verify specimen/stat repeat + 12-lead ECG, place on telemetry, and notify provider for emergent hyperkalemia treatment (calcium gluconate, insulin+D50, etc.)',
      choices: [
        'Hold K+ supplement immediately, verify specimen/stat repeat + 12-lead ECG, place on telemetry, and notify provider for emergent hyperkalemia treatment (calcium gluconate, insulin+D50, etc.)',
        'Give the scheduled KCl 40 mEq PO so the med pass is not late',
        'Wait until morning rounds to mention the potassium',
        'Give oral potassium-sparing diuretic instead'
      ]
    }
  },
  {
    id: 'case-vanco-trough',
    title: 'Vancomycin Trough Timing',
    departments: ['medsurg', 'tele', 'icu'],
    step: {
      id: 'sc-vanco-trough',
      type: 'choice',
      prompt: 'Patient is receiving IV Vancomycin q12h. When should the Vancomycin trough lab be drawn?',
      correct: 'Approximately 30 minutes BEFORE the next scheduled dose (typically before the 4th dose at steady state)',
      choices: [
        'Approximately 30 minutes BEFORE the next scheduled dose (typically before the 4th dose at steady state)',
        'Immediately 5 minutes AFTER the infusion finishes',
        'Halfway through the infusion from the same IV line',
        'Only after the patient is discharged'
      ]
    }
  },
  {
    id: 'case-digoxin-cardizem-hr',
    title: 'Digoxin & Cardizem (Diltiazem) for High HR',
    departments: ['tele', 'icu', 'medsurg'],
    step: {
      id: 'sc-dig-cardizem',
      type: 'choice',
      prompt: 'Patient in AFib with RVR has orders for Digoxin and Cardizem (diltiazem). What must you assess before giving either rate-control med?',
      correct: 'Check apical pulse/HR & BP (hold per parameters, typically HR <60 or SBP <90–100) and check K+/renal function/digoxin toxicity signs',
      choices: [
        'Check apical pulse/HR & BP (hold per parameters, typically HR <60 or SBP <90–100) and check K+/renal function/digoxin toxicity signs',
        'Give both even if HR is 48 bpm and BP is 82/50',
        'Never check potassium levels when giving Digoxin',
        'Skip checking heart rate if the patient feels fine'
      ]
    }
  },
  {
    id: 'case-low-bg-low-bp-d50',
    title: 'Low Blood Sugar + Low BP with IV D50',
    departments: ['ed', 'icu', 'medsurg', 'tele'],
    step: {
      id: 'sc-d50-low-bp',
      type: 'choice',
      prompt: 'Diaphoretic patient has BG 42 mg/dL and BP 86/52. After administering ordered IV D50 push, what are your next priority steps?',
      correct: 'Recheck blood glucose in 15 minutes, reassess neuro/airway & BP, verify patent IV (D50 is hypertonic), and evaluate/treat cause of hypotension',
      choices: [
        'Recheck blood glucose in 15 minutes, reassess neuro/airway & BP, verify patent IV (D50 is hypertonic), and evaluate/treat cause of hypotension',
        'Wait 4 hours to recheck blood sugar',
        'Give rapid-acting insulin immediately after D50',
        'Ignore the BP 86/52 once blood sugar rises'
      ]
    }
  },
  {
    id: 'case-spinal-flat-bp',
    title: 'Spinal Injury — Lying Flat Normalizes BP',
    departments: ['icu', 'ed', 'subacute', 'medsurg'],
    step: {
      id: 'sc-spinal-flat',
      type: 'choice',
      prompt: 'A spinal cord injury patient becomes dizzy with BP 78/48 when HOB is raised, and BP normalizes to 114/70 when laid flat. What explains this and how do you respond?',
      correct: 'Orthostatic/neurogenic hypotension from impaired sympathetic tone — keep supine/flat (with spinal precautions), notify MD, and use gradual positioning/binders as ordered',
      choices: [
        'Orthostatic/neurogenic hypotension from impaired sympathetic tone — keep supine/flat (with spinal precautions), notify MD, and use gradual positioning/binders as ordered',
        'Force the patient to sit upright at 90° immediately',
        'Give IV hydralazine to lower the BP further',
        'Ignore it because BP normalized'
      ]
    }
  },
  {
    id: 'case-swollen-arms-leg-bp',
    title: 'Swollen Arms → Lower-Leg BP',
    departments: ['medsurg', 'tele', 'icu', 'subacute'],
    step: {
      id: 'sc-leg-bp',
      type: 'choice',
      prompt: 'Both of a patient’s upper arms are severely edematous/restricted (AV fistula + severe swelling/lymph node dissection). Where can you obtain a noninvasive BP?',
      correct: 'Lower leg (calf/ankle) or thigh using an appropriately sized cuff, and document the site used',
      choices: [
        'Lower leg (calf/ankle) or thigh using an appropriately sized cuff, and document the site used',
        'Place the cuff directly over the AV fistula anyway',
        'Skip measuring BP for the entire 12-hour shift',
        'Guess the BP based on heart rate'
      ]
    }
  },
  {
    id: 'case-wrong-cuff-elderly',
    title: 'Wrong Cuff Size on Small Elderly Woman',
    departments: ['medsurg', 'tele', 'subacute', 'ed'],
    step: {
      id: 'sc-cuff-size',
      type: 'choice',
      prompt: 'A small, frail elderly woman gets a BP reading of 82/48 with a large adult cuff, yet she is alert and warm with strong pulses. What likely happened?',
      correct: 'A cuff that is too large produces a falsely LOW reading — recheck with an appropriately sized small adult cuff (bladder width ~40%, length ~80% of arm circumference)',
      choices: [
        'A cuff that is too large produces a falsely LOW reading — recheck with an appropriately sized small adult cuff (bladder width ~40%, length ~80% of arm circumference)',
        'A cuff that is too large produces a falsely HIGH reading',
        'Cuff size has no effect on BP accuracy',
        'Start vasopressors immediately without rechecking with the right cuff'
      ]
    }
  }
];
export default SPECIFIC_CLINICAL_CASES;

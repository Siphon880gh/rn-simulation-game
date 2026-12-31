/**
 * Diagnosis-matched lab panel fixtures (E15.M1).
 * Every panel includes BMP (8 analytes) + CBC (4 analytes) at minimum.
 * Ranges are standard adult practice reference ranges for Weng to verify.
 */
export const LAB_REFERENCE_RANGES = {
  na: { label: 'Sodium (Na+)', panel: 'BMP', unit: 'mEq/L', low: 135, high: 145 },
  k: { label: 'Potassium (K+)', panel: 'BMP', unit: 'mEq/L', low: 3.5, high: 5.0 },
  cl: { label: 'Chloride (Cl-)', panel: 'BMP', unit: 'mEq/L', low: 98, high: 107 },
  hco3: { label: 'Bicarbonate (HCO3-)', panel: 'BMP', unit: 'mEq/L', low: 22, high: 29 },
  bun: { label: 'BUN', panel: 'BMP', unit: 'mg/dL', low: 7, high: 20 },
  cr: { label: 'Creatinine', panel: 'BMP', unit: 'mg/dL', low: 0.6, high: 1.3 },
  glucose: { label: 'Glucose', panel: 'BMP', unit: 'mg/dL', low: 70, high: 110 },
  ca: { label: 'Calcium (Ca2+)', panel: 'BMP', unit: 'mg/dL', low: 8.5, high: 10.5 },
  wbc: { label: 'WBC', panel: 'CBC', unit: '×10³/µL', low: 4.5, high: 11.0 },
  hgb: { label: 'Hemoglobin', panel: 'CBC', unit: 'g/dL', low: 12.0, high: 16.5 },
  hct: { label: 'Hematocrit', panel: 'CBC', unit: '%', low: 36, high: 49 },
  plt: { label: 'Platelets', panel: 'CBC', unit: '×10³/µL', low: 150, high: 400 },
  troponin: { label: 'Troponin I', panel: 'Cardiac', unit: 'ng/mL', low: 0, high: 0.04 },
  lactate: { label: 'Lactate', panel: 'Sepsis', unit: 'mmol/L', low: 0.5, high: 2.0 }
};

export const NORMAL_LAB_VALUES = {
  na: 139, k: 4.1, cl: 102, hco3: 24, bun: 14, cr: 0.9, glucose: 98, ca: 9.2,
  wbc: 7.4, hgb: 13.6, hct: 40.5, plt: 245
};

/** Ordered diagnosis substring matchers → abnormal fixture overrides. */
export const DIAGNOSIS_LAB_PROFILES = [
  {
    match: /nstemi|acs|chest pain|mi\b/i,
    tag: 'cardiac',
    values: { troponin: 1.85, k: 4.2, glucose: 124, wbc: 10.2 }
  },
  {
    match: /sepsis|septic shock/i,
    tag: 'sepsis',
    values: { wbc: 17.8, lactate: 3.4, cr: 1.7, bun: 28, hco3: 19, plt: 128 }
  },
  {
    match: /dka|diabetic ketoacidosis/i,
    tag: 'dka',
    values: { glucose: 365, hco3: 14, k: 5.4, na: 131, bun: 24, cr: 1.4, wbc: 12.6 }
  },
  {
    match: /pneumonia|cellulitis|infection|abscess/i,
    tag: 'infection',
    values: { wbc: 15.6, glucose: 118 }
  },
  {
    match: /copd|asthma|vent|trach|respiratory/i,
    tag: 'respiratory',
    values: { hco3: 31, wbc: 10.4 }
  },
  {
    match: /heart failure|chf/i,
    tag: 'hf',
    values: { na: 133, k: 3.4, bun: 26, cr: 1.5 }
  },
  {
    match: /renal|aki|ckd|dialysis|hyperkalemia/i,
    tag: 'renal',
    values: { k: 6.1, bun: 46, cr: 3.2, hco3: 18, hgb: 10.1, hct: 30.8 }
  },
  {
    match: /bleed|anemia|hip|fracture|post-op|chole/i,
    tag: 'postop',
    values: { hgb: 9.8, hct: 29.5, wbc: 11.4 }
  },
  {
    match: /diabetes|tube feed/i,
    tag: 'diabetes',
    values: { glucose: 192, k: 4.0 }
  }
];

export function flagLabValue(key, val) {
  const ref = LAB_REFERENCE_RANGES[key];
  if (!ref || val == null || !Number.isFinite(Number(val))) return null;
  const n = Number(val);
  if (n < ref.low) return 'L';
  if (n > ref.high) return 'H';
  return null;
}

export function buildLabPanelForDiagnosis(diagnosis = '', overrides = null, collectedAt = 1900) {
  const raw = { ...NORMAL_LAB_VALUES };
  let matchedTag = 'general';
  for (const prof of DIAGNOSIS_LAB_PROFILES) {
    if (prof.match.test(String(diagnosis || ''))) {
      Object.assign(raw, prof.values);
      matchedTag = prof.tag;
      break;
    }
  }
  if (overrides && typeof overrides === 'object') {
    Object.assign(raw, overrides);
  }
  const entries = {};
  for (const [key, val] of Object.entries(raw)) {
    const ref = LAB_REFERENCE_RANGES[key];
    if (!ref) continue;
    entries[key] = {
      key,
      label: ref.label,
      panel: ref.panel,
      value: val,
      unit: ref.unit,
      range: `${ref.low}–${ref.high}`,
      flag: flagLabValue(key, val),
      collectedAt
    };
  }
  return { tag: matchedTag, collectedAt, entries };
}

export default {
  LAB_REFERENCE_RANGES,
  NORMAL_LAB_VALUES,
  DIAGNOSIS_LAB_PROFILES,
  flagLabValue,
  buildLabPanelForDiagnosis
};

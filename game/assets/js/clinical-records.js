/**
 * Shared clinical records (E14.M1) — normalized vitals history, medication ledger,
 * drug alias catalog, and terminal/informational task helpers.
 * All state lives inside gameState.state.clinical so tour snapshot/restore captures it.
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import { minutesFromShiftAnchor } from './availability-windows.js';

export const DRUG_ALIASES = [
  { drugId: 'piperacillin-tazobactam', generic: 'piperacillin-tazobactam', brands: ['Zosyn'], aliases: ['pip-tazo', 'pip/tazo', 'piperacillin'] },
  { drugId: 'methylprednisolone', generic: 'methylprednisolone', brands: ['Solu-Medrol', 'Medrol'], aliases: ['solumedrol', 'solu medrol'] },
  { drugId: 'morphine', generic: 'morphine', brands: ['MS Contin', 'Roxanol', 'Duramorph'], aliases: ['morphine sulfate'] },
  { drugId: 'acetaminophen', generic: 'acetaminophen', brands: ['Tylenol', 'Ofirmev', 'Panadol'], aliases: ['paracetamol', 'apap', 'norco', 'percocet', 'vicodin'] },
  { drugId: 'potassium-chloride', generic: 'potassium chloride', brands: ['Klor-Con', 'K-Dur', 'Micro-K'], aliases: ['kcl', 'potassium', 'k+'] },
  { drugId: 'vancomycin', generic: 'vancomycin', brands: ['Vancocin'], aliases: ['vanco'] },
  { drugId: 'digoxin', generic: 'digoxin', brands: ['Lanoxin'], aliases: ['dig'] },
  { drugId: 'diltiazem', generic: 'diltiazem', brands: ['Cardizem'], aliases: ['cardizem cd'] },
  { drugId: 'dextrose-50', generic: 'dextrose 50%', brands: ['D50W', 'D50'], aliases: ['d50', 'd50w', 'dextrose'] },
  { drugId: 'lisinopril', generic: 'lisinopril', brands: ['Zestril', 'Prinivil'], aliases: [] },
  { drugId: 'metoprolol', generic: 'metoprolol', brands: ['Lopressor', 'Toprol-XL'], aliases: ['metoprolol tartrate', 'metoprolol succinate'] },
  { drugId: 'furosemide', generic: 'furosemide', brands: ['Lasix'], aliases: [] },
  { drugId: 'aspirin', generic: 'aspirin', brands: ['Bayer', 'Ecotrin', 'Bufferin'], aliases: ['asa', 'acetylsalicylic acid'] },
  { drugId: 'nitroglycerin', generic: 'nitroglycerin', brands: ['Nitrostat'], aliases: ['ntg', 'nitro'] },
  { drugId: 'heparin', generic: 'heparin', brands: [], aliases: ['heparin sodium'] },
  { drugId: 'insulin', generic: 'insulin', brands: ['Humulin', 'Novolin', 'Lantus', 'Humalog', 'NovoLog'], aliases: ['regular insulin', 'insulin glargine', 'insulin lispro', 'insulin aspart'] },
  { drugId: 'ceftriaxone', generic: 'ceftriaxone', brands: ['Rocephin'], aliases: [] },
  { drugId: 'cefazolin', generic: 'cefazolin', brands: ['Ancef', 'Kefzol'], aliases: [] },
  { drugId: 'ondansetron', generic: 'ondansetron', brands: ['Zofran'], aliases: [] },
  { drugId: 'oxycodone', generic: 'oxycodone', brands: ['OxyContin', 'Roxicodone', 'Oxaydo'], aliases: [] },
  { drugId: 'hydromorphone', generic: 'hydromorphone', brands: ['Dilaudid'], aliases: [] },
  { drugId: 'albuterol', generic: 'albuterol', brands: ['ProAir', 'Ventolin', 'Proventil'], aliases: ['salbutamol'] },
  { drugId: 'prednisone', generic: 'prednisone', brands: ['Deltasone', 'Rayos'], aliases: [] },
  { drugId: 'gabapentin', generic: 'gabapentin', brands: ['Neurontin', 'Gralise', 'Horizant'], aliases: [] },
  { drugId: 'atorvastatin', generic: 'atorvastatin', brands: ['Lipitor'], aliases: [] },
  { drugId: 'metformin', generic: 'metformin', brands: ['Glucophage', 'Glumetza', 'Fortamet'], aliases: [] },
  { drugId: 'levetiracetam', generic: 'levetiracetam', brands: ['Keppra'], aliases: [] },
  { drugId: 'doxazosin', generic: 'doxazosin', brands: ['Cardura'], aliases: [] },
  { drugId: 'trazodone', generic: 'trazodone', brands: ['Desyrel', 'Oleptro'], aliases: [] },
  { drugId: 'mirtazapine', generic: 'mirtazapine', brands: ['Remeron'], aliases: [] },
  { drugId: 'melatonin', generic: 'melatonin', brands: ['Circadin'], aliases: [] },
  { drugId: 'ibuprofen', generic: 'ibuprofen', brands: ['Advil', 'Motrin'], aliases: [] },
  { drugId: 'warfarin', generic: 'warfarin', brands: ['Coumadin', 'Jantoven'], aliases: [] }
];

export function createEmptyClinicalState() {
  return {
    vitalsByPatient: {},
    medLedger: [],
    labsByPatient: {},
    waitEvents: {},
    firstTimeDone: {},
    duties: { initialized: false, items: [], revealed: false },
    bpRecalls: { asked: [], hiddenCharts: false, initialReportShown: false },
    medErrors: [],
    erCases: {},
    dispositions: {},
    casesApplied: {},
    reviews: {},
    chargeNurse: { lastNagRelMins: null, nagCount: 0 },
    chaos: { firedIds: [], shortStaffedUntilRel: null, reducedAideIds: [] },
    painRequests: {},
    teleSbar: {},
    subacuteReport: { completed: false, items: {} },
    npoQuizzes: {}
  };
}

export function getClinicalState() {
  const cur = gameState.getStateSlice('clinical');
  if (cur && typeof cur === 'object') return cur;
  return createEmptyClinicalState();
}

export function patchClinicalState(patch) {
  if (!patch || typeof patch !== 'object') return getClinicalState();
  gameState.dispatch('SET_CLINICAL_STATE', { patch });
  return getClinicalState();
}

export function parseBpString(bpStr) {
  if (!bpStr) return { bp: null, systolic: null, diastolic: null };
  const m = String(bpStr).match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!m) return { bp: String(bpStr).trim(), systolic: null, diastolic: null };
  const systolic = Number(m[1]);
  const diastolic = Number(m[2]);
  return { bp: `${systolic}/${diastolic}`, systolic, diastolic };
}

export function parseTempF(tempStr) {
  if (tempStr == null || tempStr === '') return null;
  if (typeof tempStr === 'number' && Number.isFinite(tempStr)) return tempStr;
  const s = String(tempStr);
  const m = s.match(/(\d{2,3}(?:\.\d+)?)/);
  if (!m) return null;
  const val = Number(m[1]);
  if (/°?\s*C\b/i.test(s) && val < 45) {
    return Math.round((val * 9 / 5 + 32) * 10) / 10;
  }
  return val;
}

export function parseNumberField(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const m = String(raw).match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}

/**
 * Extract static vitals from patient HTML when config.vitals is absent/incomplete.
 */
export function extractVitalsFromHtml(html) {
  if (!html || typeof html !== 'string') return {};
  const text = html
    .replace(/<sub[^>]*>2<\/sub>/gi, '2')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&deg;/gi, '°');
  const grab = (re) => {
    const m = text.match(re);
    return m ? m[1].trim() : null;
  };
  return {
    hr: parseNumberField(grab(/HR:\s*([^\n]+)/i)),
    bp: grab(/BP:\s*([^\n]+)/i),
    temp: grab(/Temp:\s*([^\n]+)/i),
    o2: grab(/O2(?:\s*sat)?:\s*([^\n]+)/i),
    pain: grab(/Pain:\s*([^\n]+)/i),
    rr: parseNumberField(grab(/RR:\s*([^\n]+)/i))
  };
}

/**
 * Normalize vitals from patient config + HTML fallback into a canonical record.
 */
export function normalizeVitals(configVitals = null, html = '') {
  const fromCfg = configVitals && typeof configVitals === 'object' ? configVitals : {};
  const fromHtml = extractVitalsFromHtml(html);
  const bpRaw = fromCfg.bp ?? fromHtml.bp ?? null;
  const bpParsed = parseBpString(bpRaw);
  const tempRaw = fromCfg.temp ?? fromHtml.temp ?? null;
  const hrRaw = fromCfg.hr ?? fromHtml.hr ?? null;
  const rrRaw = fromCfg.rr ?? fromHtml.rr ?? null;
  const o2Raw = fromCfg.o2 ?? fromHtml.o2 ?? null;
  const painRaw = fromCfg.pain ?? fromHtml.pain ?? null;

  return {
    hr: parseNumberField(hrRaw),
    bp: bpParsed.bp,
    systolic: bpParsed.systolic,
    diastolic: bpParsed.diastolic,
    temp: tempRaw != null ? String(tempRaw).trim() : null,
    tempF: parseTempF(tempRaw),
    o2: o2Raw != null ? String(o2Raw).trim() : null,
    o2Pct: parseNumberField(o2Raw),
    pain: painRaw != null ? String(painRaw).trim() : null,
    rr: parseNumberField(rrRaw)
  };
}

export function recordPatientVitals(patientId, vitals, timeHhmm = null, source = 'chart') {
  if (!patientId || !vitals) return null;
  const now = timeHhmm ?? gameState.getStateSlice('currentTime') ?? GameConfig.timer.defaultShiftStart;
  const shiftMins = minutesFromShiftAnchor(now) ?? 0;
  const normalized = vitals.systolic !== undefined || vitals.tempF !== undefined
    ? { ...vitals }
    : normalizeVitals(vitals);
  const entry = {
    ...normalized,
    timeHhmm: now,
    shiftMins,
    source
  };
  const clinical = getClinicalState();
  const prev = Array.isArray(clinical.vitalsByPatient?.[patientId])
    ? clinical.vitalsByPatient[patientId]
    : [];
  const nextMap = {
    ...(clinical.vitalsByPatient || {}),
    [patientId]: [...prev, entry]
  };
  patchClinicalState({ vitalsByPatient: nextMap });
  return entry;
}

export function getVitalsHistory(patientId) {
  const clinical = getClinicalState();
  return Array.isArray(clinical.vitalsByPatient?.[patientId])
    ? clinical.vitalsByPatient[patientId]
    : [];
}

export function getLatestVitals(patientId) {
  const list = getVitalsHistory(patientId);
  if (list.length) return list[list.length - 1];
  const pat = gameState.getStateSlice('patients')?.get(patientId);
  if (pat?.vitals) return normalizeVitals(pat.vitals);
  return null;
}

export function resolveDrugId(nameOrTask) {
  const explicit = typeof nameOrTask === 'object' ? nameOrTask?.metadata?.drugId : null;
  if (explicit) return String(explicit).toLowerCase();
  const raw = typeof nameOrTask === 'object' ? (nameOrTask?.name || '') : String(nameOrTask || '');
  const norm = raw.toLowerCase();
  if (!norm) return null;
  for (const entry of DRUG_ALIASES) {
    const tokens = [entry.drugId, entry.generic, ...(entry.brands || []), ...(entry.aliases || [])];
    for (const tok of tokens) {
      if (!tok) continue;
      const escaped = tok.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      if (re.test(norm)) return entry.drugId;
    }
  }
  return null;
}

export function getDrugAliasEntry(drugId) {
  if (!drugId) return null;
  return DRUG_ALIASES.find((d) => d.drugId === String(drugId).toLowerCase()) || null;
}

/**
 * Record a medication administration or pre-shift fixture entry in the ledger.
 */
export function recordMedAdmin(entry) {
  if (!entry || !entry.patientId) return null;
  const now = entry.timeHhmm ?? gameState.getStateSlice('currentTime') ?? GameConfig.timer.defaultShiftStart;
  const shiftMins = Number.isFinite(Number(entry.shiftMins))
    ? Number(entry.shiftMins)
    : (minutesFromShiftAnchor(now) ?? 0);
  const drugId = entry.drugId || resolveDrugId(entry.name || '');
  const record = {
    id: entry.id || `medlog-${entry.patientId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    patientId: entry.patientId,
    drugId,
    name: entry.name || drugId || 'Medication',
    dose: entry.dose != null ? Number(entry.dose) : null,
    unit: entry.unit || '',
    route: entry.route || '',
    timeHhmm: now,
    shiftMins,
    status: entry.status || 'given',
    source: entry.source || 'shift',
    ingredients: Array.isArray(entry.ingredients) ? [...entry.ingredients] : (drugId ? [drugId] : []),
    meta: entry.meta || {}
  };
  const clinical = getClinicalState();
  const prev = Array.isArray(clinical.medLedger) ? clinical.medLedger : [];
  if (prev.some((r) => r.id === record.id)) return record;
  patchClinicalState({ medLedger: [...prev, record] });
  return record;
}

/**
 * Query medication ledger for a patient, optionally filtered by ingredient/drugId
 * and a rolling shift-minute window (e.g. withinMins: 1440 for rolling 24h).
 */
export function getMedLedgerForPatient(patientId, opts = {}) {
  const clinical = getClinicalState();
  const all = Array.isArray(clinical.medLedger) ? clinical.medLedger : [];
  const nowRel = opts.nowShiftMins != null
    ? Number(opts.nowShiftMins)
    : (minutesFromShiftAnchor(opts.nowHhmm ?? gameState.getStateSlice('currentTime')) ?? 0);
  const within = opts.withinMins != null ? Number(opts.withinMins) : null;
  const wantDrug = opts.drugId ? String(opts.drugId).toLowerCase() : null;
  const wantStatus = opts.status || 'given';

  return all.filter((r) => {
    if (r.patientId !== patientId) return false;
    if (wantStatus && r.status !== wantStatus) return false;
    if (wantDrug) {
      const matches = r.drugId === wantDrug || (Array.isArray(r.ingredients) && r.ingredients.includes(wantDrug));
      if (!matches) return false;
    }
    if (within != null && Number.isFinite(within)) {
      const age = nowRel - Number(r.shiftMins);
      if (age < 0 || age > within) return false;
    }
    return true;
  });
}

export function isInformationalTask(task) {
  return Boolean(task?.metadata?.informational);
}

export function isTerminalTaskStatus(status) {
  const st = GameConfig.tasks.statuses;
  return status === st.COMPLETED || status === st.HELD || status === st.CLOSED;
}

export function recordMedError(err) {
  if (!err) return;
  const clinical = getClinicalState();
  const prev = Array.isArray(clinical.medErrors) ? clinical.medErrors : [];
  const entry = {
    id: `mederr-${Date.now()}-${prev.length}`,
    patientId: err.patientId || null,
    taskId: err.taskId || null,
    drug: err.drug || err.taskName || 'Medication',
    reason: err.reason || 'Medication administration error',
    at: err.at ?? gameState.getStateSlice('currentTime'),
    severity: err.severity || 'patient-safety'
  };
  patchClinicalState({ medErrors: [...prev, entry] });
  return entry;
}

export default {
  DRUG_ALIASES,
  createEmptyClinicalState,
  getClinicalState,
  patchClinicalState,
  parseBpString,
  parseTempF,
  extractVitalsFromHtml,
  normalizeVitals,
  recordPatientVitals,
  getVitalsHistory,
  getLatestVitals,
  resolveDrugId,
  getDrugAliasEntry,
  recordMedAdmin,
  getMedLedgerForPatient,
  isInformationalTask,
  isTerminalTaskStatus,
  recordMedError
};

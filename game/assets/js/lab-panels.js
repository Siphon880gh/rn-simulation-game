/**
 * Per-patient BMP/CBC lab panels (E15.M1).
 * Stored in gameState.state.clinical.labsByPatient and mounted on patient charts.
 */
import gameState from './game-state.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import { buildLabPanelForDiagnosis, flagLabValue, LAB_REFERENCE_RANGES } from './clinical-data/lab-profiles.js';
import { registerPatientInitHook, shouldRunShiftFeatures } from './shift-features.js';
import { getShiftAnchor } from './availability-windows.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function ensurePatientLabPanel(patient, opts = {}) {
  if (!patient?.id) return null;
  const clinical = getClinicalState();
  const existing = clinical.labsByPatient?.[patient.id];
  if (existing && !opts.force) return existing;

  const pack = gameState.getStateSlice('scenarioPack');
  const overrides = opts.overrides || pack?.patientOverrides?.[patient.id]?.labs || null;
  const collectedAt = opts.collectedAt ?? getShiftAnchor();
  const panel = buildLabPanelForDiagnosis(patient.diagnosis || '', overrides, collectedAt);

  patchClinicalState({
    labsByPatient: {
      ...(clinical.labsByPatient || {}),
      [patient.id]: panel
    }
  });
  return panel;
}

export function getPatientLabPanel(patientId) {
  if (!patientId) return null;
  const clinical = getClinicalState();
  return clinical.labsByPatient?.[patientId] || null;
}

export function updatePatientLabValues(patientId, updates = {}, collectedAt = null) {
  if (!patientId || !updates) return null;
  const pat = gameState.getStateSlice('patients')?.get(patientId);
  const current = getPatientLabPanel(patientId) || buildLabPanelForDiagnosis(pat?.diagnosis || '', null, collectedAt ?? getShiftAnchor());
  const nextEntries = { ...(current.entries || {}) };
  const at = collectedAt ?? gameState.getStateSlice('currentTime') ?? current.collectedAt;

  for (const [key, val] of Object.entries(updates)) {
    const ref = LAB_REFERENCE_RANGES[key];
    if (!ref) continue;
    nextEntries[key] = {
      key,
      label: ref.label,
      panel: ref.panel,
      value: val,
      unit: ref.unit,
      range: `${ref.low}–${ref.high}`,
      flag: flagLabValue(key, val),
      collectedAt: at
    };
  }

  const nextPanel = { ...current, entries: nextEntries, updatedAt: at };
  const clinical = getClinicalState();
  patchClinicalState({
    labsByPatient: {
      ...(clinical.labsByPatient || {}),
      [patientId]: nextPanel
    }
  });
  if (typeof document !== 'undefined') {
    renderPatientLabsPanel(patientId);
  }
  return nextPanel;
}

export function listAbnormalLabs(patientId) {
  const panel = getPatientLabPanel(patientId);
  if (!panel?.entries) return [];
  return Object.values(panel.entries).filter((e) => e.flag === 'H' || e.flag === 'L');
}

export function renderLabTableHtml(panel) {
  if (!panel?.entries) return '<p class="text-xs text-gray-500">No labs available.</p>';
  const groups = ['BMP', 'CBC', 'Cardiac', 'Sepsis'];
  return groups.map((gName) => {
    const rows = Object.values(panel.entries).filter((e) => e.panel === gName);
    if (!rows.length) return '';
    return `
      <div class="mb-2">
        <div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">${gName}</div>
        <div class="grid grid-cols-2 gap-1 text-xs">
          ${rows.map((r) => {
            const cls = r.flag ? 'bg-rose-50 border-rose-200 text-rose-900 font-semibold' : 'bg-slate-50 border-slate-200 text-slate-800';
            const badge = r.flag ? ` <span class="px-1 rounded bg-rose-600 text-white text-[10px]">${r.flag}</span>` : '';
            return `<div class="px-2 py-1 rounded border ${cls} flex justify-between gap-1">
              <span>${escapeHtml(r.label)}</span>
              <span>${escapeHtml(r.value)} ${escapeHtml(r.unit)}${badge}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

export function renderPatientLabsPanel(patientId) {
  if (typeof document === 'undefined' || !patientId) return;
  const host = document.querySelector(`.patient-panel-host[data-patient-id="${patientId}"] .patient`);
  if (!host) return;
  const panel = getPatientLabPanel(patientId);
  if (!panel) return;

  let section = host.querySelector('[data-panel="labs-panel"]');
  if (!section) {
    section = document.createElement('div');
    section.className = 'space-y-2 mb-4';
    section.setAttribute('data-panel', 'labs-panel');
    const pastHx = host.querySelector('[data-panel="past-hx"]');
    if (pastHx) host.insertBefore(section, pastHx);
    else host.appendChild(section);
  }
  const abnormals = listAbnormalLabs(patientId);
  const badge = abnormals.length
    ? `<span class="ml-auto text-xs px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-medium">${abnormals.length} abnormal</span>`
    : `<span class="ml-auto text-xs text-emerald-700">WNL</span>`;

  section.innerHTML = `
    <h4 class="font-semibold flex items-center gap-2 cursor-pointer hover:bg-gray-100 py-1 px-1 rounded" data-labs-toggle>
      <i class="fas fa-vials text-indigo-600 text-lg mr-1"></i>
      <span>Labs (BMP / CBC)</span>
      ${badge}
    </h4>
    <div class="labs-panel-body hidden pt-1">${renderLabTableHtml(panel)}</div>
  `;
  const h4 = section.querySelector('[data-labs-toggle]');
  const body = section.querySelector('.labs-panel-body');
  h4?.addEventListener('click', () => body?.classList.toggle('hidden'));
}

export function initLabPanels() {
  registerPatientInitHook('e15-lab-panels', (patient) => {
    if (!shouldRunShiftFeatures('labPanels')) return;
    ensurePatientLabPanel(patient);
    if (typeof document !== 'undefined') {
      renderPatientLabsPanel(patient.id);
    }
  });
}

export default {
  ensurePatientLabPanel,
  getPatientLabPanel,
  updatePatientLabValues,
  listAbnormalLabs,
  renderLabTableHtml,
  renderPatientLabsPanel,
  initLabPanels
};

/**
 * Composable multi-step quiz engine (E14.M1).
 * Supports step types: choice | sata | match | numeric | sequence | hotspot.
 * Runs ordered steps before (or instead of) a task's base challenge.
 */
import { GameConfig } from '../../../game-config.js';
import gameState from '../../../game-state.js';
import { resolveDrugId } from '../../../clinical-records.js';
import { clinicalSequenceConfig } from './config.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Collect all composable quiz steps for a task:
 * 1) Explicit task.metadata.quizSequence
 * 2) Matching rules from clinicalSequenceConfig.rules
 */
export function buildQuizSequenceForTask(task, ctx = {}) {
  if (!task) return [];
  const steps = [];
  const seenIds = new Set();
  const pushStep = (st) => {
    if (!st) return;
    const id = st.id || `step-${steps.length}`;
    if (seenIds.has(id)) return;
    seenIds.add(id);
    steps.push({ ...st, id });
  };

  if (Array.isArray(task.metadata?.quizSequence)) {
    task.metadata.quizSequence.forEach(pushStep);
  }

  const fullCtx = {
    pack: ctx.pack ?? gameState.getStateSlice('scenarioPack'),
    patients: ctx.patients ?? gameState.getStateSlice('patients'),
    tasks: ctx.tasks ?? gameState.getStateSlice('tasks'),
    drugId: resolveDrugId(task),
    ...ctx
  };

  const rules = clinicalSequenceConfig.rules || [];
  for (const rule of rules) {
    if (!rule || rule.enabled === false) continue;
    if (rule.enabledFlag && GameConfig.shiftFeatures?.[rule.enabledFlag] === false) continue;
    try {
      if (typeof rule.match === 'function' && rule.match(task, fullCtx)) {
        const built = typeof rule.buildSteps === 'function' ? rule.buildSteps(task, fullCtx) : [];
        if (Array.isArray(built)) built.forEach(pushStep);
      }
    } catch (err) {
      console.warn('Clinical quiz rule error:', rule.id, err);
    }
  }

  return steps;
}

/** Pure grader for any step type. */
export function gradeSequenceStep(step, answer) {
  if (!step) return { passed: true, expected: '' };
  const type = String(step.type || 'choice').toLowerCase();

  if (type === 'choice') {
    const ok = String(answer ?? '').trim().toLowerCase() === String(step.correct ?? '').trim().toLowerCase();
    return { passed: ok, expected: String(step.correct ?? ''), rationale: step.rationale || '' };
  }

  if (type === 'sata') {
    const want = new Set((step.correct || []).map((x) => String(x).trim().toLowerCase()));
    const got = new Set((Array.isArray(answer) ? answer : []).map((x) => String(x).trim().toLowerCase()));
    const ok = want.size === got.size && [...want].every((x) => got.has(x));
    return { passed: ok, expected: (step.correct || []).join(', '), rationale: step.rationale || '' };
  }

  if (type === 'numeric') {
    const num = Number(String(answer ?? '').replace(/[^0-9.\-]/g, ''));
    const exp = Number(step.correct);
    const tol = Number(step.tolerance ?? 0.05);
    const ok = Number.isFinite(num) && Number.isFinite(exp) && Math.abs(num - exp) <= tol;
    const unit = step.unit ? ` ${step.unit}` : '';
    return { passed: ok, expected: `${exp}${unit}`, rationale: step.rationale || '' };
  }

  if (type === 'sequence') {
    const want = (step.correct || []).map((x) => String(x).trim().toLowerCase());
    const got = (Array.isArray(answer) ? answer : []).map((x) => String(x).trim().toLowerCase());
    const ok = want.length === got.length && want.every((w, i) => w === got[i]);
    return { passed: ok, expected: (step.correct || []).join(' → '), rationale: step.rationale || '' };
  }

  if (type === 'match') {
    const pairs = step.pairs || [];
    const ansMap = answer && typeof answer === 'object' ? answer : {};
    const ok = pairs.length > 0 && pairs.every((p) => (
      String(ansMap[p.left] ?? '').trim().toLowerCase() === String(p.right).trim().toLowerCase()
    ));
    return {
      passed: ok,
      expected: pairs.map((p) => `${p.left} → ${p.right}`).join('; '),
      rationale: step.rationale || ''
    };
  }

  if (type === 'hotspot') {
    const required = (step.hotspots || []).filter((h) => h.correct).map((h) => String(h.id));
    const got = new Set((Array.isArray(answer) ? answer : []).map(String));
    const allReq = required.length > 0 && required.every((id) => got.has(id));
    const noWrong = [...got].every((id) => required.includes(id));
    return {
      passed: allReq && noWrong,
      expected: step.expectedLabel || `Select all ${required.length} target spot(s)`,
      rationale: step.rationale || ''
    };
  }

  return { passed: false, expected: '' };
}

export function renderSequenceStepHtml(step, index, total, taskName) {
  const type = String(step.type || 'choice').toLowerCase();
  const header = `
    <div class="flex items-center justify-between text-xs text-gray-500">
      <span>Step ${index + 1} of ${total}${step.category ? ` · ${escapeHtml(step.category)}` : ''}</span>
      ${taskName ? `<span>${escapeHtml(taskName)}</span>` : ''}
    </div>
    ${step.contextHtml ? `<div class="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 space-y-1">${step.contextHtml}</div>` : ''}
    <p class="text-sm font-semibold text-gray-900">${escapeHtml(step.prompt || '')}</p>
  `;

  let body = '';
  if (type === 'choice') {
    const choices = step.preserveOrder ? (step.choices || []) : shuffle(step.choices || []);
    body = `<div class="flex flex-col gap-2" data-seq-choices>${choices.map((c, i) => `
      <button type="button" class="seq-choice px-3 py-2 rounded border border-gray-200 text-left text-sm hover:bg-blue-50"
        data-seq-value="${escapeHtml(c)}" data-choice-index="${i}">${escapeHtml(c)}</button>
    `).join('')}</div>`;
  } else if (type === 'sata') {
    const choices = step.preserveOrder ? (step.choices || []) : shuffle(step.choices || []);
    body = `<div class="space-y-2" data-seq-sata>
      <p class="text-xs text-gray-500">Select all that apply, then press Submit.</p>
      ${choices.map((c, i) => `
        <label class="flex items-start gap-2 p-2 rounded border border-gray-200 text-sm cursor-pointer hover:bg-gray-50">
          <input type="checkbox" class="mt-0.5 seq-sata-box" value="${escapeHtml(c)}" data-sata-idx="${i}" />
          <span>${escapeHtml(c)}</span>
        </label>
      `).join('')}
    </div>`;
  } else if (type === 'numeric') {
    body = `<div class="space-y-2" data-seq-numeric>
      <div class="flex items-center gap-2">
        <input id="seq-numeric-input" type="text" inputmode="decimal" autocomplete="off"
          class="w-40 border border-gray-300 rounded px-3 py-2 text-sm"
          placeholder="${escapeHtml(step.placeholder || 'Enter number')}" />
        ${step.unit ? `<span class="text-sm font-medium text-gray-700">${escapeHtml(step.unit)}</span>` : ''}
      </div>
    </div>`;
  } else if (type === 'sequence') {
    const pool = shuffle([...(step.options || step.correct || [])]);
    body = `<div class="space-y-3" data-seq-order>
      <p class="text-xs text-gray-500">Click ${(step.correct || []).length} steps in the exact order.</p>
      <div id="seq-chosen-list" class="min-h-[2.5rem] rounded border border-dashed border-blue-300 bg-blue-50/40 p-2 text-xs text-blue-900 space-y-1">
        <span class="text-gray-400">Selected order appears here...</span>
      </div>
      <div class="flex flex-col gap-1.5" data-seq-order-pool>${pool.map((opt) => `
        <button type="button" class="seq-order-btn px-3 py-2 rounded border border-gray-200 text-left text-sm hover:bg-blue-50"
          data-seq-order-value="${escapeHtml(opt)}">${escapeHtml(opt)}</button>
      `).join('')}</div>
      <button type="button" id="seq-order-clear" class="text-xs text-gray-600 underline">Clear selection</button>
    </div>`;
  } else if (type === 'match') {
    const pairs = step.pairs || [];
    const rights = shuffle(pairs.map((p) => p.right));
    body = `<div class="space-y-2" data-seq-match>
      ${pairs.map((p, idx) => `
        <div class="flex items-center justify-between gap-2 text-sm">
          <span class="font-medium text-gray-800 flex-1">${escapeHtml(p.left)}</span>
          <select class="seq-match-select border border-gray-300 rounded px-2 py-1.5 text-sm flex-1" data-match-left="${escapeHtml(p.left)}" data-match-idx="${idx}">
            <option value="">— Select —</option>
            ${rights.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}
          </select>
        </div>
      `).join('')}
    </div>`;
  } else if (type === 'hotspot') {
    const hotspots = step.hotspots || [];
    body = `<div class="space-y-2" data-seq-hotspot>
      <div class="relative mx-auto max-w-md rounded border border-slate-200 bg-white p-2">
        ${step.svgHtml || ''}
        <div class="absolute inset-0">
          ${hotspots.map((h) => `
            <button type="button"
              class="seq-hotspot-btn absolute rounded-full border-2 border-dashed border-sky-500/80 bg-sky-100/40 hover:bg-sky-200/60 focus:outline-none focus:ring-2 focus:ring-sky-600 transition"
              style="left:${h.x}%;top:${h.y}%;width:${h.w || 16}%;height:${h.h || 14}%;transform:translate(-50%,-50%);"
              data-hotspot-id="${escapeHtml(h.id)}"
              data-hotspot-correct="${h.correct ? '1' : '0'}"
              aria-pressed="false"
              aria-label="${escapeHtml(h.ariaLabel || 'Bag region')}">
            </button>
          `).join('')}
        </div>
      </div>
      <p id="seq-hotspot-status" class="text-xs text-slate-600"></p>
    </div>`;
  }

  return `
    <div class="challenge-gate clinical-sequence-step space-y-3 text-left" data-challenge="clinical-sequence" data-step-type="${escapeHtml(type)}" data-step-id="${escapeHtml(step.id || '')}">
      ${header}
      ${body}
      <p id="challenge-feedback" class="text-sm font-medium rounded px-3 py-2 hidden" role="status" aria-live="polite"></p>
    </div>
  `;
}

export function wireSequenceStepHandlers(step, { onSubmit, onWrongHotspot }) {
  const type = String(step.type || 'choice').toLowerCase();
  const cleanups = [];
  let selectedChoice = null;
  const chosenOrder = [];
  const brokenHotspots = new Set();

  if (type === 'choice') {
    document.querySelectorAll('.seq-choice').forEach((btn) => {
      const fn = () => {
        selectedChoice = btn.getAttribute('data-seq-value');
        document.querySelectorAll('.seq-choice').forEach((b) => b.classList.remove('bg-blue-100', 'border-blue-500'));
        btn.classList.add('bg-blue-100', 'border-blue-500');
        onSubmit?.(selectedChoice);
      };
      btn.addEventListener('click', fn);
      cleanups.push(() => btn.removeEventListener('click', fn));
    });
  }

  if (type === 'sequence') {
    const paint = () => {
      const host = document.getElementById('seq-chosen-list');
      if (!host) return;
      if (!chosenOrder.length) {
        host.innerHTML = '<span class="text-gray-400">Selected order appears here...</span>';
        return;
      }
      host.innerHTML = chosenOrder.map((v, i) => `<div>${i + 1}. ${escapeHtml(v)}</div>`).join('');
    };
    document.querySelectorAll('.seq-order-btn').forEach((btn) => {
      const fn = () => {
        const val = btn.getAttribute('data-seq-order-value');
        if (!val || chosenOrder.includes(val)) return;
        chosenOrder.push(val);
        btn.classList.add('opacity-50');
        paint();
      };
      btn.addEventListener('click', fn);
      cleanups.push(() => btn.removeEventListener('click', fn));
    });
    const clr = document.getElementById('seq-order-clear');
    if (clr) {
      const fn = () => {
        chosenOrder.length = 0;
        document.querySelectorAll('.seq-order-btn').forEach((b) => b.classList.remove('opacity-50'));
        paint();
      };
      clr.addEventListener('click', fn);
      cleanups.push(() => clr.removeEventListener('click', fn));
    }
  }

  if (type === 'hotspot') {
    const reqIds = (step.hotspots || []).filter((h) => h.correct).map((h) => String(h.id));
    document.querySelectorAll('.seq-hotspot-btn').forEach((btn) => {
      const fn = () => {
        const id = btn.getAttribute('data-hotspot-id');
        const isCorrect = btn.getAttribute('data-hotspot-correct') === '1';
        if (!isCorrect) {
          btn.classList.add('border-red-500', 'bg-red-200/70');
          onWrongHotspot?.(id);
          return;
        }
        brokenHotspots.add(id);
        btn.setAttribute('aria-pressed', 'true');
        btn.classList.remove('border-sky-500/80', 'bg-sky-100/40');
        btn.classList.add('border-emerald-600', 'bg-emerald-300/70');
        const statusEl = document.getElementById('seq-hotspot-status');
        if (statusEl) {
          statusEl.textContent = brokenHotspots.size >= reqIds.length
            ? 'Inner seal broken — chambers joined! Press Submit to continue.'
            : `${brokenHotspots.size} of ${reqIds.length} seal spots broken.`;
        }
        const sealEl = document.querySelector('[data-duplex-seal]');
        if (sealEl && brokenHotspots.size >= reqIds.length) {
          sealEl.setAttribute('stroke-dasharray', '4 6');
          sealEl.setAttribute('opacity', '0.25');
        }
      };
      btn.addEventListener('click', fn);
      cleanups.push(() => btn.removeEventListener('click', fn));
    });
  }

  const readAnswer = () => {
    if (type === 'choice') return selectedChoice;
    if (type === 'sata') {
      return [...document.querySelectorAll('.seq-sata-box:checked')].map((el) => el.value);
    }
    if (type === 'numeric') {
      return document.getElementById('seq-numeric-input')?.value ?? '';
    }
    if (type === 'sequence') return [...chosenOrder];
    if (type === 'match') {
      const map = {};
      document.querySelectorAll('.seq-match-select').forEach((sel) => {
        const left = sel.getAttribute('data-match-left');
        if (left) map[left] = sel.value;
      });
      return map;
    }
    if (type === 'hotspot') return [...brokenHotspots];
    return null;
  };

  const applyCheat = () => {
    if (type === 'choice') {
      document.querySelectorAll('.seq-choice').forEach((b) => {
        if (String(b.getAttribute('data-seq-value')).toLowerCase() === String(step.correct).toLowerCase()) {
          b.classList.add('ring-2', 'ring-emerald-500', 'bg-emerald-50');
        }
      });
    } else if (type === 'sata') {
      const want = new Set((step.correct || []).map((x) => String(x).toLowerCase()));
      document.querySelectorAll('.seq-sata-box').forEach((el) => {
        el.checked = want.has(String(el.value).toLowerCase());
      });
    } else if (type === 'numeric') {
      const inp = document.getElementById('seq-numeric-input');
      if (inp) inp.value = String(step.correct ?? '');
    } else if (type === 'sequence') {
      chosenOrder.length = 0;
      (step.correct || []).forEach((v) => chosenOrder.push(v));
      const host = document.getElementById('seq-chosen-list');
      if (host) host.innerHTML = chosenOrder.map((v, i) => `<div>${i + 1}. ${escapeHtml(v)}</div>`).join('');
    } else if (type === 'match') {
      const pairMap = new Map((step.pairs || []).map((p) => [p.left, p.right]));
      document.querySelectorAll('.seq-match-select').forEach((sel) => {
        const left = sel.getAttribute('data-match-left');
        if (pairMap.has(left)) sel.value = pairMap.get(left);
      });
    } else if (type === 'hotspot') {
      document.querySelectorAll('.seq-hotspot-btn[data-hotspot-correct="1"]').forEach((b) => b.click());
    }
  };

  return {
    readAnswer,
    applyCheat,
    cleanup: () => cleanups.forEach((fn) => fn())
  };
}

export default {
  buildQuizSequenceForTask,
  gradeSequenceStep,
  renderSequenceStepHtml,
  wireSequenceStepHandlers
};

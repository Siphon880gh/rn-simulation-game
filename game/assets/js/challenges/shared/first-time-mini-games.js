/**
 * First-time quiz mini-game gating (E14.M3).
 * First time a registered mini game appears, the player must finish it (no Cancel/Escape).
 * Subsequent appearances use repeatMode (short quiz or normal optional cancel).
 * Default persistence: browser localStorage across shifts (with in-memory fallback);
 * tour mode never writes profile progress. Cheated attempts do not mark clean first completion.
 */
import { GameConfig } from '../../game-config.js';
import gameState from '../../game-state.js';
import { isTourActive } from '../../tour-mode.js';
import { getClinicalState, patchClinicalState } from '../../clinical-records.js';

export const FIRST_TIME_STORAGE_KEY = 'rngame.firstTimeMiniGames.v1';

const memoryProfileDone = new Set();

function safeReadStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(FIRST_TIME_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return null;
  }
}

function safeWriteStorage(map) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(FIRST_TIME_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function getFirstTimeConfig(miniGameId) {
  const catalog = GameConfig.firstTimeMiniGames || {};
  return catalog[miniGameId] || null;
}

export function resolveFirstTimeMiniGameForTask(task) {
  if (!task) return null;
  const explicit = task.metadata?.firstTimeMiniGameId;
  if (explicit) {
    const cfg = getFirstTimeConfig(explicit);
    return cfg ? { id: explicit, ...cfg } : { id: explicit, requiredOnFirstAppearance: true, persistence: 'profile', completion: 'slot', repeatMode: 'normal' };
  }
  const catalog = GameConfig.firstTimeMiniGames || {};
  const kind = String(task.metadata?.kind || '').toLowerCase();
  const challenge = String(task.metadata?.challenge || '').toLowerCase();
  const skillId = String(task.metadata?.skillId || '').toLowerCase();
  const packDept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();

  for (const [id, entry] of Object.entries(catalog)) {
    if (!entry || entry.enabled === false) continue;
    if (Array.isArray(entry.units) && entry.units.length && packDept && !entry.units.includes(packDept)) {
      continue;
    }
    const m = entry.match || {};
    if (m.challenge && challenge === String(m.challenge).toLowerCase()) return { id, ...entry };
    if (m.kind && kind === String(m.kind).toLowerCase()) return { id, ...entry };
    if (m.skillId && skillId === String(m.skillId).toLowerCase()) return { id, ...entry };
  }
  return null;
}

export function isFirstTimeCompleted(miniGameId, opts = {}) {
  if (!miniGameId) return true;
  const cfg = getFirstTimeConfig(miniGameId);
  const persistence = opts.persistence || cfg?.persistence || 'profile';
  const clinical = getClinicalState();
  if (clinical.firstTimeDone?.[miniGameId]) return true;
  if (persistence === 'shift') return false;
  if (memoryProfileDone.has(miniGameId)) return true;
  const stored = safeReadStorage();
  return Boolean(stored && stored[miniGameId]);
}

export function isFirstTimeRequired(miniGameId, opts = {}) {
  if (!miniGameId) return false;
  if (GameConfig.shiftFeatures?.firstTimeMiniGames === false) return false;
  const cfg = getFirstTimeConfig(miniGameId);
  if (cfg && cfg.requiredOnFirstAppearance === false) return false;
  return !isFirstTimeCompleted(miniGameId, opts);
}

export function markFirstTimeCompleted(miniGameId, opts = {}) {
  if (!miniGameId) return false;
  // Cheated attempts do not count as a clean first completion.
  if (opts.cheated === true) return false;
  const cfg = getFirstTimeConfig(miniGameId);
  const persistence = opts.persistence || cfg?.persistence || 'profile';

  const clinical = getClinicalState();
  patchClinicalState({
    firstTimeDone: {
      ...(clinical.firstTimeDone || {}),
      [miniGameId]: true
    }
  });

  if (persistence === 'profile' && !isTourActive()) {
    memoryProfileDone.add(miniGameId);
    const stored = safeReadStorage();
    if (stored) {
      stored[miniGameId] = true;
      safeWriteStorage(stored);
    }
  }
  return true;
}

export function resetFirstTimeMiniGames(opts = {}) {
  if (opts.clearProfile) {
    memoryProfileDone.clear();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(FIRST_TIME_STORAGE_KEY);
      }
    } catch { /* ignore */ }
  }
  patchClinicalState({ firstTimeDone: {} });
}

export function taskHasPendingRequiredMiniGame(task) {
  const entry = resolveFirstTimeMiniGameForTask(task);
  if (!entry) return false;
  return isFirstTimeRequired(entry.id, entry);
}

export default {
  FIRST_TIME_STORAGE_KEY,
  getFirstTimeConfig,
  resolveFirstTimeMiniGameForTask,
  isFirstTimeCompleted,
  isFirstTimeRequired,
  markFirstTimeCompleted,
  resetFirstTimeMiniGames,
  taskHasPendingRequiredMiniGame
};

/**
 * Shift features orchestrator (E14.M1).
 * Central hook registry for patient init, shift clock ticks, and task completion.
 * Automatically suppresses generation during How to play tour, skill-test-blank,
 * and unrelated skill-* practice packs (unless pack.clinicalFeatures opts in).
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import { isTourActive } from './tour-mode.js';
import {
  addMinutesToHhmm,
  getShiftAnchor,
  getShiftDurationMins,
  isProgressUnlocked
} from './availability-windows.js';
import { mountTaskDom } from './dynamic-tasks.js';

const patientInitHooks = [];
const shiftReadyHooks = [];
const timeHooks = [];
const taskCompleteHooks = [];
const completedHandled = new Set();
let initialized = false;

export function shouldRunShiftFeatures(featureFlag = null) {
  if (GameConfig.shiftFeatures?.enabled === false) return false;
  if (featureFlag && GameConfig.shiftFeatures?.[featureFlag] === false) return false;
  if (isTourActive()) return false;
  const pack = gameState.getStateSlice('scenarioPack');
  if (!pack) return true;
  if (pack.id === 'how-to-play' || pack.id === 'skill-test-blank') return false;
  if (String(pack.id || '').startsWith('skill-')) {
    if (pack.clinicalFeatures && featureFlag && pack.clinicalFeatures[featureFlag] === true) {
      return true;
    }
    if (pack.clinicalFeatures?.enabled === true) return true;
    return false;
  }
  if (pack.clinicalFeatures && featureFlag && pack.clinicalFeatures[featureFlag] === false) {
    return false;
  }
  return true;
}

export function registerPatientInitHook(id, fn) {
  if (!id || typeof fn !== 'function') return;
  const idx = patientInitHooks.findIndex((h) => h.id === id);
  if (idx >= 0) patientInitHooks[idx] = { id, fn };
  else patientInitHooks.push({ id, fn });
}

export function registerShiftReadyHook(id, fn) {
  if (!id || typeof fn !== 'function') return;
  const idx = shiftReadyHooks.findIndex((h) => h.id === id);
  if (idx >= 0) shiftReadyHooks[idx] = { id, fn };
  else shiftReadyHooks.push({ id, fn });
}

export function registerTimeHook(id, fn) {
  if (!id || typeof fn !== 'function') return;
  const idx = timeHooks.findIndex((h) => h.id === id);
  if (idx >= 0) timeHooks[idx] = { id, fn };
  else timeHooks.push({ id, fn });
}

export function registerTaskCompleteHook(id, fn) {
  if (!id || typeof fn !== 'function') return;
  const idx = taskCompleteHooks.findIndex((h) => h.id === id);
  if (idx >= 0) taskCompleteHooks[idx] = { id, fn };
  else taskCompleteHooks.push({ id, fn });
}

/**
 * Create and mount a task idempotently using shift-relative offsets.
 */
export function createIdempotentTask(spec) {
  if (!spec?.id) return null;
  const existing = gameState.getStateSlice('tasks')?.get(spec.id);
  if (existing) return existing;

  const anchor = getShiftAnchor();
  let scheduled = spec.scheduled;
  if (scheduled == null && spec.offsetMins != null) {
    scheduled = addMinutesToHhmm(anchor, Number(spec.offsetMins));
  }
  if (scheduled == null && spec.metadata?.unlockAtProgress != null) {
    const dur = getShiftDurationMins();
    scheduled = addMinutesToHhmm(anchor, Math.round(Number(spec.metadata.unlockAtProgress) * dur));
  }
  if (scheduled == null) {
    scheduled = gameState.getStateSlice('currentTime') ?? anchor;
  }

  const task = taskSystem.createTask({
    ...spec,
    scheduled
  });

  const now = gameState.getStateSlice('currentTime') ?? anchor;
  taskSystem.processTasks(now);
  const live = gameState.getStateSlice('tasks')?.get(task.id) || task;

  if (typeof document !== 'undefined') {
    const hidden = Boolean(live.metadata?.hideUntilUnlock) && !isProgressUnlocked(live, now);
    if (!hidden && !document.getElementById(live.id)) {
      mountTaskDom(live);
    }
  }
  return live;
}

export function runPatientInitHooks(patient, opts = {}) {
  for (const h of patientInitHooks) {
    try {
      h.fn(patient, opts);
    } catch (err) {
      console.warn('shift-features patient hook failed:', h.id, err);
    }
  }
}

export function runShiftReadyHooks() {
  for (const h of shiftReadyHooks) {
    try {
      h.fn();
    } catch (err) {
      console.warn('shift-features ready hook failed:', h.id, err);
    }
  }
}

export function initShiftFeatures() {
  if (initialized) return;
  initialized = true;
  gameState.subscribe('currentTime', (now) => {
    if (now == null) return;
    for (const h of timeHooks) {
      try {
        h.fn(now);
      } catch (err) {
        console.warn('shift-features time hook failed:', h.id, err);
      }
    }
  });
  gameState.subscribe('tasks', (tasks) => {
    if (!tasks) return;
    tasks.forEach((task) => {
      if (task.status === GameConfig.tasks.statuses.COMPLETED && !completedHandled.has(task.id)) {
        completedHandled.add(task.id);
        for (const h of taskCompleteHooks) {
          try {
            h.fn(task);
          } catch (err) {
            console.warn('shift-features complete hook failed:', h.id, err);
          }
        }
      }
    });
  });
}

export function resetShiftFeatures() {
  completedHandled.clear();
}

export default {
  shouldRunShiftFeatures,
  registerPatientInitHook,
  registerShiftReadyHook,
  registerTimeHook,
  registerTaskCompleteHook,
  createIdempotentTask,
  runPatientInitHooks,
  runShiftReadyHooks,
  initShiftFeatures,
  resetShiftFeatures
};

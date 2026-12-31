/**
 * Random wait-event framework (E14.M4).
 * Triggers before a task executes (wait mode or timed resolution task mode).
 * Clock keeps running while waiting; original task stays blocked until resolved.
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import { isTourActive } from './tour-mode.js';
import {
  addMinutesToHhmm,
  minutesFromShiftAnchor
} from './availability-windows.js';
import { getClinicalState, patchClinicalState } from './clinical-records.js';
import { mountTaskDom } from './dynamic-tasks.js';
import { showShellToast } from './critical-labs.js';

let initialized = false;

function cfg() {
  return GameConfig.waitEvents || { enabled: true, maxPerShift: 4, cooldownMins: 30, events: [] };
}

function formatHHMM(hhmm) {
  if (hhmm == null) return '—';
  const n = Number(hhmm) || 0;
  return `${String(Math.floor(n / 100)).padStart(2, '0')}:${String(n % 100).padStart(2, '0')}`;
}

export function registerWaitEventDef(def) {
  if (!def?.id) return;
  if (!GameConfig.waitEvents) {
    GameConfig.waitEvents = { enabled: true, maxPerShift: 4, cooldownMins: 30, events: [] };
  }
  const list = GameConfig.waitEvents.events || (GameConfig.waitEvents.events = []);
  const idx = list.findIndex((e) => e.id === def.id);
  if (idx >= 0) list[idx] = def;
  else list.push(def);
}

function eventMatchesTask(ev, task) {
  if (!ev || !task || ev.enabled === false) return false;
  if (ev.enabledFlag && GameConfig.shiftFeatures?.[ev.enabledFlag] === false) return false;
  const packDept = String(gameState.getStateSlice('scenarioPack')?.department || '').toLowerCase();
  if (Array.isArray(ev.units) && ev.units.length && packDept && !ev.units.includes(packDept)) {
    return false;
  }
  if (typeof ev.match === 'function') return Boolean(ev.match(task));
  const m = ev.match || {};
  if (m.type && String(task.type || '').toLowerCase() !== String(m.type).toLowerCase()) return false;
  if (m.kind && String(task.metadata?.kind || '').toLowerCase() !== String(m.kind).toLowerCase()) return false;
  if (m.nameRegex && !new RegExp(m.nameRegex, 'i').test(String(task.name || ''))) return false;
  return true;
}

export function getActiveWaitBlocker(taskId, nowHhmm = null) {
  if (!taskId) return null;
  const clinical = getClinicalState();
  const blockers = clinical.waitEvents?.active || {};
  const blocker = blockers[taskId];
  if (!blocker) return null;

  const now = nowHhmm ?? gameState.getStateSlice('currentTime');
  const nowRel = minutesFromShiftAnchor(now);

  // Check if resolution task completed
  if (blocker.blockerTaskId) {
    const bt = gameState.getStateSlice('tasks')?.get(blocker.blockerTaskId);
    if (bt?.status === GameConfig.tasks.statuses.COMPLETED) {
      clearWaitBlocker(taskId);
      return null;
    }
  }
  // Check if wait timer elapsed
  if (blocker.blockedUntilRel != null && nowRel != null && nowRel >= blocker.blockedUntilRel) {
    clearWaitBlocker(taskId);
    return null;
  }
  return blocker;
}

export function clearWaitBlocker(taskId) {
  const clinical = getClinicalState();
  const we = clinical.waitEvents || { active: {}, history: [], lastTriggeredRel: null };
  if (!we.active?.[taskId]) return;
  const nextActive = { ...we.active };
  delete nextActive[taskId];
  patchClinicalState({
    waitEvents: { ...we, active: nextActive }
  });
}

/**
 * Evaluate whether a wait event triggers on this task Perform.
 * Rolls at most once per original task.
 * @returns {{ triggered: boolean, blocker?: object, resolutionTask?: object }}
 */
export function maybeTriggerWaitEvent(task, opts = {}) {
  if (!task?.id) return { triggered: false };
  if (isTourActive() && !opts.forceEventId) return { triggered: false };
  const c = cfg();
  if (c.enabled === false && !opts.forceEventId) return { triggered: false };

  const now = opts.now ?? gameState.getStateSlice('currentTime') ?? GameConfig.timer.defaultShiftStart;
  const nowRel = minutesFromShiftAnchor(now) ?? 0;

  // Already blocked?
  const existing = getActiveWaitBlocker(task.id, now);
  if (existing) return { triggered: true, blocker: existing, alreadyBlocked: true };

  // Roll at most once per task unless forced
  if (task.metadata?.waitEventRolled && !opts.forceEventId) {
    return { triggered: false };
  }

  const clinical = getClinicalState();
  const we = clinical.waitEvents || { active: {}, history: [], lastTriggeredRel: null };
  const history = Array.isArray(we.history) ? we.history : [];

  if (!opts.forceEventId) {
    if (history.length >= (Number(c.maxPerShift) || 4)) {
      gameState.dispatch('UPDATE_TASK', { taskId: task.id, metadata: { waitEventRolled: true } });
      return { triggered: false };
    }
    if (we.lastTriggeredRel != null && (nowRel - we.lastTriggeredRel) < (Number(c.cooldownMins) || 30)) {
      gameState.dispatch('UPDATE_TASK', { taskId: task.id, metadata: { waitEventRolled: true } });
      return { triggered: false };
    }
  }

  const random = typeof opts.random === 'function' ? opts.random : Math.random;
  const candidates = (c.events || []).filter((ev) => (
    opts.forceEventId ? ev.id === opts.forceEventId : eventMatchesTask(ev, task)
  ));

  let chosen = null;
  if (opts.forceEventId) {
    chosen = candidates[0] || null;
  } else {
    const eligible = candidates.filter((ev) => {
      const count = history.filter((h) => h.eventId === ev.id).length;
      return count < (Number(ev.maxPerShift) || 2);
    });
    for (const ev of eligible) {
      const chance = Number(ev.chance ?? 0.25);
      if (random() < chance) {
        chosen = ev;
        break;
      }
    }
  }

  gameState.dispatch('UPDATE_TASK', { taskId: task.id, metadata: { waitEventRolled: true } });
  if (!chosen) return { triggered: false };

  const durationMins = Math.max(1, Number(chosen.durationMins) || 5);
  const mode = opts.mode || chosen.mode || 'either';
  const blockedUntilRel = nowRel + durationMins;
  const blockedUntilHhmm = addMinutesToHhmm(now, durationMins);

  // Preserve original due/expire and extend expire fairly so the delay doesn't auto-fail the task
  const origExpire = task.metadata?.originalExpire ?? task.expire ?? null;
  const newExpire = task.expire != null ? addMinutesToHhmm(task.expire, durationMins) : null;
  if (newExpire != null) {
    const live = gameState.getStateSlice('tasks')?.get(task.id);
    if (live) {
      live.expire = newExpire;
      gameState.dispatch('UPDATE_TASK', {
        taskId: task.id,
        metadata: { originalExpire: origExpire, waitExtendedMins: durationMins }
      });
    }
  }

  let resolutionTask = null;
  if (mode === 'task' || mode === 'either') {
    const resId = `wait-${chosen.id}-${task.id}-${nowRel}`;
    resolutionTask = taskSystem.createTask({
      id: resId,
      type: 'assessment',
      taskClass: GameConfig.tasks.classes.URGENT,
      name: `${chosen.title} (${durationMins} min)`,
      scheduled: now,
      expire: `+${Math.max(30, durationMins + 25)}`,
      durationMins,
      patientId: task.patientId || null,
      status: GameConfig.tasks.statuses.ACTIVE,
      metadata: {
        kind: 'wait-event-resolution',
        waitEventId: chosen.id,
        unblocksTaskId: task.id,
        challenge: chosen.challenge || undefined,
        quizSequence: chosen.quizSequence || undefined
      }
    });
    if (typeof document !== 'undefined') {
      mountTaskDom(resolutionTask);
    }
  }

  const blocker = {
    eventId: chosen.id,
    title: chosen.title,
    detail: chosen.detail || `Delay of ${durationMins} min`,
    mode,
    durationMins,
    startedAtHhmm: now,
    startedAtRel: nowRel,
    blockedUntilRel: mode === 'task' ? null : blockedUntilRel,
    blockedUntilHhmm: mode === 'task' ? null : blockedUntilHhmm,
    blockerTaskId: resolutionTask?.id || null
  };

  patchClinicalState({
    waitEvents: {
      active: { ...(we.active || {}), [task.id]: blocker },
      history: [...history, { eventId: chosen.id, taskId: task.id, atRel: nowRel, atHhmm: now }],
      lastTriggeredRel: nowRel
    }
  });

  gameState.dispatch('APPEND_SHIFT_LOG', {
    message: `${chosen.title} (${durationMins} min delay) — ${task.name}`,
    timeLabel: formatHHMM(now)
  });

  if (typeof document !== 'undefined') {
    showShellToast({
      title: chosen.title,
      detail: mode === 'wait'
        ? `Wait ${durationMins} min (until ${formatHHMM(blockedUntilHhmm)}) before ${task.name}`
        : `Complete "${chosen.title}" (${durationMins} min) or wait until ${formatHHMM(blockedUntilHhmm)}`,
      iconClass: 'fas fa-hourglass-half',
      hideAfterMs: 5000
    });
  }

  return { triggered: true, blocker, resolutionTask };
}

export function processWaitEventsTime(nowHhmm) {
  const clinical = getClinicalState();
  const active = clinical.waitEvents?.active || {};
  const ids = Object.keys(active);
  if (!ids.length) return;
  ids.forEach((taskId) => {
    getActiveWaitBlocker(taskId, nowHhmm);
  });
}

export function initWaitEvents() {
  if (initialized) return;
  initialized = true;
  gameState.subscribe('currentTime', (t) => processWaitEventsTime(t));
  gameState.subscribe('tasks', (tasks) => {
    if (!tasks) return;
    const active = getClinicalState().waitEvents?.active || {};
    Object.entries(active).forEach(([taskId, blocker]) => {
      if (blocker?.blockerTaskId) {
        const bt = tasks.get(blocker.blockerTaskId);
        if (bt?.status === GameConfig.tasks.statuses.COMPLETED) {
          clearWaitBlocker(taskId);
        }
      }
    });
  });
}

export default {
  registerWaitEventDef,
  getActiveWaitBlocker,
  clearWaitBlocker,
  maybeTriggerWaitEvent,
  processWaitEventsTime,
  initWaitEvents
};

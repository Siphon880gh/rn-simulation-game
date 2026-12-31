/**
 * ER arrivals. Floor units stop new admits once the assignment count is met.
 * The ED keeps the starting board and still takes ambulance calls and walk-ins.
 */
import { GameConfig } from './game-config.js';
import gameState from './game-state.js';
import taskSystem from './task-system.js';
import { isTourActive } from './tour-mode.js';
import {
    addMinutesToHhmm,
    isAtOrAfterInShift,
    minutesFromShiftAnchor
} from './availability-windows.js';

let patientsModule = null;
let unsubTime = null;
let initGen = 0;
let planned = [];
let templateById = new Map();
let currentArea = 'pod';
const roomCounts = { ambulance: 0, walkin: 0 };

function pacing() {
    return GameConfig.edArrivals || {};
}

export function isEdDepartment(pack) {
    const dept = String(pack?.department || pack?.scene?.theme || '').toLowerCase();
    return dept === 'ed' || dept === 'er' || dept === 'emergency';
}

function formatHHMM(hhmm) {
    const n = Number(hhmm) || 0;
    return `${String(Math.floor(n / 100)).padStart(2, '0')}:${String(n % 100).padStart(2, '0')}`;
}

function padHhmm(hhmm) {
    return String(Number(hhmm) || 0).padStart(4, '0');
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function statusMessage(text) {
    const el = document.querySelector(GameConfig.selectors.statusMessage);
    if (el) el.textContent = text;
}

function templatesFor(catalog, area, channel) {
    const list = Array.isArray(catalog?.templates) ? catalog.templates : [];
    return list.filter((tpl) => (
        tpl
        && tpl.channel === channel
        && tpl.id
        && Array.isArray(tpl.areas)
        && tpl.areas.includes(area)
    ));
}

function clamp01(n, fallback) {
    const value = Number(n);
    if (!Number.isFinite(value)) return fallback;
    return Math.min(1, Math.max(0, value));
}

/**
 * Schedule later ER arrivals. The starting census size does not close the department.
 * Each planned slot consumes four random draws: jitter, channel, template, warning lead.
 * @returns {Array<{ id: string, channel: 'ambulance'|'walkin', templateId: string, arriveAt: number, warnAt: number|null, etaMins: number|null }>}
 */
export function planEdArrivals({
    department,
    area,
    shiftStart,
    durationMins,
    catalog,
    random = Math.random
} = {}) {
    if (!isEdDepartment({ department })) return [];
    const minutes = Number(durationMins);
    const anchor = Number(shiftStart);
    if (!Number.isFinite(minutes) || minutes < 30 || !Number.isFinite(anchor)) return [];

    const cfg = pacing();
    const areaKey = String(area || 'pod').toLowerCase();
    const known = cfg.areas?.[areaKey] ? areaKey : 'pod';
    const areaCfg = cfg.areas?.[known] || { perShift: 4, ambulanceWeight: 0.5 };
    const weight = clamp01(areaCfg.ambulanceWeight, 0.5);
    const amb = templatesFor(catalog, known, 'ambulance');
    const walk = templatesFor(catalog, known, 'walkin');
    const perShift = Math.max(0, Number(areaCfg.perShift) || 0);
    const cap = Math.min(perShift, amb.length + walk.length);
    if (!cap) return [];

    const startPct = clamp01(cfg.firstArrivalPct, 0.08);
    const endPct = Math.max(startPct, clamp01(cfg.lastArrivalPct, 0.9));
    const warnCfg = cfg.ambulanceWarnMins || {};
    const warnMin = Math.max(1, Number(warnCfg.min) || 8);
    const warnMax = Math.max(warnMin, Number(warnCfg.max) || 15);
    const used = { ambulance: new Set(), walkin: new Set() };
    const pools = { ambulance: amb, walkin: walk };
    const events = [];

    function openList(channel) {
        return pools[channel].filter((tpl) => !used[channel].has(tpl.id));
    }

    for (let i = 0; i < cap; i += 1) {
        const jitterRoll = random();
        const channelRoll = random();
        const pickRoll = random();
        const leadRoll = random();
        const span = (endPct - startPct) / cap;
        const slot = startPct + span * (i + 0.5);
        const jitter = (jitterRoll - 0.5) * span * 0.9;
        const pct = Math.min(endPct, Math.max(startPct, slot + jitter));
        const offset = Math.max(1, Math.round(minutes * pct));
        let channel = channelRoll < weight ? 'ambulance' : 'walkin';
        if (!openList(channel).length) {
            const other = channel === 'ambulance' ? 'walkin' : 'ambulance';
            channel = openList(other).length ? other : null;
        }
        if (!channel) break;
        const choices = openList(channel);
        const idx = Math.min(choices.length - 1, Math.floor(pickRoll * choices.length));
        const template = choices[idx];
        used[channel].add(template.id);
        const arriveAt = addMinutesToHhmm(anchor, offset);
        let warnAt = null;
        let etaMins = null;
        if (channel === 'ambulance') {
            const leadSpan = warnMax - warnMin + 1;
            const lead = warnMin + Math.min(leadSpan - 1, Math.floor(leadRoll * leadSpan));
            warnAt = addMinutesToHhmm(arriveAt, -lead);
            if (minutesFromShiftAnchor(warnAt, anchor) < minutesFromShiftAnchor(anchor, anchor)) {
                warnAt = anchor;
            }
            if (minutesFromShiftAnchor(warnAt, anchor) >= minutesFromShiftAnchor(arriveAt, anchor)) {
                warnAt = addMinutesToHhmm(arriveAt, -1);
            }
            etaMins = Math.max(
                1,
                minutesFromShiftAnchor(arriveAt, anchor) - minutesFromShiftAnchor(warnAt, anchor)
            );
        }
        events.push({
            id: `edarr-${i}-${template.id}`,
            channel,
            templateId: template.id,
            arriveAt: Number(arriveAt),
            warnAt: warnAt == null ? null : Number(warnAt),
            etaMins
        });
    }

    events.sort(
        (a, b) => minutesFromShiftAnchor(a.arriveAt, anchor) - minutesFromShiftAnchor(b.arriveAt, anchor)
    );
    return events;
}

export function roomLabel(area, channel, n) {
    const index = Math.max(1, Number(n) || 1);
    if (channel === 'ambulance') {
        if (area === 'resus') return `Resus-${index}`;
        if (area === 'peds') return `Peds-EMS-${index}`;
        return `EMS-${index}`;
    }
    if (area === 'triage') return index === 1 ? 'Lobby' : `Lobby-${index}`;
    if (area === 'fasttrack') return `FT-Door-${index}`;
    if (area === 'psych') return `BH-Door-${index}`;
    if (area === 'peds') return `Peds-Door-${index}`;
    if (area === 'resus') return `Resus-Walk-${index}`;
    return `Walk-in-${index}`;
}

export function buildArrivalPanelHtml(person) {
    const channel = person.channel === 'ambulance' ? 'ambulance' : 'walkin';
    const channelLine = channel === 'ambulance'
        ? 'Arrived by ambulance.'
        : 'Walked in. No ambulance call.';
    const vitals = person.vitals || {};
    const tasks = (Array.isArray(person.tasks) ? person.tasks : []).map((task) => {
        const offset = Number(task.offsetMins) || 0;
        const scheduled = addMinutesToHhmm(person.arriveAt, offset);
        const expire = addMinutesToHhmm(scheduled, Number(task.expireMins) || 30);
        const label = formatHHMM(scheduled);
        const taskId = `${person.id}-${task.id || 'task'}`;
        return `
            <li id="${escapeHtml(taskId)}" data-task-type="${escapeHtml(task.type || 'assessment')}" data-status="not-yet" data-scheduled="${padHhmm(scheduled)}" data-expire="${padHhmm(expire)}" data-duration-mins="${Number(task.durationMins) || 6}" data-task-class="${escapeHtml(task.taskClass || 'urgent')}" data-task-kind="ed-arrival" class="bg-white p-4 rounded-lg shadow flex items-center">
                <data class="slot-label" value="1"></data>
                <span class="font-medium text-gray-900">${escapeHtml(task.name || 'Arrival task')}</span>
                <span class="ml-auto text-sm text-gray-500">${label}</span>
            </li>`;
    }).join('');

    return `<div class="patient bg-white p-4 rounded-lg shadow-md" data-arrival-channel="${channel}">
    <div class="flex justify-between items-top mb-4">
        <h3 class="text-lg font-bold">${escapeHtml(person.name)}</h3>
        <span class="text-sm bg-gray-100 px-2 py-1 rounded">${escapeHtml(person.room)}</span>
    </div>
    <div class="mb-4">
        <p class="text-sm text-gray-600">Age: ${escapeHtml(person.age)}</p>
        <p class="text-sm text-gray-600">Sex: ${escapeHtml(person.sex)}</p>
        <p class="text-sm text-gray-600">Diagnosis: ${escapeHtml(person.diagnosis)}</p>
        <p class="text-sm text-gray-600">${escapeHtml(channelLine)} ${escapeHtml(person.note || '')}</p>
    </div>
    <div class="grid grid-cols-2 gap-2 mb-4 text-sm">
        <div>HR: ${escapeHtml(vitals.hr)}</div>
        <div>BP: ${escapeHtml(vitals.bp)}</div>
        <div>Temp: ${escapeHtml(vitals.temp)}</div>
        <div>O<sub>2</sub>: ${escapeHtml(vitals.o2)}</div>
        <div>Pain: ${escapeHtml(vitals.pain)}</div>
        <div>RR: ${escapeHtml(vitals.rr)}</div>
    </div>
    <div class="space-y-2 mb-4">
        <h4 class="font-semibold">Arrival tasks</h4>
        <ul class="meds-list space-y-3">${tasks}
        </ul>
    </div>
    <div class="space-y-2 mb-4" data-panel="past-hx">
        <h4 class="font-semibold past-hx-toggle">Chart history (past hx)</h4>
        <div class="past-hx-panel hidden"><div class="patient-past-hx-timeline w-full" data-past-hx-mount></div></div>
    </div>
</div>`;
}

function isSkillTest() {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const skill = params.get(GameConfig.urlParams?.skill || 'skill');
    if (!skill) return false;
    const mode = params.get(GameConfig.urlParams?.skillMode || 'skillMode');
    return mode === 'test' || mode == null;
}

function announceAmbulance(ev, currentTime) {
    const template = templateById.get(ev.templateId);
    const who = template?.name || 'Incoming patient';
    const what = template?.call || template?.diagnosis || 'en route';
    const eta = ev.etaMins ? `${ev.etaMins} min` : 'shortly';
    const message = `Ambulance call — ${who}, ${what}. ETA ${eta}.`;
    gameState.dispatch('APPEND_SHIFT_LOG', {
        message,
        timeLabel: formatHHMM(currentTime)
    });
    statusMessage(message);
}

async function spawnArrival(ev, currentTime) {
    const template = templateById.get(ev.templateId);
    if (!template || !patientsModule?.initializePatient) return;
    if (isTourActive()) return;
    if (gameState.getStateSlice('gameStatus') === GameConfig.gameStates.GAME_OVER) return;
    if (gameState.getStateSlice('patients')?.has(ev.id)) return;

    const n = (roomCounts[ev.channel] || 0) + 1;
    roomCounts[ev.channel] = n;
    const room = roomLabel(currentArea, ev.channel, n);
    const person = {
        ...template,
        id: ev.id,
        room,
        channel: ev.channel,
        arriveAt: ev.arriveAt
    };
    const patient = await patientsModule.initializePatient({
        id: ev.id,
        name: template.name,
        room,
        age: template.age,
        sex: template.sex,
        diagnosis: template.diagnosis,
        vitals: template.vitals,
        arrivalChannel: ev.channel
    }, {
        html: buildArrivalPanelHtml(person),
        skipSoloTasks: true,
        noteAt: ev.arriveAt,
        arrivalChannel: ev.channel,
        clinicalStatus: template.clinicalStatus || (ev.channel === 'ambulance' ? 'watch' : 'stable'),
        acuityScore: template.acuityScore,
        clinicalStatusReason: ev.channel === 'ambulance' ? 'Ambulance arrival' : 'Walk-in'
    });

    taskSystem.processTasks(currentTime);
    gameState.dispatch('SET_ACTIVE_PATIENT', { patientId: patient.id });
    patientsModule.renderPatientTabs?.();
    patientsModule.applyPanelVisibility?.();

    const via = ev.channel === 'ambulance' ? 'Ambulance arrived' : 'Walk-in registered';
    const message = `${via} — ${template.name} (${room})`;
    gameState.dispatch('APPEND_SHIFT_LOG', {
        message,
        timeLabel: formatHHMM(currentTime)
    });
    statusMessage(message);
}

function onTime(currentTime) {
    if (!currentTime || isTourActive()) return;
    if (gameState.getStateSlice('gameStatus') === GameConfig.gameStates.GAME_OVER) return;
    planned.forEach((ev) => {
        if (
            ev.channel === 'ambulance'
            && !ev.warned
            && ev.warnAt != null
            && isAtOrAfterInShift(currentTime, ev.warnAt)
        ) {
            ev.warned = true;
            announceAmbulance(ev, currentTime);
        }
        if (!ev.spawned && !ev.spawning && isAtOrAfterInShift(currentTime, ev.arriveAt)) {
            ev.spawning = true;
            spawnArrival(ev, currentTime).then(() => {
                ev.spawned = true;
            }).catch((err) => {
                ev.spawning = false;
                console.error('ED arrival failed:', err);
            });
        }
    });
}

async function loadCatalog() {
    const url = pacing().catalogUrl || 'events/ed-arrivals.json';
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`ED arrival catalog ${response.status}`);
    }
    return response.json();
}

export function initEdArrivals(deps = {}) {
    const gen = ++initGen;
    patientsModule = deps.patients || null;
    if (unsubTime) unsubTime();
    unsubTime = null;
    planned = [];
    templateById = new Map();
    roomCounts.ambulance = 0;
    roomCounts.walkin = 0;

    if (typeof window === 'undefined' || isSkillTest() || isTourActive()) return;
    const pack = gameState.getStateSlice('scenarioPack');
    if (!isEdDepartment(pack)) return;

    const shiftConfig = deps.shiftConfig || {};
    const shiftStart = shiftConfig.shiftStarts ?? GameConfig.timer.defaultShiftStart;
    const durationMins = shiftConfig.shiftDuration ?? GameConfig.timer.defaultShiftDuration;
    currentArea = String(pack?.area || 'pod').toLowerCase();

    loadCatalog().then((catalog) => {
        if (gen !== initGen) return;
        if (isTourActive() || !isEdDepartment(gameState.getStateSlice('scenarioPack'))) return;
        (catalog?.templates || []).forEach((tpl) => {
            if (tpl?.id) templateById.set(tpl.id, tpl);
        });
        planned = planEdArrivals({
            department: pack.department,
            area: currentArea,
            shiftStart,
            durationMins,
            catalog
        });
        const ambN = planned.filter((ev) => ev.channel === 'ambulance').length;
        const walkN = planned.filter((ev) => ev.channel === 'walkin').length;
        if (!planned.length) return;
        gameState.dispatch('APPEND_SHIFT_LOG', {
            message: `ER stays open after the starting assignment — ${ambN} ambulance call${ambN === 1 ? '' : 's'} and ${walkN} walk-in${walkN === 1 ? '' : 's'} still coming.`,
            timeLabel: formatHHMM(shiftStart)
        });
        unsubTime = gameState.subscribe('currentTime', onTime);
        const now = gameState.getStateSlice('currentTime');
        if (now) onTime(now);
    }).catch((err) => {
        console.error('ED arrivals unavailable:', err);
    });
}

const EdArrivalsModule = {
    init: initEdArrivals,
    planEdArrivals,
    buildArrivalPanelHtml,
    isEdDepartment
};

export default EdArrivalsModule;

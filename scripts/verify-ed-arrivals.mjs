/**
 * ER arrivals keep coming after the starting assignment.
 * Floor units still have no extra arrivals from this scheduler.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameConfig } from '../game/assets/js/game-config.js';
import { minutesFromShiftAnchor } from '../game/assets/js/availability-windows.js';
import {
  planEdArrivals,
  buildArrivalPanelHtml,
  isEdDepartment
} from '../game/assets/js/ed-arrivals.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const assert = (cond, msg) => { if (!cond) failures.push(msg); };

const catalog = JSON.parse(readFileSync(join(root, 'game/events/ed-arrivals.json'), 'utf8'));
const src = readFileSync(join(root, 'game/assets/js/ed-arrivals.js'), 'utf8');
const patientsSrc = readFileSync(join(root, 'game/assets/js/patients.js'), 'utf8');
const admissionSrc = readFileSync(join(root, 'game/assets/js/admission-system.js'), 'utf8');

assert(Array.isArray(catalog.templates) && catalog.templates.length > 0, 'catalog templates');
const ids = new Set();
catalog.templates.forEach((tpl) => {
  assert(tpl.id && !ids.has(tpl.id), `unique id ${tpl.id}`);
  ids.add(tpl.id);
  assert(tpl.channel === 'ambulance' || tpl.channel === 'walkin', `${tpl.id} channel`);
  assert(Array.isArray(tpl.areas) && tpl.areas.length, `${tpl.id} areas`);
  assert(tpl.name && tpl.diagnosis && Array.isArray(tpl.tasks) && tpl.tasks.length, `${tpl.id} chart`);
});

assert(isEdDepartment({ department: 'ed' }), 'ed department');
assert(!isEdDepartment({ department: 'medsurg' }), 'floor is not ed');
assert(planEdArrivals({
  department: 'medsurg',
  area: 'pod',
  shiftStart: 1900,
  durationMins: 720,
  catalog
}).length === 0, 'floor schedules no ER arrivals');

assert(!/patients\.size\s*[<>=]/.test(src), 'arrival scheduler does not stop on census size');
assert(patientsSrc.includes('isEmergencyPack(pack) ? null : resolveCensusMode()'), 'ED keeps the starting assignment');
assert(admissionSrc.includes('hold.spawned'), 'floor admit still spawns once');

function scriptedRandom(pattern) {
  let i = 0;
  return () => {
    const value = pattern[i % pattern.length];
    i += 1;
    return value;
  };
}

const areas = Object.keys(GameConfig.edArrivals.areas);
areas.forEach((area) => {
  const plan = planEdArrivals({
    department: 'ed',
    area,
    shiftStart: 1900,
    durationMins: 720,
    catalog,
    random: scriptedRandom([0.5, 0.1, 0, 0, 0.5, 0.9, 0, 0])
  });
  const pacing = GameConfig.edArrivals.areas[area];
  const ambPool = catalog.templates.filter((tpl) => tpl.channel === 'ambulance' && tpl.areas.includes(area));
  const walkPool = catalog.templates.filter((tpl) => tpl.channel === 'walkin' && tpl.areas.includes(area));
  const expected = Math.min(pacing.perShift, ambPool.length + walkPool.length);
  assert(plan.length === expected, `${area} plans ${expected} arrivals on a full board, got ${plan.length}`);
  assert(plan.some((ev) => ev.channel === 'ambulance'), `${area} includes an ambulance call`);
  assert(plan.some((ev) => ev.channel === 'walkin'), `${area} includes a walk-in`);
  plan.forEach((ev) => {
    if (ev.channel === 'walkin') {
      assert(ev.warnAt == null, `${area} walk-in has no warning call`);
      return;
    }
    const anchor = 1900;
    const warnM = minutesFromShiftAnchor(ev.warnAt, anchor);
    const arriveM = minutesFromShiftAnchor(ev.arriveAt, anchor);
    assert(warnM < arriveM, `${area} ambulance call is before arrival`);
    assert(ev.etaMins >= 1, `${area} ambulance ETA`);
  });
});

const walkHtml = buildArrivalPanelHtml({
  id: 'edarr-0-walk-ankle',
  name: 'Bea Moss',
  age: 23,
  sex: 'Female',
  diagnosis: 'Twisted ankle — walk-in',
  room: 'Lobby',
  channel: 'walkin',
  arriveAt: 2000,
  note: 'Walked in from the parking lot.',
  vitals: { hr: 82, bp: '122/74', temp: '98.4°F', o2: '99% RA', pain: '6/10 ankle', rr: 16 },
  tasks: [{
    id: 'vitals',
    name: 'First vitals and pain score',
    type: 'assessment',
    taskClass: 'routine',
    offsetMins: 0,
    expireMins: 30,
    durationMins: 5
  }]
});
assert(walkHtml.includes('Walked in. No ambulance call.'), 'walk-in chart copy');
assert(walkHtml.includes('data-scheduled="2000"'), 'walk-in task time');
assert(walkHtml.includes('First vitals and pain score'), 'walk-in task');
assert(!walkHtml.includes('Arrived by ambulance'), 'walk-in chart is not an ambulance');

const emsHtml = buildArrivalPanelHtml({
  id: 'edarr-0-ems-chest',
  name: 'Ivo Lang',
  age: 58,
  sex: 'Male',
  diagnosis: 'Chest pressure — ambulance',
  room: 'EMS-1',
  channel: 'ambulance',
  arriveAt: 2115,
  note: 'Still sweaty.',
  vitals: { hr: 108, bp: '168/98', temp: '98.4°F', o2: '95% RA', pain: '8/10 pressure', rr: 22 },
  tasks: [{
    id: 'ecg',
    name: '12-lead ECG on arrival',
    type: 'assessment',
    taskClass: 'stat',
    offsetMins: 5,
    expireMins: 15,
    durationMins: 8
  }]
});
assert(emsHtml.includes('Arrived by ambulance.'), 'ambulance chart copy');
assert(emsHtml.includes('data-scheduled="2120"'), 'ambulance task offset');
assert(emsHtml.includes('12-lead ECG on arrival'), 'ambulance task');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`ed arrivals ok — ${areas.length} areas, ${catalog.templates.length} templates`);

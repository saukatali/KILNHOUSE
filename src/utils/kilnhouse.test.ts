import test from 'node:test';
import assert from 'node:assert/strict';
import { BEERS } from '../data/beers';
import {
  packPrice,
  formatINR,
  shortestStep,
  wrapIndex,
  getTaproomStatus,
  computePourMetrics,
  computeReadLitRow,
  solveLipOverRim,
  generateSplatData,
  isValidEmail,
} from './kilnhouse';

test('six-pack pricing matches documented formula (one of each: ₹1,360 -> ₹1,199)', () => {
  const oneOfEachSum = BEERS.reduce((sum, b) => sum + b.price, 0);
  assert.equal(oneOfEachSum, 1360);
  assert.equal(packPrice(oneOfEachSum), 1199);
  assert.equal(packPrice(0), 0);
  // 6x Tide (190 * 6 = 1140) -> 1140 * 0.88 = 1003.2 -> ceil(100.42)*10 - 1 = 1009
  assert.equal(packPrice(1140), 1009);
  // 6x Nightjar (260 * 6 = 1560) -> 1560 * 0.88 = 1372.8 -> 1379
  assert.equal(packPrice(1560), 1379);
});

test('INR formatting uses Indian digit grouping', () => {
  assert.equal(formatINR(240), '₹240');
  assert.equal(formatINR(1199), '₹1,199');
  assert.equal(formatINR(1360), '₹1,360');
  assert.equal(formatINR(123456), '₹1,23,456');
});

test('circular index wrap and shortest slide step', () => {
  assert.equal(wrapIndex(-1, 6), 5);
  assert.equal(wrapIndex(6, 6), 0);
  assert.equal(shortestStep(0, 1, 6), 1);
  assert.equal(shortestStep(0, 5, 6), -1);
  assert.equal(shortestStep(5, 0, 6), 1);
  assert.equal(shortestStep(1, 3, 6), 2);
});

test('taproom status reflects Asia/Kolkata schedule (Wed-Sun 4pm-11pm)', () => {
  // Wednesday 18:00 IST = 12:30 UTC (2026-12-09 is Wednesday)
  const wedOpen = new Date('2026-12-09T12:30:00Z');
  assert.deepEqual(getTaproomStatus(wedOpen), {
    isOpen: true,
    label: 'Open now · till 11 pm',
  });

  // Wednesday 13:00 IST = 07:30 UTC
  const wedBefore = new Date('2026-12-09T07:30:00Z');
  assert.deepEqual(getTaproomStatus(wedBefore), {
    isOpen: false,
    label: 'Opens today at 4 pm',
  });

  // Monday 15:00 IST = 09:30 UTC (2026-12-07 is Monday -> Tuesday also closed)
  const monClosed = new Date('2026-12-07T09:30:00Z');
  assert.deepEqual(getTaproomStatus(monClosed), {
    isOpen: false,
    label: 'Closed · back Wednesday, 4 pm',
  });

  // Tuesday 15:00 IST = 09:30 UTC (2026-12-08 is Tuesday -> tomorrow Wed is open)
  const tueClosed = new Date('2026-12-08T09:30:00Z');
  assert.deepEqual(getTaproomStatus(tueClosed), {
    isOpen: false,
    label: 'Closed · opens tomorrow, 4 pm',
  });
});

test('pour metrics progress smoothly from 0% to 100% and activate 3 steps', () => {
  const start = computePourMetrics(0);
  assert.equal(start.fillPercent, 0);
  assert.equal(start.flow, 0);
  assert.equal(start.activeStep, 0);

  const mid = computePourMetrics(0.5);
  assert.ok(mid.fillPercent > 40 && mid.fillPercent < 70);
  assert.equal(mid.flow, 1);
  assert.equal(mid.activeStep, 1);

  const end = computePourMetrics(1);
  assert.equal(end.fillPercent, 100);
  assert.ok(end.headCm >= 2.0);
  assert.equal(end.flow, 0);
  assert.equal(end.activeStep, 2);
});

test('read-the-can spotlight row tracks header -> description -> spec table', () => {
  const rows = { top: 0.78, descTop: 0.64, descBottom: 0.36, end: 0.2 };
  assert.equal(computeReadLitRow(0, rows), 0.78);
  assert.ok(Math.abs(computeReadLitRow(0.1, rows) - 0.64) < 1e-6);
  assert.ok(Math.abs(computeReadLitRow(0.86, rows) - 0.36) < 1e-6);
  assert.equal(computeReadLitRow(1, rows), 0.2);
});

test('solveLipOverRim positions can above pint glass and returns pouring lip coords', () => {
  const pos = solveLipOverRim(-1.92, 0.44, 0.12, -0.22, 0.48, 16 / 9);
  assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y));
  assert.ok(pos.y > -0.22);
  assert.ok(pos.lipY > -0.22);
  assert.ok(pos.x < pos.lipX);
});

test('splat generator is deterministic and produces valid path & 6 drops', () => {
  const a = generateSplatData(42);
  const b = generateSplatData(42);
  assert.equal(a.path, b.path);
  assert.equal(a.drops.length, 6);
  assert.ok(a.path.startsWith('M') && a.path.endsWith('Z'));
});

test('email validation catches invalid input and accepts valid addresses', () => {
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('brewer@kilnhouse.in'), true);
});

test('deterministic scroll rig isolates Dive In, Read, Flavour, Chill, Pour and Line-Up cleanly', async () => {
  const { evaluateRigValues } = await import('../engine/scrollDirector');
  const { DESKTOP_POSES } = await import('../engine/rig');

  const layout = {
    vh: 900,
    maxScroll: 14368,
    dive: { top: 900, height: 2520 },
    read: { top: 3420, height: 2700 },
    flavour: { top: 6120, height: 2070 },
    chill: { top: 8190, height: 1980 },
    pour: { top: 10170, height: 2700 },
    range: { top: 12870, height: 900 },
    sixpack: { top: 13770, height: 909 },
    footer: { top: 14679, height: 589 },
  };

  // Hero (y = 0)
  const hero = evaluateRigValues(0, layout, DESKTOP_POSES);
  assert.equal(hero.story, 0);
  assert.equal(hero.dive, 0);
  assert.equal(hero.range, 0);

  // Dive In mid-section (y = 1791): submerged in beer, no spot/burst
  const dive = evaluateRigValues(1791, layout, DESKTOP_POSES);
  assert.equal(dive.story, 1);
  assert.equal(dive.dive, 1);
  assert.equal(dive.spot, 0);
  assert.equal(dive.burst, 0);

  // Flavour mid-section (y = 6681): burst active, dive completely drained!
  const flavour = evaluateRigValues(6681, layout, DESKTOP_POSES);
  assert.equal(flavour.dive, 0);
  assert.equal(flavour.spot, 0);
  assert.equal(flavour.burst, 1);
  assert.ok(flavour.orbit > 0.3 && flavour.orbit < 0.7);

  // Ice Cold mid-section (y = 8850): frost active, burst cleared
  const chill = evaluateRigValues(8850, layout, DESKTOP_POSES);
  assert.equal(chill.burst, 0);
  assert.equal(chill.frost, 1);

  // Perfect Pour mid-section (y = 11100): glass & lock active, pouring mid-stream
  const pour = evaluateRigValues(11100, layout, DESKTOP_POSES);
  assert.equal(pour.glass, 1);
  assert.equal(pour.lock, 1);
  assert.ok(pour.pour > 0.35 && pour.pour < 0.7);
  assert.ok(pour.frost > 0.35 && pour.frost < 0.5);

  // Line-Up (y = 12870): range == 1, glass/pour/frost cleared
  const range = evaluateRigValues(12870, layout, DESKTOP_POSES);
  assert.equal(range.range, 1);
  assert.equal(range.glass, 0);
  assert.equal(range.pour, 0);
  assert.equal(range.frost, 0);
});

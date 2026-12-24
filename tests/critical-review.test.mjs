import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePhotometricsAndExposure as lux,
  calculateParisSolarDaylight as sun,
  compareLightingAndPower as power,
} from '../engines/optics-lighting-engine.mjs';
import { calculateQuote as quote } from '../engines/quote-engine.mjs';
import { generateDualStageCallSheet as sheet } from '../engines/production-docs-engine.mjs';

const flash = { fixtureId: 'profoto-pro-d3', distanceM: 2 };
const meter = { value: 160, unit: 'lx.s', distanceM: 2 };

test('manufacturer axial readings distinguish bare, reflector and F10, refuse extrapolation', () => {
  for (const [profile, values] of Object.entries({
    bare: [22150, 2600, 1020],
    hyper: [98500, 8500, 3000],
    fresnel15: [224200, 29300, 10580],
  })) {
    [1, 3, 5].forEach((distanceM, i) => assert.equal(lux({ distanceM, profile }).key.lux, values[i]));
    assert.throws(() => lux({ distanceM: 6, profile }));
  }
  const mid = lux({ distanceM: Math.sqrt(3), profile: 'bare' });
  assert.ok(Math.abs(mid.key.lux - Math.sqrt(22150 * 2600)) < 0.01);
});

test('stored electrical joules cannot produce an incident reading', () => {
  assert.equal(lux(flash).key.lux, null);
  assert.equal(lux(flash).key.f_stop_exact, null);
  assert.equal(lux({ ...flash, fillFixtureId: 'profoto-b3' }).key_to_fill, null);
  assert.throws(() => lux({ ...flash, reading: { ...meter, unit: 'lx' } }));
});

test('synchronised pulse invariant to shutter, aperture responds to optical transmission', () => {
  for (const shutterDenom of [30, 125, 200]) {
    const { key } = lux({ ...flash, reading: meter, transmission: 0.64, shutterDenom });
    assert.equal(key.t_stop_exact, 8);
    assert.equal(key.f_stop_exact, 6.4);
    assert.equal(key.lux, null);
  }
});

test('mixed exposure sums lx.s, modifiers attenuate only once', () => {
  const d = lux({
    ...flash,
    reading: meter,
    modifierLossStops: 1,
    fillFixtureId: 'aputure-600d-pro',
    fillReading: { unit: 'lx', value: 4000, distanceM: 2 },
    shutterDenom: 100,
  });
  assert.equal(d.key_to_fill.combined_lux, null);
  assert.equal(d.key_to_fill.combined_lux_seconds, 120);
  assert.equal(d.key_to_fill.ratio_value, 2);
  assert.equal(d.key_to_fill.combined_highlight_to_shadow_ratio_value, 3);
});

test('Paris DST gap, ambiguity, variable years, leap day, civil ephemeris', () => {
  assert.throws(() => sun({ year: 2027, month: 3, day: 28, hourLocal: 2.5 }));
  assert.throws(() => sun({ year: 2027, month: 10, day: 31, hourLocal: 2.5 }));
  assert.equal(sun({ year: 2027, month: 10, day: 31, hourLocal: 2.5, utcOffsetHours: 1 }).datetime.utc_offset_hours, 1);
  assert.equal(sun({ year: 2028, month: 2, day: 29 }).datetime.day_of_year, 60);
  assert.throws(() => sun({ year: 2027, month: 2, day: 29 }));
  const date = { year: 2027, month: 3, day: 28 };
  assert.deepEqual(sun({ ...date, hourLocal: 1 }).ephemeris_local, sun({ ...date, hourLocal: 12 }).ephemeris_local);
  assert.equal(sun({ windowTiltDeg: 0 }).window_analysis.estimated_beam_penetration_m, null);
});

const slot = (a, b, extra = {}) => ({ start: a, end: b, ...extra });
const doc = (schedule, other, opts = {}) =>
  sheet({
    studio1: { schedule, equipmentIds: ['profoto-b3'] },
    studio2: { schedule: other, equipmentIds: ['profoto-b3'] },
    ...opts,
  }).data;

test('no pooled gear conflict between sessions or on adjoining calls', () => {
  assert.equal(doc([slot('09:00', '11:00'), slot('13:00', '15:00')], [slot('11:00', '13:00')]).conflicts.length, 0);
  assert.equal(doc([], [slot('11:00', '13:00')]).conflicts.length, 0);
});

test('overnight schedules require explicit day offsets, pool and slot inventory counted together', () => {
  const a = [slot('23:00', '01:00', { endsNextDay: true })];
  const b = [slot('00:30', '02:00', { dayOffset: 1 })];
  assert.equal(doc(a, b).conflicts[0].overlap_minutes, 30);
  assert.equal(doc(a, b, { confirmedInventory: { 'profoto-b3': 2 } }).conflicts.length, 0);
  assert.throws(() => doc([slot('23:00', '01:00')], b));
});

test('quote marks provisional discounts and checks covers and stock, and 32A power recommends 16A splits', () => {
  const q = quote({
    days: 3,
    cateringGuests: 150,
    cateringTier: 'breakfast_coffee',
    equipmentIds: [{ id: 'profoto-b3', qty: 5 }],
  });
  assert.equal(q.indicative_estimate, true);
  assert.equal(q.review_reasons.length, 2);
  assert.equal(quote({ days: 3 }).indicative_estimate, true);
  assert.throws(() => quote({ overtimeHours: 18 }));
  assert.equal(power({ extraLoadWatts: 4100, circuitBreakerAmps: 32 }).electrical.recommended_16a_circuits, 2);
});

test('aggregate reservations cannot pass a pairwise inventory test', () => {
  const a = [slot('09:00', '12:00', { photographer: 'Code' }), slot('10:00', '11:00', { photographer: 'Code' })];
  const b = [slot('09:30', '10:30')];
  const r = doc(a, b, { confirmedInventory: { 'profoto-b3': 2 } });
  assert.equal(r.conflicts.find((x) => x.scope === 'inventory').overlap_minutes, 30);
  assert.equal(r.conflicts.find((x) => x.scope === 'same_stage').overlap_minutes, 60);
});

test('amaran 5600 K and reseller data do not inherit 600d tables', () => {
  assert.equal(lux({ fixtureId: 'aputure-amaran-300c', profile: 'bare', distanceM: 3 }).key.lux, 1140);
  assert.equal(lux({ fixtureId: 'aputure-amaran-200x-s', profile: 'hyper', distanceM: 5 }).key.lux, 1635);
  assert.equal(lux({ fixtureId: 'nanlite-forza-500b-ii', profile: 'bare', distanceM: 3 }).key.status, 'reseller_estimate');
  assert.throws(() => lux({ fixtureId: 'aputure-amaran-300c', profile: 'fresnel15', distanceM: 3 }));
});

test('sample timing respects a half day', () => {
  const d = sheet({ callTime: '11:00', wrapTime: '16:00' });
  assert.ok(d.data.merged_timeline.every((x) => x.startTime >= '11:00' && x.endTime <= '16:00'));
});

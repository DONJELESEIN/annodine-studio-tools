import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_SENSORS,
  SUBJECT_PRESETS,
  LIGHTING_FIXTURES,
  PARIS_SAINT_OUEN_COORDS,
  MODIFIER_LOSS_PRESETS,
  INCIDENT_METER_CONSTANT_C,
  calculateStudioFootprint,
  compareLightingAndPower,
  calculatePhotometricsAndExposure,
  calculateParisSolarDaylight,
  renderLightingDiagramSvg,
} from '../engines/optics-lighting-engine.mjs';
import { ValidationError } from '../utils/format.mjs';

/**
 * Clean-room zero-dependency XML well-formedness assertion helper for standalone SVG strings.
 */
function assertWellFormedSvgXml(svg) {
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  const stripped = svg
    .replace(/^<\?xml[^?]*\?>/, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const stack = [];
  const tagRegex = /<\/?([a-zA-Z_][\w:.-]*)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g;
  let lastIndex = 0;
  let match;
  while ((match = tagRegex.exec(stripped)) !== null) {
    // Check text node between tags has no unescaped < or > or stray bare &
    const textChunk = stripped.slice(lastIndex, match.index);
    assert.ok(!textChunk.includes('<') && !textChunk.includes('>'), `Unescaped angle bracket in XML text: ${textChunk}`);
    assert.ok(!/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(textChunk), `Unescaped & in XML text: ${textChunk}`);

    const [full, tagName, _attrs, selfClosing] = match;
    if (full.startsWith('</')) {
      const top = stack.pop();
      assert.equal(top, tagName, `Mismatched XML closing tag </${tagName}> (expected </${top}>)`);
    } else if (!selfClosing) {
      stack.push(tagName);
    }
    lastIndex = tagRegex.lastIndex;
  }
  assert.equal(stack.length, 0, `Unclosed XML tags remaining: ${stack.join(', ')}`);
}

test('Optics calculator implements exact 2 * atan(sensor / (2 * focal)) across 7 sensors and 6 subjects', () => {
  assert.equal(Object.keys(CAMERA_SENSORS).length, 7);
  assert.equal(Object.keys(SUBJECT_PRESETS).length, 6);

  // Full frame 36x24mm portrait at 50mm -> active width = 24mm, active height = 36mm
  const res = calculateStudioFootprint({
    sensorId: 'full_frame',
    focalLengthMm: 50,
    orientation: 'portrait',
    subjectType: 'full_body',
    subjectToBackdropM: 2.5,
    operatorMarginM: 2.0,
    framingMarginRatio: 1.0,
  });

  const expectedHfovDeg = ((2 * Math.atan(24 / (2 * 50))) * 180) / Math.PI;
  const expectedVfovDeg = ((2 * Math.atan(36 / (2 * 50))) * 180) / Math.PI;
  assert.ok(Math.abs(res.optics.fov_horizontal_deg - expectedHfovDeg) < 0.02);
  assert.ok(Math.abs(res.optics.fov_vertical_deg - expectedVfovDeg) < 0.02);

  // For full_body (1.60m W x 2.25m H) at ratio 1.0:
  // distForWidth = 1.60 * 50 / 24 = 3.333m; distForHeight = 2.25 * 50 / 36 = 3.125m -> 3.33m
  assert.ok(Math.abs(res.distances_m.camera_to_subject_m - 3.33) < 0.02);
  // Total depth = 2.5 + 3.333 + 2.0 = 7.83m -> fits Studio 1 (90m², 10.5m depth, 3.60m ceiling)
  assert.equal(res.recommendation.space_id, 'studio-1');

  // Verify every sensor + subject combination executes cleanly
  for (const sensorId of Object.keys(CAMERA_SENSORS)) {
    for (const subjectType of Object.keys(SUBJECT_PRESETS)) {
      const r = calculateStudioFootprint({ sensorId, subjectType, focalLengthMm: 85 });
      assert.ok(r.distances_m.camera_to_subject_m > 0);
      assert.ok(['studio-1', 'studio-2', 'dual-studios'].includes(r.recommendation.space_id));
    }
  }
});

test('Optics recommender uses verified More Architecture & Design dimensions (Studio 1 Atelier C, Studio 2 Atelier E, Dual Studios)', () => {
  // Wide set (width 6.74m > Studio 1 6.475m, <= Studio 2 8.00m; depth 8.08m <= 8.645m) -> recommends Studio 2
  const studio2Case = calculateStudioFootprint({
    sensorId: 'full_frame',
    focalLengthMm: 50,
    orientation: 'landscape',
    subjectType: 'furniture_sofa',
    subjectToBackdropM: 2.0,
    operatorMarginM: 1.5,
    framingMarginRatio: 1.0,
  });
  assert.ok(studio2Case.distances_m.required_studio_width_m > 6.475);
  assert.ok(studio2Case.distances_m.required_studio_width_m <= 8.0);
  assert.ok(studio2Case.distances_m.required_studio_depth_m <= 8.645);
  assert.equal(studio2Case.recommendation.space_id, 'studio-2');
  assert.equal(studio2Case.recommendation.architectural_ref, 'Atelier E');
  assert.equal(studio2Case.recommendation.dimensions_estimated, false);
  assert.equal(studio2Case.recommendation.dimensions_source, 'More Architecture & Design');
  assert.equal(studio2Case.recommendation.fits_studio_2_main_stage, true);

  // Long 135mm full-body portrait requires 14.4m depth -> exceeds both verified stages (12.675m S1 / 11.465m S2) -> Dual Studios
  const longThrowCase = calculateStudioFootprint({
    sensorId: 'full_frame',
    focalLengthMm: 135,
    orientation: 'portrait',
    subjectType: 'full_body',
    subjectToBackdropM: 2.5,
    operatorMarginM: 2.0,
    framingMarginRatio: 1.1,
  });
  assert.ok(longThrowCase.distances_m.required_studio_depth_m > 12.675);
  assert.equal(longThrowCase.recommendation.space_id, 'dual-studios');
  assert.equal(longThrowCase.recommendation.single_room_candidate, false);
  assert.equal(longThrowCase.recommendation.dimensions_estimated, false);

  // Extreme 200mm group shot -> exceeds single studio -> Dual Studios (240 m²)
  const dualCase = calculateStudioFootprint({
    sensorId: 'aps_c_15',
    focalLengthMm: 200,
    orientation: 'landscape',
    subjectType: 'group_5',
  });
  assert.equal(dualCase.recommendation.space_id, 'dual-studios');

  // Overhead boom ceiling check
  const boomCase = calculateStudioFootprint({
    sensorId: 'full_frame',
    focalLengthMm: 85,
    orientation: 'portrait',
    subjectType: 'full_body',
    useOverheadBoom: true,
  });
  // Fits Studio 1 (12.675m depth, 3.60m ceiling) with verified More Architecture & Design dimensions
  assert.equal(boomCase.recommendation.space_id, 'studio-1');
  assert.equal(boomCase.recommendation.architectural_ref, 'Atelier C');
  assert.equal(boomCase.recommendation.dimensions_estimated, false);

  // 1.85 + 1.25 + 0.45 = 3.55m > 3.40m (Studio 2 ceiling warning when wide group + boom)
  const boomGroup = calculateStudioFootprint({
    sensorId: 'full_frame',
    focalLengthMm: 50,
    orientation: 'landscape',
    subjectType: 'group_5',
    subjectToBackdropM: 2.0,
    operatorMarginM: 1.5,
    framingMarginRatio: 1.0,
    useOverheadBoom: true,
  });
  assert.equal(boomGroup.distances_m.required_ceiling_height_m, 3.55);
  assert.equal(boomGroup.recommendation.space_id, 'studio-2');
  assert.equal(boomGroup.recommendation.ceiling_clearance_warning, true);
});

test('Lighting comparator covers all 9 flagship Annodine fixtures and accurately triggers 16A overload alerts', () => {
  assert.equal(LIGHTING_FIXTURES.length, 9);

  // Safe battery + modest LED load
  const safe = compareLightingAndPower({
    fixtures: [
      { id: 'profoto-b3', qty: 2 }, // battery 0W AC, 2 x 50€ = 100€
      { id: 'godox-ad600-pro', qty: 2 }, // battery 0W AC, free 0€
      { id: 'aputure-amaran-300c', qty: 2 }, // 2 x 360W = 720W, free 0€
    ],
  });
  assert.equal(safe.electrical.status, 'safe_single_16a');
  assert.equal(safe.electrical.exceeds_single_16a_safe, false);
  assert.equal(safe.electrical.total_continuous_watts, 720);
  // Amps = 720 / (230 * 0.92) = 3.40 A
  assert.ok(Math.abs(safe.electrical.total_continuous_amps - 720 / (230 * 0.92)) < 0.02);
  assert.equal(safe.rental_summary.total_rental_cents_ht, 10000);

  // Caution near 16A (>3000W, <=3680W): 4 x Aputure 600D Pro (2880W) + 1 x Nanlite Forza 500B II (580W) = 3460W
  const caution = compareLightingAndPower({
    fixtures: [
      { id: 'aputure-600d-pro', qty: 4 },
      { id: 'nanlite-forza-500b-ii', qty: 1 },
    ],
  });
  assert.equal(caution.electrical.total_continuous_watts, 3460);
  assert.equal(caution.electrical.status, 'caution_near_16a');
  assert.equal(caution.electrical.exceeds_single_16a_safe, true);
  assert.equal(caution.electrical.exceeds_single_16a_max, false);
  assert.ok(caution.electrical.warnings.length > 0);

  // Critical Overload > 16A (>3680W / >16A): 6 x Aputure 600D Pro = 4320W + 1500W steamer = 5820W
  const overload = compareLightingAndPower({
    fixtures: [{ id: 'aputure-600d-pro', qty: 6 }],
    extraLoadWatts: 1500,
  });
  assert.equal(overload.electrical.total_continuous_watts, 5820);
  assert.equal(overload.electrical.status, 'overload_16a');
  assert.equal(overload.electrical.alert_level, 'critical');
  assert.equal(overload.electrical.exceeds_single_16a_max, true);
  assert.ok(overload.electrical.recommended_16a_circuits >= 2);
  assert.ok(overload.electrical.warnings.some((w) => w.includes('SURCHARGE LIGNE 16A')));
});

test('renderLightingDiagramSvg produces valid, XML-safe standalone SVG with FOV cone and legend', () => {
  const svg = renderLightingDiagramSvg({
    spaceId: 'studio-2',
    title: 'Shoot <Test> & "Plan"',
    backdrop: { widthM: 3.0, label: 'Toile <Gris>' },
    camera: { sensorId: 'full_frame', focalLengthMm: 85, orientation: 'portrait', label: 'A7R V 85mm' },
    lights: [
      { xM: 3.2, yM: 4.5, label: 'Profoto Pro-D3 & Octa', type: 'key' },
      { xM: 6.8, yM: 4.8, label: 'Amaran 300c', type: 'fill' },
    ],
    modifiers: [{ xM: 6.5, yM: 3.1, type: 'v_flat', angleDeg: -30, label: 'V-Flat' }],
  });

  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.trim().endsWith('</svg>'));
  assert.ok(svg.includes('<polygon points=')); // optical FOV cone
  assert.ok(svg.includes('TECHNICAL LEGEND'));
  assert.ok(svg.includes('Shoot &lt;Test&gt; &amp; &quot;Plan&quot;'));
  assert.ok(!svg.includes('<Test>'));
  assert.ok(!svg.includes('<Gris>'));
});

test('Optics and lighting engines reject invalid inputs with ValidationError', () => {
  assert.throws(() => calculateStudioFootprint({ sensorId: 'imax_70mm' }), ValidationError);
  assert.throws(() => calculateStudioFootprint({ focalLengthMm: 2 }), ValidationError);
  assert.throws(() => compareLightingAndPower({ fixtures: ['unknown-lamp'] }), ValidationError);
  assert.throws(() => renderLightingDiagramSvg({ spaceId: 'invalid-room' }), ValidationError);
  assert.throws(() => calculatePhotometricsAndExposure({ fixtureId: 'unknown-led' }), ValidationError);
  assert.throws(() => calculatePhotometricsAndExposure({ distanceM: 0 }), ValidationError);
  assert.throws(() => calculateParisSolarDaylight({ month: 13 }), ValidationError);
  assert.throws(() => calculateParisSolarDaylight({ hourLocal: 25 }), ValidationError);
});

test('Photometrics engine implements exact inverse-square law, N = sqrt((lux * ISO * t) / 250), and Key-to-Fill 2:1 / 4:1 / 8:1 ratios', () => {
  assert.equal(INCIDENT_METER_CONSTANT_C, 250);
  assert.ok(Object.keys(MODIFIER_LOSS_PRESETS).length >= 5);

  // Inverse-square check on Aputure LS 600d Pro (22,150 lux @ 1m bare)
  const at1m = calculatePhotometricsAndExposure({
    fixtureId: 'aputure-600d-pro',
    distanceM: 1,
    modifierLossStops: 0,
    iso: 400,
    shutterDenom: 50,
  });
  const at2m = calculatePhotometricsAndExposure({
    fixtureId: 'aputure-600d-pro',
    distanceM: 2,
    modifierLossStops: 0,
    iso: 400,
    shutterDenom: 50,
  });
  const at2mSoftbox = calculatePhotometricsAndExposure({
    fixtureId: 'aputure-600d-pro',
    distanceM: 2,
    modifierLossStops: 2,
    iso: 400,
    shutterDenom: 50,
  });

  assert.equal(at1m.key.lux, 22150);
  assert.equal(at2m.key.lux, 5537.5); // exact 1/4 of 1m
  assert.equal(at2mSoftbox.key.lux, 1384.375); // exact 1/4 again for 2 stops loss

  // Exact incident exposure formula check: N = sqrt((lux * ISO * t) / 250)
  const expectedN = Math.sqrt((5537.5 * 400 * (1 / 50)) / 250);
  assert.ok(Math.abs(at2m.key.f_stop_exact - expectedN) < 0.01);
  assert.equal(at2m.key.f_stop_exact, at2m.key.t_stop_exact);

  // Exact Key-to-Fill ratios: 2:1 (1 stop), 4:1 (2 stops), 8:1 (3 stops)
  const ratio2to1 = calculatePhotometricsAndExposure({
    fixtureId: 'aputure-600d-pro',
    distanceM: 2,
    modifierLossStops: 1,
    iso: 100,
    shutterDenom: 50,
    fillFixtureId: 'aputure-600d-pro',
    fillDistanceM: 2,
    fillModifierLossStops: 2,
  });
  assert.equal(ratio2to1.key_to_fill.ratio_value, 2);
  assert.equal(ratio2to1.key_to_fill.ratio_label, '2:1');
  assert.equal(ratio2to1.key_to_fill.stops_difference, 1);

  const ratio4to1 = calculatePhotometricsAndExposure({
    fixtureId: 'profoto-pro-d3',
    distanceM: 2,
    modifierLossStops: 1.5,
    iso: 100,
    shutterDenom: 125,
    fillFixtureId: 'profoto-pro-d3',
    fillDistanceM: 4, // 2x distance = 1/4 light = 4:1 (2 stops)
    fillModifierLossStops: 1.5,
  });
  assert.equal(ratio4to1.key_to_fill.ratio_value, 4);
  assert.equal(ratio4to1.key_to_fill.ratio_label, '4:1');
  assert.equal(ratio4to1.key_to_fill.stops_difference, 2);
  assert.ok(ratio4to1.strobe_sync_note);

  const ratio8to1 = calculatePhotometricsAndExposure({
    fixtureId: 'nanlite-forza-500b-ii',
    distanceM: 2,
    modifierLossStops: 0,
    iso: 200,
    shutterDenom: 50,
    fillFixtureId: 'nanlite-forza-500b-ii',
    fillDistanceM: 4, // -2 stops
    fillModifierLossStops: 1, // -1 stop -> total 3 stops = 8:1
  });
  assert.equal(ratio8to1.key_to_fill.ratio_value, 8);
  assert.equal(ratio8to1.key_to_fill.ratio_label, '8:1');
  assert.equal(ratio8to1.key_to_fill.stops_difference, 3);
});

test('Paris / Saint-Ouen Solar Daylight Simulator (IGN 48.906321° N, 2.344833° E) computes accurate solstice/equinox elevation, azimuth & window incidence', () => {
  assert.equal(PARIS_SAINT_OUEN_COORDS.latitude_deg, 48.906321);
  assert.equal(PARIS_SAINT_OUEN_COORDS.longitude_deg, 2.344833);
  assert.equal(PARIS_SAINT_OUEN_COORDS.source, 'IGN');

  // Summer solstice (June 21) near Paris solar noon (~13:51 CEST)
  const summerNoonSouth = calculateParisSolarDaylight({
    month: 6,
    day: 21,
    hourLocal: 13.85,
    windowOrientationDeg: 180, // South glazing
  });
  assert.ok(summerNoonSouth.solar.elevation_deg > 63.5 && summerNoonSouth.solar.elevation_deg < 65.5);
  assert.ok(summerNoonSouth.solar.azimuth_deg > 170 && summerNoonSouth.solar.azimuth_deg < 190);
  assert.equal(summerNoonSouth.solar.azimuth_compass, 'S');
  assert.equal(summerNoonSouth.window_analysis.direct_sun_enters_window, true);
  assert.equal(summerNoonSouth.datetime.utc_offset_hours, 2);

  // Same moment on a North-facing window (0°): indirect sky only
  const summerNoonNorth = calculateParisSolarDaylight({
    month: 6,
    day: 21,
    hourLocal: 13.85,
    windowOrientationDeg: 0,
  });
  assert.equal(summerNoonNorth.window_analysis.direct_sun_enters_window, false);
  assert.equal(summerNoonNorth.solar.daylight_phase, 'diffused_daylight');

  // Winter solstice (Dec 21) near Paris solar noon (~12:51 CET): elevation ~17.6°
  const winterNoonSouth = calculateParisSolarDaylight({
    month: 12,
    day: 21,
    hourLocal: 12.85,
    windowOrientationDeg: 180,
  });
  assert.ok(winterNoonSouth.solar.elevation_deg > 16.5 && winterNoonSouth.solar.elevation_deg < 18.8);
  assert.equal(winterNoonSouth.datetime.utc_offset_hours, 1);
  assert.equal(winterNoonSouth.window_analysis.direct_sun_enters_window, true);
  // Winter sun is much lower -> deeper beam penetration than summer noon
  assert.ok(
    winterNoonSouth.window_analysis.estimated_beam_penetration_m >
      summerNoonSouth.window_analysis.estimated_beam_penetration_m
  );

  // Midnight in December -> night, sun below horizon
  const midnight = calculateParisSolarDaylight({ month: 12, day: 21, hourLocal: 0, windowOrientationDeg: 180 });
  assert.equal(midnight.solar.sun_above_horizon, false);
  assert.equal(midnight.solar.daylight_phase, 'night');
  assert.equal(midnight.window_analysis.direct_sun_enters_window, false);
});

test('renderLightingDiagramSvg renders optional Solar Azimuth Arrow & Photometrics Lux/T-Stop box as strictly valid XML', () => {
  const basicSvg = renderLightingDiagramSvg({ spaceId: 'studio-1' });
  assertWellFormedSvgXml(basicSvg);
  assert.ok(!basicSvg.includes('PHOTOMETRICS · LUX / T-STOP'));
  assert.ok(!basicSvg.includes('solar-azimuth-indicator'));

  const enrichedSvg = renderLightingDiagramSvg({
    spaceId: 'studio-2',
    title: 'Editorial <Sun & Lux> Plan',
    photometrics: {
      fixtureId: 'aputure-600d-pro',
      distanceM: 2,
      modifierLossStops: 1.5,
      iso: 400,
      shutterDenom: 50,
      fillFixtureId: 'aputure-amaran-300c',
      fillDistanceM: 2.5,
      fillModifierLossStops: 1.5,
    },
    solar: {
      month: 6,
      hourLocal: 14,
      windowOrientationDeg: 180,
    },
  });

  assertWellFormedSvgXml(enrichedSvg);
  assert.ok(enrichedSvg.includes('PHOTOMETRICS · LUX / T-STOP'));
  assert.ok(enrichedSvg.includes('Key:Fill'));
  assert.ok(enrichedSvg.includes('solar-azimuth-indicator'));
  assert.ok(enrichedSvg.includes('SOLAR DAYLIGHT · PARIS 48.91°N'));
  assert.ok(enrichedSvg.includes('Editorial &lt;Sun &amp; Lux&gt; Plan'));
});

/**
 * Annodine Studio Optics, Shooting Distance, Photometrics (Lux / F-T Stop / Key-to-Fill),
 * Paris / Saint-Ouen Solar Daylight Simulator, 16A/32A Electrical Load Calculator,
 * and Clean-Room Vector Floorplan SVG Generator.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import { getEquipmentById, getSpaceById } from '../data/catalog.mjs';
import {
  ValidationError,
  assertIntInRange,
  assertNumberInRange,
  escapeXml,
  roundTo,
} from '../utils/format.mjs';

/** Verified IGN geographic coordinates for Annodine Studio (6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine). */
export const PARIS_SAINT_OUEN_COORDS = Object.freeze({
  location: 'Annodine Studio — 6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine, France',
  latitude_deg: 48.906321,
  longitude_deg: 2.344833,
  source: 'IGN',
});

/** Typical optical transmission losses (in stops) for common studio lighting modifiers. */
export const MODIFIER_LOSS_PRESETS = Object.freeze({
  bare: Object.freeze({ id: 'bare', label: 'Bare / Open Face', loss_stops: 0.0 }),
  beauty_dish: Object.freeze({ id: 'beauty_dish', label: 'Beauty Dish (White/Silver)', loss_stops: 0.7 }),
  umbrella_bounce: Object.freeze({ id: 'umbrella_bounce', label: 'Parabolic Umbrella / Bounce', loss_stops: 1.0 }),
  single_silk: Object.freeze({ id: 'single_silk', label: '1-Stop Silk / Diffuser (Skyline)', loss_stops: 1.0 }),
  octabox_softbox: Object.freeze({ id: 'octabox_softbox', label: 'Octabox / Softbox (Single Diff)', loss_stops: 1.5 }),
  double_diff_softbox: Object.freeze({ id: 'double_diff_softbox', label: 'Softbox + Inner Baffle + Grid', loss_stops: 2.2 }),
});

/** Standard incident light-meter calibration constant (ISO 2720 flat-receptor / cinema standard). */
export const INCIDENT_METER_CONSTANT_C = 250;

/** 7 real camera sensors (dimensions in mm). */
export const CAMERA_SENSORS = Object.freeze({
  full_frame: Object.freeze({
    id: 'full_frame',
    label: '35mm Full Frame (36.0 × 24.0 mm)',
    widthMm: 36.0,
    heightMm: 24.0,
    cropFactor: 1.0,
  }),
  medium_format_gfx: Object.freeze({
    id: 'medium_format_gfx',
    label: 'Medium Format Fujifilm GFX (43.8 × 32.9 mm)',
    widthMm: 43.8,
    heightMm: 32.9,
    cropFactor: 0.79,
  }),
  medium_format_hasselblad: Object.freeze({
    id: 'medium_format_hasselblad',
    label: 'Medium Format Hasselblad X2D / 907X (43.8 × 32.9 mm)',
    widthMm: 43.8,
    heightMm: 32.9,
    cropFactor: 0.79,
  }),
  aps_c_15: Object.freeze({
    id: 'aps_c_15',
    label: 'APS-C 1.5× Sony / Nikon / Fuji (23.5 × 15.6 mm)',
    widthMm: 23.5,
    heightMm: 15.6,
    cropFactor: 1.53,
  }),
  aps_c_canon_16: Object.freeze({
    id: 'aps_c_canon_16',
    label: 'APS-C 1.6× Canon (22.3 × 14.9 mm)',
    widthMm: 22.3,
    heightMm: 14.9,
    cropFactor: 1.61,
  }),
  super35: Object.freeze({
    id: 'super35',
    label: 'Cinema Super 35 (24.89 × 18.66 mm)',
    widthMm: 24.89,
    heightMm: 18.66,
    cropFactor: 1.39,
  }),
  mft: Object.freeze({
    id: 'mft',
    label: 'Micro Four Thirds (17.3 × 13.0 mm)',
    widthMm: 17.3,
    heightMm: 13.0,
    cropFactor: 2.0,
  }),
});

/** 6 real studio subject presets (dimensions in meters). */
export const SUBJECT_PRESETS = Object.freeze({
  headshot: Object.freeze({
    id: 'headshot',
    label_fr: 'Portrait / Headshot',
    label_en: 'Headshot / Close Portrait',
    frameWidthM: 0.55,
    frameHeightM: 0.75,
    subjectHeightM: 1.75,
    modifierOverheadM: 0.65,
    defaultBackdropClearanceM: 2.0,
    defaultOrientation: 'portrait',
  }),
  half_body: Object.freeze({
    id: 'half_body',
    label_fr: 'Plan Américain / Mi-Corps',
    label_en: 'Half-Body / Three-Quarter',
    frameWidthM: 0.95,
    frameHeightM: 1.2,
    subjectHeightM: 1.78,
    modifierOverheadM: 0.85,
    defaultBackdropClearanceM: 2.2,
    defaultOrientation: 'portrait',
  }),
  full_body: Object.freeze({
    id: 'full_body',
    label_fr: 'Mode En Pied (Full Body)',
    label_en: 'Full-Body Fashion / Lookbook',
    frameWidthM: 1.6,
    frameHeightM: 2.25,
    subjectHeightM: 1.85,
    modifierOverheadM: 1.1,
    defaultBackdropClearanceM: 2.5,
    defaultOrientation: 'portrait',
  }),
  group_5: Object.freeze({
    id: 'group_5',
    label_fr: 'Groupe (5 personnes)',
    label_en: 'Group Shot (5 People)',
    frameWidthM: 3.4,
    frameHeightM: 2.3,
    subjectHeightM: 1.85,
    modifierOverheadM: 1.25,
    defaultBackdropClearanceM: 3.0,
    defaultOrientation: 'landscape',
  }),
  furniture_sofa: Object.freeze({
    id: 'furniture_sofa',
    label_fr: 'Mobilier / Canapé / Décor',
    label_en: 'Furniture / Sofa / Interior Set',
    frameWidthM: 3.2,
    frameHeightM: 2.2,
    subjectHeightM: 1.2,
    modifierOverheadM: 1.4,
    defaultBackdropClearanceM: 3.0,
    defaultOrientation: 'landscape',
  }),
  packshot_tabletop: Object.freeze({
    id: 'packshot_tabletop',
    label_fr: 'Packshot / Nature Morte Table',
    label_en: 'Tabletop Packshot / Still Life',
    frameWidthM: 0.6,
    frameHeightM: 0.45,
    subjectHeightM: 1.2,
    modifierOverheadM: 0.9,
    defaultBackdropClearanceM: 1.5,
    defaultOrientation: 'landscape',
  }),
});

/**
 * Published technical specifications of Annodine Studio's 9 flagship lighting fixtures,
 * linked directly to verified pricing in data/catalog.mjs.
 */
const RAW_LIGHTING_FIXTURES = [
  {
    id: 'profoto-pro-d3',
    display_name: 'Profoto Pro-D3 · 1250 Ws ?',
    category: 'strobe',
    power_type: 'AC 100–240V',
    output_rating: '1250 Ws',
    energy_ws: 1250,
    rated_output_watts: null,
    modeling_led_watts: 56,
    continuous_ac_watts: 350,
    peak_ac_watts: 1600,
    power_factor: 0.95,
    cri: 95,
    tlci: 95,
    cct_kelvin: '5600 K',
    weight_kg: 4.0,
    mount: 'Profoto',
    lux_at_1m: null,
    guide_number_iso100_m: 64.0,
    photometric_basis: 'Flash requires an incident reading in lx.s',
    notes: 'Industrial-grade 1250Ws monolight; fast recycle, brief high-current recycle spikes.',
  },
  {
    id: 'profoto-b3',
    display_name: 'Profoto B3 · 750 Ws ?',
    category: 'strobe',
    power_type: 'Battery Li-Ion (0W AC on set)',
    output_rating: '750 Ws',
    energy_ws: 750,
    rated_output_watts: null,
    modeling_led_watts: 40,
    continuous_ac_watts: 0,
    peak_ac_watts: 0,
    charger_ac_watts: 90,
    power_factor: 0.95,
    cri: 95,
    tlci: 95,
    cct_kelvin: '5600 K',
    weight_kg: 3.6,
    mount: 'Profoto',
    lux_at_1m: null,
    guide_number_iso100_m: 49.6,
    photometric_basis: 'Flash requires an incident reading in lx.s',
    notes: 'Cordless 750Ws battery flash; zero AC load during shooting.',
  },
  {
    id: 'godox-ad600-pro',
    display_name: 'Godox AD600 Pro',
    category: 'strobe',
    power_type: 'Battery Li-Ion (0W AC on set)',
    output_rating: '600 Ws',
    energy_ws: 600,
    rated_output_watts: null,
    modeling_led_watts: 38,
    continuous_ac_watts: 0,
    peak_ac_watts: 0,
    charger_ac_watts: 95,
    power_factor: 0.95,
    cri: 93,
    tlci: 93,
    cct_kelvin: '5600 K (±75 K)',
    weight_kg: 3.0,
    mount: 'Bowens',
    lux_at_1m: null,
    guide_number_iso100_m: 44.3,
    photometric_basis: 'Flash requires an incident reading in lx.s',
    notes: 'Included free with studio booking; versatile cordless 600Ws strobe.',
  },
  {
    id: 'godox-qt600iii',
    display_name: 'Godox QT600III',
    category: 'strobe',
    power_type: 'AC 200–240V',
    output_rating: '600 Ws',
    energy_ws: 600,
    rated_output_watts: null,
    modeling_led_watts: 40,
    continuous_ac_watts: 200,
    peak_ac_watts: 900,
    power_factor: 0.9,
    cri: 93,
    tlci: 93,
    cct_kelvin: '5600 K',
    weight_kg: 3.3,
    mount: 'Bowens',
    lux_at_1m: null,
    guide_number_iso100_m: 44.3,
    photometric_basis: 'Flash requires an incident reading in lx.s',
    notes: 'Included free with studio booking; high-speed AC studio strobe.',
  },
  {
    id: 'aputure-600d-pro',
    display_name: 'Aputure LS 600d Pro',
    category: 'continuous_led',
    power_type: 'AC 100–240V / Dual V-Mount',
    output_rating: '600 W COB Daylight',
    energy_ws: null,
    rated_output_watts: 600,
    modeling_led_watts: null,
    continuous_ac_watts: 720,
    peak_ac_watts: 720,
    power_factor: 0.95,
    cri: 96,
    tlci: 96,
    cct_kelvin: '5600 K',
    weight_kg: 4.64,
    mount: 'Bowens',
    lux_at_1m: 22150,
    guide_number_iso100_m: null,
    photometric_basis: 'Aputure LS 600d Pro bare @ 1m (5600K)',
    notes: 'High-output 600W daylight COB (720W max AC draw); weather-resistant head.',
  },
  {
    id: 'nanlite-forza-500b-ii',
    display_name: 'Nanlite Forza 500B II',
    category: 'continuous_led',
    power_type: 'AC 100–240V / Dual V-Mount',
    output_rating: '500 W Bi-Color COB',
    energy_ws: null,
    rated_output_watts: 500,
    modeling_led_watts: null,
    continuous_ac_watts: 580,
    peak_ac_watts: 580,
    power_factor: 0.95,
    cri: 96,
    tlci: 97,
    cct_kelvin: '2700 K–6500 K',
    weight_kg: 4.3,
    mount: 'Bowens',
    lux_at_1m: 22550,
    guide_number_iso100_m: null,
    photometric_basis: 'Reseller reference, light only @ 1m (5600K)',
    notes: 'Bi-color 500W COB with G/M shift adjustment and quiet fan control.',
  },
  {
    id: 'aputure-amaran-300c',
    display_name: 'Amaran 300c',
    category: 'continuous_led',
    power_type: 'AC 100–240V / 48V DC',
    output_rating: '300 W RGBWW COB',
    energy_ws: null,
    rated_output_watts: 300,
    modeling_led_watts: null,
    continuous_ac_watts: 360,
    peak_ac_watts: 360,
    power_factor: 0.92,
    cri: 95,
    tlci: 95,
    cct_kelvin: '2500 K–7500 K (RGBWW)',
    weight_kg: 2.63,
    mount: 'Bowens',
    lux_at_1m: 9370,
    guide_number_iso100_m: null,
    photometric_basis: 'Manufacturer bare COB @ 1m (5600K)',
    notes: 'Included free with studio booking; full-color RGBWW 300W COB.',
  },
  {
    id: 'aputure-amaran-200x-s',
    display_name: 'Amaran 200x S',
    category: 'continuous_led',
    power_type: 'AC 100–240V / 48V DC',
    output_rating: '200 W Bi-Color COB',
    energy_ws: null,
    rated_output_watts: 200,
    modeling_led_watts: null,
    continuous_ac_watts: 230,
    peak_ac_watts: 230,
    power_factor: 0.92,
    cri: 95,
    tlci: 98,
    cct_kelvin: '2700 K–6500 K',
    weight_kg: 1.56,
    mount: 'Bowens',
    lux_at_1m: 6400,
    guide_number_iso100_m: null,
    photometric_basis: 'Manufacturer bare COB @ 1m (5600K)',
    notes: 'Included free with studio booking; high-SSI bi-color compact COB.',
  },
  {
    id: 'nanlite-mixpanel-150w',
    display_name: 'Nanlite MixPanel 150W',
    category: 'continuous_led',
    power_type: 'AC 100–240V / V-Mount',
    output_rating: '150 W RGBWW Panel',
    energy_ws: null,
    rated_output_watts: 150,
    modeling_led_watts: null,
    continuous_ac_watts: 150,
    peak_ac_watts: 150,
    power_factor: 0.92,
    cri: 98,
    tlci: 95,
    cct_kelvin: '2700 K–7500 K (RGBWW)',
    weight_kg: 4.0,
    mount: 'Yoke / Baby Pin',
    lux_at_1m: 11320,
    guide_number_iso100_m: null,
    photometric_basis: 'Unverified reference hard LED panel mode @ 1m (5600K)',
    notes: 'Switchable hard/soft RGBWW LED panel for color washes and soft key/fill.',
  },
];

export const LIGHTING_FIXTURES = Object.freeze(
  RAW_LIGHTING_FIXTURES.map((spec) => {
    const catalogItem = getEquipmentById(spec.id);
    return Object.freeze({
      ...spec,
      catalog_name: catalogItem ? catalogItem.name : spec.display_name,
      price_eur_ht_day: catalogItem ? catalogItem.price_eur_ht_day : 0,
      price_cents_ht_day: catalogItem ? catalogItem.price_cents_ht_day : 0,
      included_free_with_studio: catalogItem ? catalogItem.included_free_with_studio : false,
    });
  })
);

const FIXTURE_MAP = new Map(LIGHTING_FIXTURES.map((f) => [f.id, f]));

/**
 * Compute horizontal, vertical, and diagonal FOV in radians using exact optical trigonometry:
 * FOV = 2 * atan(sensor_dimension / (2 * focal_length)).
 */
function computeOpticalFov(sensor, focalLengthMm, orientation) {
  const activeWidthMm = orientation === 'portrait' ? sensor.heightMm : sensor.widthMm;
  const activeHeightMm = orientation === 'portrait' ? sensor.widthMm : sensor.heightMm;
  const diagMm = Math.hypot(activeWidthMm, activeHeightMm);

  const fovHorizontalRad = 2 * Math.atan(activeWidthMm / (2 * focalLengthMm));
  const fovVerticalRad = 2 * Math.atan(activeHeightMm / (2 * focalLengthMm));
  const fovDiagonalRad = 2 * Math.atan(diagMm / (2 * focalLengthMm));

  return {
    activeWidthMm,
    activeHeightMm,
    fovHorizontalRad,
    fovVerticalRad,
    fovDiagonalRad,
    fovHorizontalDeg: (fovHorizontalRad * 180) / Math.PI,
    fovVerticalDeg: (fovVerticalRad * 180) / Math.PI,
    fovDiagonalDeg: (fovDiagonalRad * 180) / Math.PI,
  };
}

/**
 * 1. Calculate required shooting distance, studio footprint, ceiling height,
 * and automatic Annodine Studio space recommendation.
 * @param {object} [input]
 */
export function calculateStudioFootprint(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Optics input must be an object.');
  }

  const sensorId = input.sensorId ?? 'full_frame';
  const sensor = CAMERA_SENSORS[sensorId];
  if (!sensor) {
    throw new ValidationError(`Unknown sensorId "${sensorId}".`, 'sensorId');
  }

  const focalLengthMm = assertNumberInRange(input.focalLengthMm ?? 85, 'focalLengthMm', 10, 400);

  const subjectType = input.subjectType ?? 'full_body';
  const preset = SUBJECT_PRESETS[subjectType];
  if (!preset) {
    throw new ValidationError(`Unknown subjectType "${subjectType}".`, 'subjectType');
  }

  const orientation = input.orientation ?? preset.defaultOrientation;
  if (orientation !== 'portrait' && orientation !== 'landscape') {
    throw new ValidationError('Field "orientation" must be "portrait" or "landscape".', 'orientation');
  }

  const subjectToBackdropM = assertNumberInRange(
    input.subjectToBackdropM ?? preset.defaultBackdropClearanceM,
    'subjectToBackdropM',
    0.5,
    12.0
  );
  const operatorMarginM = assertNumberInRange(input.operatorMarginM ?? 2.0, 'operatorMarginM', 1.0, 6.0);
  const framingMarginRatio = assertNumberInRange(input.framingMarginRatio ?? 1.15, 'framingMarginRatio', 1.0, 1.5);
  const useOverheadBoom = Boolean(input.useOverheadBoom);

  const fov = computeOpticalFov(sensor, focalLengthMm, orientation);

  const targetFrameWidthM = preset.frameWidthM * framingMarginRatio;
  const targetFrameHeightM = preset.frameHeightM * framingMarginRatio;

  const distForWidthM = targetFrameWidthM / (2 * Math.tan(fov.fovHorizontalRad / 2));
  const distForHeightM = targetFrameHeightM / (2 * Math.tan(fov.fovVerticalRad / 2));
  const cameraToSubjectM = Math.max(distForWidthM, distForHeightM);
  const limitingAxis = distForHeightM >= distForWidthM ? 'vertical' : 'horizontal';

  const cameraToBackdropM = cameraToSubjectM + subjectToBackdropM;
  const visibleBackdropWidthM = 2 * cameraToBackdropM * Math.tan(fov.fovHorizontalRad / 2);
  const visibleBackdropHeightM = 2 * cameraToBackdropM * Math.tan(fov.fovVerticalRad / 2);

  const requiredDepthM = subjectToBackdropM + cameraToSubjectM + operatorMarginM;
  const requiredWidthM = Math.max(visibleBackdropWidthM + 2.0, targetFrameWidthM + 3.0);
  const requiredCeilingM = preset.subjectHeightM + preset.modifierOverheadM + (useOverheadBoom ? 0.45 : 0);

  // Recommend Annodine Studio space using verified More Architecture & Design floorplans
  const studio1 = getSpaceById('studio-1');
  const studio2 = getSpaceById('studio-2');
  const dual = getSpaceById('dual-studios');

  const studio1DepthM = studio1.shooting_depth_m ?? studio1.estimated_shooting_depth_m;
  const studio1WidthM = studio1.width_m ?? studio1.estimated_width_m;
  const studio2MainDepthM = studio2.main_stage_depth_m ?? studio2.shooting_depth_m ?? studio2.estimated_shooting_depth_m;
  const studio2AlcoveDepthM = studio2.alcove_axis_depth_m ?? studio2.shooting_depth_m ?? studio2.estimated_shooting_depth_m;
  const studio2WidthM = studio2.width_m ?? studio2.estimated_width_m;

  let recommendedSpace = studio1;
  let rationale = '';

  const fitsStudio1DepthWidth =
    requiredDepthM <= studio1DepthM && requiredWidthM <= studio1WidthM;
  const fitsStudio2MainStage =
    requiredDepthM <= studio2MainDepthM && requiredWidthM <= studio2WidthM;
  const fitsStudio2DepthWidth =
    requiredDepthM <= studio2AlcoveDepthM && requiredWidthM <= studio2WidthM;

  if (fitsStudio1DepthWidth && requiredCeilingM <= studio1.ceiling_height_m) {
    recommendedSpace = studio1;
    rationale =
      'Studio 1 (Atelier C — 12.675 m × 6.475 m, 77.83 m² plan / 90 m² commercial, H 3.60 m, 2.06 m double doors) fits shooting depth, width, and offers the highest ceiling height (3.60 m) for overhead modifiers.';
  } else if (fitsStudio2DepthWidth) {
    recommendedSpace = studio2;
    const usesAlcoveAxis = !fitsStudio2MainStage;
    if (requiredCeilingM > studio2.ceiling_height_m) {
      rationale =
        'Studio 2 (Atelier E — 8.645 m × 8.00 m ground stage, 8.645 × 5.385 m column-free, 11.465 m alcove axis, 151 m² total) provides the extra set width required; note ceiling height is 3.40 m (tight for overhead boom — consider Studio 1 3.60 m or Dual Studios).';
    } else if (usesAlcoveAxis) {
      rationale =
        'Studio 2 (Atelier E — 151 m², H 3.40 m, 5.50 m courtyard glazing) accommodates this set width (8.00 m) using the full 11.465 m alcove shooting axis (ground stage 8.645 × 8.00 m).';
    } else {
      rationale =
        'Studio 2 (Atelier E — 8.645 m × 8.00 m ground stage, 8.645 × 5.385 m column-free, 151 m² total, H 3.40 m) provides the extra set width (8.00 m) required beyond Studio 1 (6.475 m).';
    }
  } else {
    recommendedSpace = dual;
    rationale =
      'Exceeds verified single-stage dimensions (Studio 1 Atelier C: 12.675 × 6.475 m; Studio 2 Atelier E: 8.645 × 8.00 m main stage / 11.465 m alcove axis). Two rooms do not form one optical axis — adjust focal length or split sets across Dual Studios.';
  }

  const ceilingClearanceWarning = requiredCeilingM > recommendedSpace.ceiling_height_m;
  let backdropRecommendation = 'Fond Papier BD 2.75 m × 11 m';
  if (visibleBackdropWidthM > 3.0) {
    backdropRecommendation = 'Set large / mur complet ou fond 3 m × 6 m avec recadrage (largeur visible > 3 m)';
  } else if (visibleBackdropWidthM > 2.55) {
    backdropRecommendation = 'Fond Texturé Toile 3 m × 6 m (ou 2.75 m avec recadrage serré)';
  }

  const stageDimensionsM =
    recommendedSpace.id === 'studio-1'
      ? {
          depth_m: studio1DepthM,
          width_m: studio1WidthM,
          double_door_width_m: studio1.double_door_width_m,
        }
      : recommendedSpace.id === 'studio-2'
        ? {
            main_stage_depth_m: studio2MainDepthM,
            main_stage_width_m: studio2WidthM,
            clear_span_depth_m: studio2.clear_span_depth_m,
            clear_span_width_m: studio2.clear_span_width_m,
            alcove_axis_depth_m: studio2AlcoveDepthM,
            courtyard_glazing_width_m: studio2.courtyard_glazing_width_m,
          }
        : null;

  return {
    input: {
      sensorId,
      sensorLabel: sensor.label,
      focalLengthMm,
      orientation,
      subjectType,
      subjectLabel: preset.label_en,
      subjectToBackdropM,
      operatorMarginM,
      framingMarginRatio,
      useOverheadBoom,
    },
    optics: {
      active_sensor_width_mm: fov.activeWidthMm,
      active_sensor_height_mm: fov.activeHeightMm,
      fov_horizontal_deg: roundTo(fov.fovHorizontalDeg, 2),
      fov_vertical_deg: roundTo(fov.fovVerticalDeg, 2),
      fov_diagonal_deg: roundTo(fov.fovDiagonalDeg, 2),
      limiting_axis: limitingAxis,
    },
    distances_m: {
      camera_to_subject_m: roundTo(cameraToSubjectM, 2),
      subject_to_backdrop_m: roundTo(subjectToBackdropM, 2),
      camera_to_backdrop_m: roundTo(cameraToBackdropM, 2),
      operator_margin_m: roundTo(operatorMarginM, 2),
      required_studio_depth_m: roundTo(requiredDepthM, 2),
      required_studio_width_m: roundTo(requiredWidthM, 2),
      required_ceiling_height_m: roundTo(requiredCeilingM, 2),
      visible_backdrop_width_m: roundTo(visibleBackdropWidthM, 2),
      visible_backdrop_height_m: roundTo(visibleBackdropHeightM, 2),
    },
    backdrop_recommendation: backdropRecommendation,
    recommendation: {
      space_id: recommendedSpace.id,
      architectural_ref: recommendedSpace.architectural_ref ?? null,
      single_room_candidate: recommendedSpace.id !== 'dual-studios' && !ceilingClearanceWarning,
      dimensions_estimated: Boolean(recommendedSpace.dimensions_estimated),
      dimensions_source: recommendedSpace.dimensions_source ?? null,
      space_name: recommendedSpace.name_fr,
      area_m2: recommendedSpace.area_m2,
      plan_area_m2: recommendedSpace.plan_net_area_m2 ?? recommendedSpace.total_plan_area_m2 ?? null,
      stage_dimensions_m: stageDimensionsM,
      ceiling_height_m: recommendedSpace.ceiling_height_m,
      ceiling_clearance_warning: ceilingClearanceWarning,
      rationale,
      fits_studio_1: fitsStudio1DepthWidth,
      fits_studio_2: fitsStudio2DepthWidth,
      fits_studio_2_main_stage: fitsStudio2MainStage,
    },
  };
}

/**
 * 2. Compare flagship Annodine Studio lighting fixtures and compute 230V 16A/32A electrical load.
 * Formula: Amps = Watts / (Voltage * PowerFactor).
 * @param {object} [input]
 */
export function compareLightingAndPower(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Lighting power input must be an object.');
  }

  const voltage = assertNumberInRange(input.voltage ?? 230, 'voltage', 100, 250);
  const circuitBreakerAmps = assertNumberInRange(input.circuitBreakerAmps ?? 16, 'circuitBreakerAmps', 10, 63);
  const extraLoadWatts = assertNumberInRange(input.extraLoadWatts ?? 0, 'extraLoadWatts', 0, 20000);
  const days = assertIntInRange(input.days ?? 1, 'days', 1, 30);

  const rawFixtures = input.fixtures;
  const selectedLines = [];

  if (rawFixtures !== undefined && rawFixtures !== null) {
    if (!Array.isArray(rawFixtures)) {
      throw new ValidationError('Field "fixtures" must be an array.', 'fixtures');
    }
    for (let i = 0; i < rawFixtures.length; i += 1) {
      const entry = rawFixtures[i];
      let id;
      let qty = 1;
      let dimmerPercent = 100;
      let onAcPower = true;

      if (typeof entry === 'string') {
        id = entry;
      } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        id = entry.id;
        qty = entry.qty ?? entry.quantity ?? 1;
        dimmerPercent = entry.dimmerPercent ?? 100;
        onAcPower = entry.onAcPower ?? true;
      } else {
        throw new ValidationError(`Invalid fixture entry at index ${i}.`, 'fixtures');
      }

      const spec = FIXTURE_MAP.get(id);
      if (!spec) {
        throw new ValidationError(`Unknown lighting fixture ID "${id}".`, 'fixtures');
      }
      assertIntInRange(qty, `fixtures[${i}].qty`, 1, 20);
      assertNumberInRange(dimmerPercent, `fixtures[${i}].dimmerPercent`, 0, 100);
      if (typeof onAcPower !== 'boolean') {
        throw new ValidationError(`Field "fixtures[${i}].onAcPower" must be a boolean.`, 'fixtures');
      }

      if(!onAcPower && spec.continuous_ac_watts>0 && !spec.power_type.includes('/')) throw new ValidationError('This fixture requires mains power.','fixtures');
      const scale = spec.category === 'continuous_led' ? dimmerPercent / 100 : 1;
      const continuousWatts = onAcPower ? spec.continuous_ac_watts * scale * qty : 0;
      const peakWatts = onAcPower ? spec.peak_ac_watts * scale * qty : 0;
      const continuousAmps = continuousWatts / (voltage * spec.power_factor);
      const peakAmps = peakWatts / (voltage * spec.power_factor);
      const rentalCentsHt = spec.price_cents_ht_day * qty * days;

      selectedLines.push({
        id: spec.id,
        display_name: spec.display_name,
        category: spec.category,
        qty,
        dimmer_percent: dimmerPercent,
        on_ac_power: onAcPower,
        power_factor: spec.power_factor,
        continuous_watts: roundTo(continuousWatts, 1),
        peak_watts: roundTo(peakWatts, 1),
        continuous_amps: roundTo(continuousAmps, 2),
        peak_amps: roundTo(peakAmps, 2),
        included_free_with_studio: spec.included_free_with_studio,
        unit_eur_ht_day: spec.price_eur_ht_day,
        rental_cents_ht: rentalCentsHt,
      });
    }
  }

  const extraLoadPf = 0.95;
  const extraLoadAmps = extraLoadWatts / (voltage * extraLoadPf);

  const totalContinuousWatts =
    selectedLines.reduce((acc, l) => acc + l.continuous_watts, 0) + extraLoadWatts;
  const totalPeakWatts =
    selectedLines.reduce((acc, l) => acc + l.peak_watts, 0) + extraLoadWatts;
  const totalContinuousAmps =
    selectedLines.reduce((acc, l) => acc + l.continuous_amps, 0) + extraLoadAmps;
  const totalPeakAmps =
    selectedLines.reduce((acc, l) => acc + l.peak_amps, 0) + extraLoadAmps;
  const totalRentalCentsHt = selectedLines.reduce((acc, l) => acc + l.rental_cents_ht, 0);

  // Standard French 16A / 230V thresholds (or scaled if custom circuitBreakerAmps)
  const breakerMaxWatts = Math.round(voltage * circuitBreakerAmps); // 3680W for 230V x 16A
  const safeContinuousWatts = circuitBreakerAmps === 16 && voltage === 230 ? 3000 : Math.round(breakerMaxWatts * 0.8);
  const safeContinuousAmps = roundTo(safeContinuousWatts / voltage, 2);

  let loadStatus = 'safe_single_16a';
  let alertLevel = 'ok';
  const warnings = [];

  if (totalContinuousWatts > breakerMaxWatts || totalContinuousAmps > circuitBreakerAmps) {
    loadStatus = 'overload_16a';
    alertLevel = 'critical';
    const neededCircuits = Math.max(
      2,
      Math.ceil(Math.max(totalContinuousWatts / safeContinuousWatts, totalContinuousAmps / safeContinuousAmps))
    );
    warnings.push(
      `SURCHARGE LIGNE ${circuitBreakerAmps}A (${roundTo(totalContinuousWatts, 0)} W / ${roundTo(totalContinuousAmps, 2)} A > ${breakerMaxWatts} W / ${circuitBreakerAmps} A max). Répartir impérativement sur au moins ${neededCircuits} circuits 16A indépendants ou confirmer une alimentation 32A ([À confirmer sur site]).`
    );
  } else if (totalContinuousWatts > safeContinuousWatts || totalContinuousAmps > safeContinuousAmps) {
    loadStatus = 'caution_near_16a';
    alertLevel = 'warning';
    warnings.push(
      `Proche de la limite thermique d'une ligne ${circuitBreakerAmps}A (${roundTo(totalContinuousWatts, 0)} W / ${roundTo(totalContinuousAmps, 2)} A > ${safeContinuousWatts} W continu sécurisé). Recommandation : séparer sur 2 lignes 16A distinctes.`
    );
  }

  if (totalPeakWatts > breakerMaxWatts || totalPeakAmps > circuitBreakerAmps) {
    if(alertLevel==='ok')alertLevel='warning';
    warnings.push(
      `Pic d'appel de courant recyclage flash estimé à ${roundTo(totalPeakWatts, 0)} W (${roundTo(totalPeakAmps, 2)} A) : répartir les générateurs/monoblocs AC sur des circuits distincts pour éviter le déclenchement du disjoncteur.`
    );
  }

  const recommended16aCircuits = Math.max(1,Math.ceil(Math.max(totalContinuousWatts/Math.min(voltage*16*.82,3000),totalContinuousAmps/Math.min(13.12,3000/voltage))));
  if (circuitBreakerAmps!==16) loadStatus=loadStatus.replace('16a',circuitBreakerAmps+'a');

  const comparisonList =
    selectedLines.length > 0 && !input.compareAll
      ? selectedLines.map((l) => FIXTURE_MAP.get(l.id))
      : LIGHTING_FIXTURES;

  return {
    electrical: {
      formula: 'Amps = Watts / (Voltage * PowerFactor)',
      voltage_v: voltage,
      circuit_breaker_amps: circuitBreakerAmps,
      safe_continuous_watts: safeContinuousWatts,
      breaker_max_watts: breakerMaxWatts,
      extra_load_watts: extraLoadWatts,
      total_continuous_watts: roundTo(totalContinuousWatts, 1),
      total_peak_watts: roundTo(totalPeakWatts, 1),
      total_continuous_amps: roundTo(totalContinuousAmps, 2),
      total_peak_amps: roundTo(totalPeakAmps, 2),
      status: loadStatus,
      alert_level: alertLevel,
      exceeds_single_16a_safe: recommended16aCircuits>1,
      exceeds_single_16a_max: totalContinuousWatts>voltage*16 || totalContinuousAmps>16,
      peak_over_selected_breaker:totalPeakAmps>circuitBreakerAmps,
      recommended_16a_circuits: recommended16aCircuits,
      recommend_32a_confirmation: recommended16aCircuits >= 3,
      warnings,
    },
    rental_summary: {
      days,
      total_rental_cents_ht: totalRentalCentsHt,
      paid_fixture_lines: selectedLines.filter((l) => !l.included_free_with_studio).length,
      free_included_fixture_lines: selectedLines.filter((l) => l.included_free_with_studio).length,
    },
    selected_fixtures: selectedLines,
    comparison_table: comparisonList,
  };
}

const STANDARD_THIRD_STOPS = Object.freeze([
  0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.5, 2.8, 3.2, 3.5,
  4.0, 4.5, 5.0, 5.6, 6.3, 7.1, 8.0, 9.0, 10, 11, 13, 14, 16, 18, 20, 22,
  25, 29, 32, 36, 40, 45, 51, 57, 64, 72, 81, 90,
]);

function snapToNearestThirdStop(fStop) {
  if (!Number.isFinite(fStop) || fStop <= 0) return 0;
  let best = STANDARD_THIRD_STOPS[0];
  let bestDiff = Math.abs(Math.log2(fStop) - Math.log2(best));
  for (let i = 1; i < STANDARD_THIRD_STOPS.length; i += 1) {
    const candidate = STANDARD_THIRD_STOPS[i];
    const diff = Math.abs(Math.log2(fStop) - Math.log2(candidate));
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

function formatKeyFillRatioLabel(ratio) {
  const formatPart = (val) => {
    const r = roundTo(val, 1);
    return Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : String(r);
  };
  if (ratio >= 1) {
    return `${formatPart(ratio)}:1`;
  }
  return `1:${formatPart(1 / ratio)}`;
}

function classifyLightingMood(ratio) {
  const effective = ratio >= 1 ? ratio : 1 / ratio;
  if (effective < 1.5) {
    return {
      code: 'flat_high_key',
      label_fr: 'High-Key / Beauté Plate (~1:1)',
      label_en: 'Flat / High-Key Beauty (~1:1)',
    };
  }
  if (effective < 2.8) {
    return {
      code: 'soft_commercial',
      label_fr: 'Commercial Doux / E-Commerce (~2:1)',
      label_en: 'Soft Commercial / E-Commerce (~2:1)',
    };
  }
  if (effective < 5.6) {
    return {
      code: 'editorial_classic',
      label_fr: 'Éditorial / Portrait Classique (~4:1)',
      label_en: 'Editorial / Classic Portrait (~4:1)',
    };
  }
  if (effective < 11.3) {
    return {
      code: 'dramatic_sculpted',
      label_fr: 'Mode Dramatique / Sculpté (~8:1)',
      label_en: 'Dramatic / Sculpted Fashion (~8:1)',
    };
  }
  return {
    code: 'chiaroscuro_noir',
    label_fr: 'Clair-Obscur / Contraste Fort (>8:1)',
    label_en: 'Chiaroscuro / High-Contrast Noir (>8:1)',
  };
}

import { incident } from './incident.mjs';
export function calculatePhotometricsAndExposure(input={}) {
  if(!input || typeof input!=='object'||Array.isArray(input)) throw new ValidationError('Expected a photometry object.');
  return incident(input,{
    get:id=>FIXTURE_MAP.get(id),range:assertNumberInRange,
    fail:(message,k)=>{throw new ValidationError(message,k);},
    snap:snapToNearestThirdStop,round:roundTo,label:formatKeyFillRatioLabel,mood:classifyLightingMood
  });
}

const COMPASS_8 = Object.freeze(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);

function degToCompass(deg) {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_8[Math.round(normalized / 45) % 8];
}

function formatDecimalHour(hours) {
  const normalized = ((hours % 24) + 24) % 24;
  let hh = Math.floor(normalized);
  let mm = Math.round((normalized - hh) * 60);
  if (mm === 60) {
    hh = (hh + 1) % 24;
    mm = 0;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const parisClock = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hourCycle:'h23',hour:'2-digit'});
function parisOffset(year,month,day,hour) {
  const matches=[1,2].filter(offset=>Number(parisClock.format(Date.UTC(year,month-1,day,Math.floor(hour)-offset)))===Math.floor(hour));
  if(matches.length!==1)throw new ValidationError(matches.length?'Ambiguous time. Set utcOffsetHours (1 or 2).':'This local time does not exist in Europe/Paris.','hourLocal');
  return matches[0];
}

/**
 * 4. Paris / Saint-Ouen Solar Daylight Simulator (48.906321° N, 2.344833° E — IGN).
 * Uses public NOAA / Jean Meeus solar astronomy equations (zero external APIs).
 * Computes solar elevation°, solar azimuth°, sunrise/sunset/solar noon, and angle of incidence
 * on Studio 1 / Studio 2 glazing/windows.
 * @param {object} [input]
 */
export function calculateParisSolarDaylight(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Solar daylight input must be an object.');
  }

  const month = assertIntInRange(input.month ?? 6, 'month', 1, 12);
  const year = assertIntInRange(input.year ?? 2027, 'year', 1977, 2099);
  const maxDay = new Date(Date.UTC(year,month,0)).getUTCDate();
  const day = assertIntInRange(input.day ?? Math.min(21, maxDay), 'day', 1, maxDay);
  const hourLocal = assertNumberInRange(input.hourLocal ?? 12, 'hourLocal', 0, 24);
  if(hourLocal===24)throw new ValidationError('Use 00:00 on the next date.', 'hourLocal');
  const rawWindowOrientation = assertNumberInRange(
    input.windowOrientationDeg ?? 180,
    'windowOrientationDeg',
    0,
    360
  );
  const windowOrientationDeg = rawWindowOrientation % 360;
  const windowTiltDeg = assertNumberInRange(input.windowTiltDeg ?? 90, 'windowTiltDeg', 0, 90);

  const utcOffsetHours =
    input.utcOffsetHours !== undefined
      ? assertNumberInRange(input.utcOffsetHours, 'utcOffsetHours', -12, 14)
      : parisOffset(year,month,day,hourLocal);
  const noonOffset=input.utcOffsetHours===undefined?parisOffset(year,month,day,12):utcOffsetHours;

  const latDeg = PARIS_SAINT_OUEN_COORDS.latitude_deg;
  const lonDeg = PARIS_SAINT_OUEN_COORDS.longitude_deg;
  const latRad = (latDeg * Math.PI) / 180;

  const dayOfYear=1+(Date.UTC(year,month-1,day)-Date.UTC(year,0,1))/86400000;
  const yearDays=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
  const gammaAt=h=>2*Math.PI/yearDays*(dayOfYear-1+(h-12)/24);
  const gamma = gammaAt(hourLocal-utcOffsetHours);
  function sunAt(gamma) {
  // NOAA / Spencer Equation of Time (minutes) and Solar Declination (radians)
  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const declDeg = (declRad * 180) / Math.PI;

  return {eqTimeMin,declRad,declDeg};
  }
  const {eqTimeMin,declRad,declDeg}=sunAt(gamma);
  // True solar time and hour angle
  const timeOffsetMin = eqTimeMin + 4 * lonDeg - 60 * utcOffsetHours;
  const trueSolarTimeMin = hourLocal * 60 + timeOffsetMin;
  const hourAngleDeg = trueSolarTimeMin / 4 - 180;
  const hourAngleRad = (hourAngleDeg * Math.PI) / 180;

  // Solar elevation and zenith
  const sinElevation = Math.max(
    -1,
    Math.min(1, Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad))
  );
  const elevationRad = Math.asin(sinElevation);
  const elevationDeg = (elevationRad * 180) / Math.PI;
  const zenithDeg = 90 - elevationDeg;

  // Quadrant-safe solar azimuth clockwise from North (0°=N, 90°=E, 180°=S, 270°=W)
  const azX = Math.sin(hourAngleRad);
  const azY = Math.cos(hourAngleRad) * Math.sin(latRad) - Math.tan(declRad) * Math.cos(latRad);
  const azimuthDeg = (((Math.atan2(azX, azY) * 180) / Math.PI) + 180 + 360) % 360;

  // Sunrise, solar noon, sunset (atmospheric refraction zenith = 90.833°)
  const zenithSunriseRad = (90.833 * Math.PI) / 180;
  function event(direction){
    let ut=12+direction*6;
    for(let i=0;i<3;i++){
      const {eqTimeMin,declRad}=sunAt(gammaAt(ut));
      const cosH=(Math.cos(zenithSunriseRad)-Math.sin(latRad)*Math.sin(declRad))/(Math.cos(latRad)*Math.cos(declRad));
      ut=(720-4*lonDeg-eqTimeMin)/60+direction*Math.acos(cosH)*12/Math.PI;
    }
    return ut+noonOffset;
  }
  const sunriseLocal=event(-1),solarNoonLocal=event(0),sunsetLocal=event(1);
  const daylightHours=sunsetLocal-sunriseLocal;
  // Angle of incidence on studio window / verrière
  const azDiffDeg = ((azimuthDeg - windowOrientationDeg + 540) % 360) - 180;
  const azDiffRad = (azDiffDeg * Math.PI) / 180;
  const tiltRad = (windowTiltDeg * Math.PI) / 180;
  const cosIncidence = Math.max(
    -1,
    Math.min(1, Math.cos(elevationRad) * Math.sin(tiltRad) * Math.cos(azDiffRad) + Math.sin(elevationRad) * Math.cos(tiltRad))
  );
  const incidenceAngleDeg = (Math.acos(cosIncidence) * 180) / Math.PI;
  const sunAboveHorizon = elevationDeg > 0;
  const directSunEntersWindow = sunAboveHorizon && cosIncidence > 0.0001;

  const glazing=assertNumberInRange(input.windowTopM??3,'windowTopM',0.1,20);
  const beamPenetrationDepthM=!directSunEntersWindow?0:
    windowTiltDeg!==90 || elevationDeg<1 ? null : roundTo(glazing*Math.cos(azDiffRad)/Math.tan(elevationRad),2);

  let daylightPhase = 'diffused_daylight';
  let estimatedCctK = 6800;
  if (elevationDeg <= -6) {
    daylightPhase = 'night';
    estimatedCctK = null;
  } else if (elevationDeg <= 0) {
    daylightPhase = 'civil_twilight';
    estimatedCctK = 4500;
  } else if (elevationDeg <= 10) {
    daylightPhase = 'golden_hour';
    estimatedCctK = 3600;
  } else if (directSunEntersWindow) {
    daylightPhase = 'direct_sun';
    estimatedCctK = 5500;
  }

  let studioAdviceFr;
  let studioAdviceEn;
  if (daylightPhase === 'night' || daylightPhase === 'civil_twilight') {
    studioAdviceFr =
      'Soleil sous l’horizon : plateau en contrôle lumière artificielle total (Profoto / Aputure / Nanlite, zéro contamination lumière du jour).';
    studioAdviceEn =
      'Sun below horizon: full artificial lighting control across Studio 1 & Studio 2 with zero ambient daylight spill.';
  } else if (directSunEntersWindow && elevationDeg <= 22) {
    studioAdviceFr = `Rayons solaires rasants directs à travers la verrière (incidence ${roundTo(incidenceAngleDeg, 1)}°, pénétration ~${beamPenetrationDepthM} m) : idéal pour effets soleil chaud / golden hour ou diffuser via cadre Manfrotto Skyline 2m × 2m (inclus).`;
    studioAdviceEn = `Low direct sunbeams enter the studio glazing (incidence ${roundTo(incidenceAngleDeg, 1)}°, throw ~${beamPenetrationDepthM} m): ideal for warm dramatic shafts or soften with the included Manfrotto Skyline 2m × 2m diffuser.`;
  } else if (directSunEntersWindow) {
    studioAdviceFr = `Soleil direct sur la verrière (élévation ${roundTo(elevationDeg, 1)}°, incidence ${roundTo(incidenceAngleDeg, 1)}°) : prévoir diffusion (Manfrotto Skyline 2m × 2m / Silk) ou occultation partielle (Avenger Floppy 48"×48", V-Flats) pour contrôler le contraste.`;
    studioAdviceEn = `Direct sun hits the glazing (elevation ${roundTo(elevationDeg, 1)}°, incidence ${roundTo(incidenceAngleDeg, 1)}°): plan diffusion (Manfrotto Skyline 2m × 2m / Silk) or negative fill (Avenger Floppies, V-Flats) to tame contrast.`;
  } else {
    studioAdviceFr =
      'Lumière naturelle indirecte homogène (ciel diffus sans rayon direct sur la verrière) : idéal pour portraits beauté, lookbooks mode et équilibrage facile avec flashs/LED 5600 K.';
    studioAdviceEn =
      'Soft indirect natural daylight (diffused sky with no harsh direct sun on glazing): ideal for beauty portraits, fashion lookbooks, and clean 5600K strobe/LED matching.';
  }

  return {
    location: PARIS_SAINT_OUEN_COORDS,
    assumptions:['Approximate astronomical position. No obstructions or glazing transmission.', 'CCT is illustrative only.'], 
    datetime: {
      year,month,
      day,
      day_of_year: dayOfYear,
      hour_local: hourLocal,
      hour_local_label: formatDecimalHour(hourLocal),
      utc_offset_hours: utcOffsetHours,
      timezone_label: utcOffsetHours === 2 ? 'CEST (UTC+2)' : utcOffsetHours === 1 ? 'CET (UTC+1)' : `UTC${utcOffsetHours >= 0 ? '+' : ''}${utcOffsetHours}`,
    },
    solar: {
      elevation_deg: roundTo(elevationDeg, 2),
      zenith_deg: roundTo(zenithDeg, 2),
      azimuth_deg: roundTo(azimuthDeg, 2),
      azimuth_compass: degToCompass(azimuthDeg),
      declination_deg: roundTo(declDeg, 2),
      equation_of_time_min: roundTo(eqTimeMin, 2),
      sun_above_horizon: sunAboveHorizon,
      daylight_phase: daylightPhase,
      estimated_cct_kelvin: estimatedCctK,
    },
    ephemeris_local: {
      sunrise: formatDecimalHour(sunriseLocal),
      solar_noon: formatDecimalHour(solarNoonLocal),
      sunset: formatDecimalHour(sunsetLocal),
      daylight_duration_hours: roundTo(daylightHours, 2),
    },
    window_analysis: {
      window_orientation_deg: roundTo(windowOrientationDeg, 1),
      window_orientation_compass: degToCompass(windowOrientationDeg),
      window_tilt_deg: windowTiltDeg, window_top_m:glazing, geometric_only:true,
      horizontal_azimuth_offset_deg: roundTo(azDiffDeg, 2),
      incidence_angle_deg: roundTo(incidenceAngleDeg, 2),
      direct_sun_enters_window: directSunEntersWindow,
      estimated_beam_penetration_m: beamPenetrationDepthM,
      relative_direct_intensity_factor: directSunEntersWindow ? roundTo(cosIncidence, 3) : 0,
      orientation_note:
        input.windowOrientationDeg === undefined
          ? 'Orientation par défaut 180° (Sud) utilisée — orientation exacte des baies Studio 1 / Studio 2 [À confirmer sur site].'
          : null,
    },
    studio_advice: {
      fr: studioAdviceFr,
      en: studioAdviceEn,
    },
  };
}

/**
 * 3. Clean-room original vector SVG studio floorplan & lighting diagram renderer.
 * Draws room boundaries, 1m architectural grid, daylight window edge, backdrop,
 * subject, camera with real computed optical FOV cone, light sources, modifiers/V-Flats,
 * scale bar, and technical legend.
 * @param {object} [config]
 * @returns {string} Valid standalone XML SVG string
 */
export function renderLightingDiagramSvg(config = {}) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new ValidationError('Lighting diagram config must be an object.');
  }

  const spaceId = config.spaceId ?? 'studio-1';
  const space = spaceId === 'custom' ? null : getSpaceById(spaceId);
  if (spaceId !== 'custom' && !space) {
    throw new ValidationError(`Unknown spaceId "${spaceId}" for diagram.`, 'spaceId');
  }

  const roomWidthM = assertNumberInRange(
    config.roomWidthM ?? (space ? (space.width_m ?? space.estimated_width_m) : 6.475),
    'roomWidthM',
    3,
    30
  );
  const roomDepthM = assertNumberInRange(
    config.roomDepthM ?? (space ? (space.main_stage_depth_m ?? space.shooting_depth_m ?? space.estimated_shooting_depth_m) : 12.675),
    'roomDepthM',
    4,
    35
  );

  const title = String(config.title ?? `Annodine Studio — ${space ? space.name_fr : 'Custom Stage'} Lighting Plan`).slice(0, 120);

  const sensorId = config.camera?.sensorId ?? 'full_frame';
  const sensor = CAMERA_SENSORS[sensorId];
  if (!sensor) {
    throw new ValidationError(`Unknown camera sensorId "${sensorId}".`, 'camera.sensorId');
  }
  const focalLengthMm = assertNumberInRange(config.camera?.focalLengthMm ?? 85, 'camera.focalLengthMm', 10, 400);
  const orientation = config.camera?.orientation ?? 'portrait';
  if (orientation !== 'portrait' && orientation !== 'landscape') {
    throw new ValidationError('camera.orientation must be "portrait" or "landscape".', 'camera.orientation');
  }
  const fov = computeOpticalFov(sensor, focalLengthMm, orientation);

  const backdropWidthM = assertNumberInRange(config.backdrop?.widthM ?? 2.75, 'backdrop.widthM', 1.0, roomWidthM);
  const backdropLabel = String(config.backdrop?.label ?? `Fond ${backdropWidthM}m`).slice(0, 60);
  const backdropY = 0.6;

  const subjectX = assertNumberInRange(config.subject?.xM ?? roomWidthM / 2, 'subject.xM', 0.3, roomWidthM - 0.3);
  const subjectY = assertNumberInRange(config.subject?.yM ?? 3.1, 'subject.yM', 1.0, roomDepthM - 1.0);
  const subjectLabel = String(config.subject?.label ?? 'Sujet').slice(0, 40);

  const cameraX = assertNumberInRange(config.camera?.xM ?? roomWidthM / 2, 'camera.xM', 0.3, roomWidthM - 0.3);
  const cameraY = assertNumberInRange(
    config.camera?.yM ?? Math.min(roomDepthM - 1.2, subjectY + 4.2),
    'camera.yM',
    1.2,
    roomDepthM - 0.4
  );
  const cameraLabel = String(config.camera?.label ?? `Caméra ${focalLengthMm}mm`).slice(0, 48);

  const defaultLights = [
    { xM: Math.max(1.0, subjectX - 1.9), yM: subjectY + 1.3, label: 'Key · Profoto Pro-D3 (Octa 90cm)', type: 'key', modifier: 'octabox' },
    { xM: Math.min(roomWidthM - 1.0, subjectX + 2.0), yM: subjectY + 1.8, label: 'Fill · Amaran 300c', type: 'fill', modifier: 'softbox' },
    { xM: Math.min(roomWidthM - 1.0, subjectX + 1.5), yM: Math.max(1.2, subjectY - 1.2), label: 'Rim · Godox AD600 Pro', type: 'rim', modifier: 'beauty_dish' },
  ];
  const lights = Array.isArray(config.lights) ? config.lights : defaultLights;
  const modifiers = Array.isArray(config.modifiers)
    ? config.modifiers
    : [{ xM: Math.min(roomWidthM - 0.9, subjectX + 1.6), yM: subjectY + 0.3, type: 'v_flat', angleDeg: -25, label: 'V-Flat' }];

  // Optional Photometrics (Lux / F-T Stop / Key-to-Fill) & Paris Solar Azimuth overlays
  let resolvedPhotometrics = null;
  if (config.photometrics !== undefined && config.photometrics !== null) {
    if (typeof config.photometrics !== 'object' || Array.isArray(config.photometrics)) {
      throw new ValidationError('Field "photometrics" must be an object.', 'photometrics');
    }
    resolvedPhotometrics = config.photometrics.key
      ? config.photometrics
      : calculatePhotometricsAndExposure(config.photometrics);
  }

  let resolvedSolar = null;
  if (config.solar !== undefined && config.solar !== null) {
    if (typeof config.solar !== 'object' || Array.isArray(config.solar)) {
      throw new ValidationError('Field "solar" must be an object.', 'solar');
    }
    resolvedSolar =
      config.solar.solar && typeof config.solar.solar.azimuth_deg === 'number'
        ? config.solar
        : calculateParisSolarDaylight(config.solar);
  }

  // Canvas geometry
  const svgWidth = 1040;
  const marginLeft = 60;
  const marginTop = 76;
  const legendStartLightsY = 310;
  const afterLightsY = legendStartLightsY + Math.max(1, lights.length) * 24 + 14;
  const extraLegendHeight = (resolvedPhotometrics ? 102 : 0) + (resolvedSolar ? 82 : 0);
  const legendBoxHeight = Math.max(570, afterLightsY - marginTop + extraLegendHeight + 44);
  const svgHeight = Math.max(720, marginTop + legendBoxHeight + 74);
  const plotMaxW = 640;
  const plotMaxH = 570;
  const scale = Math.min(plotMaxW / roomWidthM, plotMaxH / roomDepthM);
  const roomPxW = roomWidthM * scale;
  const roomPxH = roomDepthM * scale;

  const toPxX = (xM) => roundTo(marginLeft + xM * scale, 1);
  const toPxY = (yM) => roundTo(marginTop + yM * scale, 1);

  // Build 1m architectural grid lines
  const gridParts = [];
  for (let gx = 1; gx < roomWidthM; gx += 1) {
    const x = toPxX(gx);
    gridParts.push(`<line x1="${x}" y1="${marginTop}" x2="${x}" y2="${roundTo(marginTop + roomPxH, 1)}" stroke="#e5e7eb" stroke-width="1" />`);
  }
  for (let gy = 1; gy < roomDepthM; gy += 1) {
    const y = toPxY(gy);
    gridParts.push(`<line x1="${marginLeft}" y1="${y}" x2="${roundTo(marginLeft + roomPxW, 1)}" y2="${y}" stroke="#e5e7eb" stroke-width="1" />`);
  }

  // Camera FOV cone aimed from camera toward subject, extending to backdrop plane
  const aimAngleRad = Math.atan2(subjectY - cameraY, subjectX - cameraX);
  const halfFov = fov.fovHorizontalRad / 2;
  // Intersect each real edge ray with the background plane or the first wall.
  function limitRay(theta) {
    const dx=Math.cos(theta),dy=Math.sin(theta);
    const hitX=dx===0?Infinity:((dx>0?roomWidthM:0)-cameraX)/dx;
    const hitY=dy===0?Infinity:((dy>0?roomDepthM:backdropY)-cameraY)/dy;
    const length=Math.min(hitX,hitY);
    return [cameraX+length*dx,cameraY+length*dy];
  }
  const [coneLeftX,coneLeftY]=limitRay(aimAngleRad-halfFov);
  const [coneRightX,coneRightY]=limitRay(aimAngleRad+halfFov);

  const camPxX = toPxX(cameraX);
  const camPxY = toPxY(cameraY);
  const subjPxX = toPxX(subjectX);
  const subjPxY = toPxY(subjectY);

  // Backdrop bar centered at roomWidthM / 2
  const bdLeftPx = toPxX((roomWidthM - backdropWidthM) / 2);
  const bdRightPx = toPxX((roomWidthM + backdropWidthM) / 2);
  const bdYPx = toPxY(backdropY);

  // Render light sources
  const lightPalette = {
    key: '#f59e0b',
    fill: '#3b82f6',
    rim: '#8b5cf6',
    background: '#10b981',
    overhead: '#ef4444',
  };

  const lightElements = lights.map((light, idx) => {
    const lx = assertNumberInRange(Number(light?.xM ?? 2), `lights[${idx}].xM`, 0.2, roomWidthM - 0.2);
    const ly = assertNumberInRange(Number(light?.yM ?? 3), `lights[${idx}].yM`, 0.2, roomDepthM - 0.2);
    const px = toPxX(lx);
    const py = toPxY(ly);
    const color = lightPalette[light?.type] ?? '#f59e0b';
    const label = String(light?.label ?? `Light ${idx + 1}`).slice(0, 48);
    const angleDeg = roundTo((Math.atan2(subjectY - ly, subjectX - lx) * 180) / Math.PI, 1);

    return `
      <g class="light-source" transform="translate(${px},${py})">
        <line x1="0" y1="0" x2="${roundTo((subjPxX - px) * 0.35, 1)}" y2="${roundTo((subjPxY - py) * 0.35, 1)}" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.7" />
        <g transform="rotate(${angleDeg})">
          <polygon points="14,-11 14,11 -6,6 -6,-6" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2" />
          <circle cx="-6" cy="0" r="5" fill="${color}" />
        </g>
        <text x="0" y="24" text-anchor="middle" font-size="10.5" font-weight="600" fill="#111827">L${idx + 1}</text>
      </g>`;
  });

  // Render V-Flats / flags / polyboards
  const modifierElements = modifiers.map((mod, idx) => {
    const mx = assertNumberInRange(Number(mod?.xM ?? roomWidthM - 1.5), `modifiers[${idx}].xM`, 0.2, roomWidthM - 0.2);
    const my = assertNumberInRange(Number(mod?.yM ?? subjectY), `modifiers[${idx}].yM`, 0.2, roomDepthM - 0.2);
    const px = toPxX(mx);
    const py = toPxY(my);
    const rot = Number.isFinite(Number(mod?.angleDeg)) ? Number(mod.angleDeg) : 0;
    const modType = String(mod?.type ?? 'v_flat');
    const modLabel = String(mod?.label ?? modType.toUpperCase()).slice(0, 32);

    const shape =
      modType === 'v_flat'
        ? `<polyline points="-14,-18 6,0 -14,18" fill="none" stroke="#111827" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />`
        : `<line x1="0" y1="-20" x2="0" y2="20" stroke="#374151" stroke-width="4" stroke-linecap="round" />`;

    return `
      <g class="modifier" transform="translate(${px},${py})">
        <g transform="rotate(${roundTo(rot, 1)})">${shape}</g>
        <text x="0" y="30" text-anchor="middle" font-size="10" fill="#374151">${escapeXml(modLabel)}</text>
      </g>`;
  });

  // Technical legend panel on the right
  const legendX = 730;
  const distCamSubjM = roundTo(Math.hypot(cameraX - subjectX, cameraY - subjectY), 2);
  const legendLights = lights
    .map((light, idx) => {
      const y = legendStartLightsY + idx * 24;
      const color = lightPalette[light?.type] ?? '#f59e0b';
      const label = String(light?.label ?? `Light ${idx + 1}`).slice(0, 36);
      return `<circle cx="${legendX + 14}" cy="${y - 4}" r="5" fill="${color}" /><text x="${legendX + 26}" y="${y}" font-size="11.5" fill="#1f2937">L${idx + 1}: ${escapeXml(label)}</text>`;
    })
    .join('\n    ');

  // Optional Solar Azimuth Arrow overlay (on floorplan edge + compass indicator)
  let solarFloorplanSvg = '';
  let legendNextY = afterLightsY;
  let photometricsLegendSvg = '';
  let solarLegendSvg = '';

  if (resolvedPhotometrics) {
    const pKey = resolvedPhotometrics.key;
    const pCam = resolvedPhotometrics.camera_settings;
    const pRatio = resolvedPhotometrics.key_to_fill;
    const boxY = legendNextY;
    const boxH = pRatio ? 92 : 74;
    photometricsLegendSvg = `
  <g class="photometrics-readout">
    <rect x="${legendX + 12}" y="${boxY}" width="256" height="${boxH}" rx="5" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.2" />
    <text x="${legendX + 22}" y="${boxY + 18}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#92400e">PHOTOMETRICS · LUX / T-STOP</text>
    <text x="${legendX + 22}" y="${boxY + 36}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111827">${escapeXml(`${pKey.lux===null?(pKey.lux_seconds===null?'Flash meter required':pKey.lux_seconds+' lx.s'):pKey.lux+' lux'} ${pKey.f_stop_label??''} ${pKey.t_stop_label??''}`)}</text>
    <text x="${legendX + 22}" y="${boxY + 53}" font-family="Helvetica, Arial, sans-serif" font-size="10.5" fill="#475569">${escapeXml(`ISO ${pCam.iso} · ${pCam.shutter_label} · N=${pKey.f_stop_exact??'—'}`)}</text>
    ${
      pRatio
        ? `<text x="${legendX + 22}" y="${boxY + 70}" font-family="Helvetica, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#1e3a8a">${escapeXml(`Key:Fill ${pRatio.ratio_label} (${pRatio.stops_difference} stops)`)}</text>
    <text x="${legendX + 22}" y="${boxY + 84}" font-family="Helvetica, Arial, sans-serif" font-size="9.5" fill="#475569">${escapeXml(`Combined ${pRatio.combined_lux_seconds??'—'} lx.s · ${pRatio.combined_t_stop_label??'—'}`)}</text>`
        : `<text x="${legendX + 22}" y="${boxY + 67}" font-family="Helvetica, Arial, sans-serif" font-size="9.5" fill="#475569">${escapeXml(`${pKey.display_name} @ ${pKey.distance_m}m (-${pKey.modifier_loss_stops} EV)`)}</text>`
    }
  </g>`;
    legendNextY += boxH + 10;
  }

  if (resolvedSolar) {
    const sAz = resolvedSolar.solar.azimuth_deg;
    const sEl = resolvedSolar.solar.elevation_deg;
    const sCompass = resolvedSolar.solar.azimuth_compass;
    const sTime = resolvedSolar.datetime?.hour_local_label ?? '';
    const sWin = resolvedSolar.window_analysis;
    // Draw compass + solar azimuth arrow at upper-left inside/near daylight edge
    const sunCx = roundTo(marginLeft + 48, 1);
    const sunCy = roundTo(marginTop + 48, 1);
    // Azimuth 0°=N (up/-y), 90°=E (right/+x), 180°=S (down/+y), 270°=W (left/-x); ray points FROM sun direction INTO studio (+180°)
    const rayDirRad = (((sAz + 180) - 90) * Math.PI) / 180;
    const arrowLen = 30;
    const tipX = roundTo(sunCx + arrowLen * Math.cos(rayDirRad), 1);
    const tipY = roundTo(sunCy + arrowLen * Math.sin(rayDirRad), 1);
    const headAngleDeg = roundTo((rayDirRad * 180) / Math.PI, 1);
    const sunColor = resolvedSolar.solar.sun_above_horizon ? '#d97706' : '#64748b';

    solarFloorplanSvg = `
  <!-- Paris Solar Azimuth Vector -->
  <g class="solar-azimuth-indicator">
    <circle cx="${sunCx}" cy="${sunCy}" r="24" fill="#fffbeb" fill-opacity="0.9" stroke="${sunColor}" stroke-width="1.4" stroke-dasharray="3 2" />
    <text x="${sunCx}" y="${roundTo(sunCy - 27, 1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="9" font-weight="700" fill="#64748b">N</text>
    <line x1="${sunCx}" y1="${sunCy}" x2="${tipX}" y2="${tipY}" stroke="${sunColor}" stroke-width="2.6" stroke-linecap="round" />
    <g transform="translate(${tipX},${tipY}) rotate(${headAngleDeg})">
      <polygon points="6,0 -4,-4 -4,4" fill="${sunColor}" />
    </g>
    <circle cx="${sunCx}" cy="${sunCy}" r="5.5" fill="${sunColor}" />
    <text x="${sunCx}" y="${roundTo(sunCy + 36, 1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="9.5" font-weight="700" fill="${sunColor}">${escapeXml(`SUN ${sAz}° ${sCompass} · EL ${sEl}°`)}</text>
  </g>`;

    const sBoxY = legendNextY;
    solarLegendSvg = `
  <g class="solar-readout">
    <rect x="${legendX + 12}" y="${sBoxY}" width="256" height="72" rx="5" fill="#f0f9ff" stroke="#0284c7" stroke-width="1.2" />
    <text x="${legendX + 22}" y="${sBoxY + 18}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#0369a1">SOLAR DAYLIGHT · PARIS 48.91°N</text>
    <text x="${legendX + 22}" y="${sBoxY + 36}" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#0f172a">${escapeXml(`Az ${sAz}° (${sCompass}) · El ${sEl}° · ${sTime}`)}</text>
    <text x="${legendX + 22}" y="${sBoxY + 52}" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#334155">${escapeXml(`Window Incidence: ${sWin.incidence_angle_deg}° (${sWin.direct_sun_enters_window ? 'Direct Sun' : 'Indirect/Sky'})`)}</text>
    <text x="${legendX + 22}" y="${sBoxY + 65}" font-family="Helvetica, Arial, sans-serif" font-size="9.5" fill="#475569">${escapeXml(`Phase: ${resolvedSolar.solar.daylight_phase}${resolvedSolar.solar.estimated_cct_kelvin ? ` · ~${resolvedSolar.solar.estimated_cct_kelvin}K` : ''}`)}</text>
  </g>`;
  }

  const scaleBarPx = roundTo(2 * scale, 1);
  const scaleBarY = roundTo(marginTop + roomPxH + 34, 1);

  const daylightEdgeLabel =
    spaceId === 'studio-1'
      ? 'VERRIÈRES ZÉNITHALES / SKYLIGHTS'
      : spaceId === 'studio-2'
        ? 'BAIES VITRÉES 5.50m · COUR ARBORÉE'
        : 'LUMIÈRE NATURELLE / DAYLIGHT';
  const stageSubtitle = space
    ? `Annodine Studio · 6 Rue Eugène Berthoud, 93400 Saint-Ouen · ${space.architectural_ref ?? space.name_fr} (${space.dimensions_source ?? 'Scale 1m grid'})`
    : 'Annodine Studio · 6 Rue Eugène Berthoud, 93400 Saint-Ouen · Scale 1m grid';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" width="${svgWidth}" height="${svgHeight}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <rect x="0" y="0" width="${svgWidth}" height="${svgHeight}" fill="#ffffff" />

  <!-- Header -->
  <text x="${marginLeft}" y="36" font-family="Helvetica, Arial, sans-serif" font-size="18" font-weight="700" fill="#111318">${escapeXml(title)}</text>
  <text x="${marginLeft}" y="56" font-family="Helvetica, Arial, sans-serif" font-size="12" fill="#525866">${escapeXml(stageSubtitle)}</text>

  <!-- Stage Floorplan -->
  <rect x="${marginLeft}" y="${marginTop}" width="${roundTo(roomPxW, 1)}" height="${roundTo(roomPxH, 1)}" fill="#fafafa" stroke="#111318" stroke-width="2.5" />
  ${gridParts.join('\n  ')}

  <!-- Natural Daylight Edge -->
  <line x1="${marginLeft}" y1="${roundTo(marginTop + 40, 1)}" x2="${marginLeft}" y2="${roundTo(marginTop + roomPxH - 40, 1)}" stroke="#0ea5e9" stroke-width="5" />
  <text x="${marginLeft - 12}" y="${roundTo(marginTop + roomPxH / 2, 1)}" transform="rotate(-90 ${marginLeft - 12} ${roundTo(marginTop + roomPxH / 2, 1)})" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="#0284c7">${escapeXml(daylightEdgeLabel)}</text>
  ${solarFloorplanSvg}

  <!-- Optical FOV Cone -->
  <polygon points="${camPxX},${camPxY} ${toPxX(coneLeftX)},${toPxY(coneLeftY)} ${toPxX(coneRightX)},${toPxY(coneRightY)}" fill="#0f4c81" fill-opacity="0.11" stroke="#0f4c81" stroke-width="1.2" stroke-dasharray="6 4" />

  <!-- Backdrop -->
  <line x1="${bdLeftPx}" y1="${bdYPx}" x2="${bdRightPx}" y2="${bdYPx}" stroke="#1f2937" stroke-width="6" stroke-linecap="round" />
  <text x="${toPxX(roomWidthM / 2)}" y="${roundTo(bdYPx - 10, 1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="#1f2937">${escapeXml(backdropLabel)}</text>

  <!-- Subject -->
  <circle cx="${subjPxX}" cy="${subjPxY}" r="12" fill="#111318" />
  <circle cx="${subjPxX}" cy="${subjPxY}" r="18" fill="none" stroke="#111318" stroke-width="1.2" stroke-dasharray="3 3" />
  <text x="${subjPxX}" y="${roundTo(subjPxY + 32, 1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#111318">${escapeXml(subjectLabel)}</text>

  <!-- Camera -->
  <g transform="translate(${camPxX},${camPxY})">
    <rect x="-12" y="-8" width="24" height="16" rx="3" fill="#0f4c81" />
    <rect x="-5" y="-13" width="10" height="5" rx="1" fill="#0f4c81" />
    <text x="0" y="24" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#0f4c81">${escapeXml(cameraLabel)}</text>
  </g>

  <!-- Lights -->
  ${lightElements.join('\n  ')}

  <!-- Modifiers / V-Flats -->
  ${modifierElements.join('\n  ')}

  <!-- Scale Bar -->
  <line x1="${marginLeft}" y1="${scaleBarY}" x2="${roundTo(marginLeft + scaleBarPx, 1)}" y2="${scaleBarY}" stroke="#111318" stroke-width="2.5" />
  <line x1="${marginLeft}" y1="${scaleBarY - 5}" x2="${marginLeft}" y2="${scaleBarY + 5}" stroke="#111318" stroke-width="2" />
  <line x1="${roundTo(marginLeft + scaleBarPx, 1)}" y1="${scaleBarY - 5}" x2="${roundTo(marginLeft + scaleBarPx, 1)}" y2="${scaleBarY + 5}" stroke="#111318" stroke-width="2" />
  <text x="${roundTo(marginLeft + scaleBarPx / 2, 1)}" y="${scaleBarY + 18}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" fill="#374151">2.0 m</text>

  <!-- Technical Legend Panel -->
  <rect x="${legendX}" y="${marginTop}" width="280" height="${legendBoxHeight}" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" />
  <text x="${legendX + 16}" y="${marginTop + 28}" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">TECHNICAL LEGEND</text>
  <line x1="${legendX + 16}" y1="${marginTop + 38}" x2="${legendX + 264}" y2="${marginTop + 38}" stroke="#cbd5e1" stroke-width="1" />

  <text x="${legendX + 16}" y="${marginTop + 62}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Stage: ${escapeXml(space ? space.name_fr : 'Custom')} (${roomWidthM}m × ${roomDepthM}m)</text>
  <text x="${legendX + 16}" y="${marginTop + 84}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Sensor: ${escapeXml(sensor.id)} (${orientation})</text>
  <text x="${legendX + 16}" y="${marginTop + 106}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Lens: ${focalLengthMm} mm · HFOV ${roundTo(fov.fovHorizontalDeg, 1)}°</text>
  <text x="${legendX + 16}" y="${marginTop + 128}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Camera → Subject: ${distCamSubjM} m</text>
  <text x="${legendX + 16}" y="${marginTop + 150}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Subject → Backdrop: ${roundTo(subjectY - backdropY, 2)} m</text>
  <text x="${legendX + 16}" y="${marginTop + 172}" font-family="Helvetica, Arial, sans-serif" font-size="11.5" fill="#334155">Backdrop Width: ${backdropWidthM} m</text>

  <text x="${legendX + 16}" y="${marginTop + 208}" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">LIGHTING FIXTURES</text>
  <line x1="${legendX + 16}" y1="${marginTop + 216}" x2="${legendX + 264}" y2="${marginTop + 216}" stroke="#cbd5e1" stroke-width="1" />
  ${legendLights}
  ${photometricsLegendSvg}
  ${solarLegendSvg}

  <text x="${legendX + 16}" y="${marginTop + legendBoxHeight - 16}" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Generated by Annodine Studio Clean-Room Engine</text>
</svg>`;
}

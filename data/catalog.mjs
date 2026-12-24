/**
 * Annodine Studio Verified Catalog (Isomorphic ESM — zero Node fs dependency).
 * Source of truth: annodinestudio.fr/materiel-all/1 (66 live equipment items: 37 paid + 29 included free)
 * plus verified studio spaces, 6-month subscription plans, and preconfigured trade packs.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

export const STUDIO_INFO = Object.freeze({
  brand: 'Annodine Studio',
  legal_entity: 'SAS ANNODINE STUDIO',
  siren: '952 404 028',
  vat_number: 'FR78952404028',
  address: '6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine, France',
  coordinates: Object.freeze({
    latitude: 48.906321,
    longitude: 2.344833,
    source: 'IGN',
  }),
  district_label: 'Porte de Clignancourt · 10 min de Paris 18e',
  district_label_en: 'Porte de Clignancourt · 10 min from Paris 18th',
  transit: Object.freeze([
    'M4 Porte de Clignancourt',
    'M13 Garibaldi',
    'M14 Mairie de Saint-Ouen',
  ]),
  phone: '+33 6 68 56 77 77',
  website: 'https://www.annodinestudio.fr',
  equipment_catalog_url: 'https://www.annodinestudio.fr/materiel-all/1',
  mcp_public_url: 'https://www.annodinestudio.fr/mcp',
  opening_hours: Object.freeze({
    weekdays_fr: 'Lun–Ven 9h00–19h00',
    weekdays_en: 'Mon–Fri 09:00–19:00',
    weekend_fr: 'Week-end sur demande (+25 % majoration week-end)',
    weekend_en: 'Weekends on request (+25% weekend surcharge)',
  }),
  vat_rate_bps: 2000,
  vat_rate_percent: 20,
  weekend_surcharge_bps: 2500,
  weekend_surcharge_percent: 25,
  cancellation_notice_hours: 48,
  total_complex_area_m2: 430,
  common_areas: Object.freeze({
    reception_hall_m2: 60.14,
    corridor_length_m: 16.22,
    corridor_width_m: 2.84,
    dimensions_estimated: false,
    dimensions_source: 'More Architecture & Design',
  }),
  accessibility: Object.freeze({
    ground_floor_plain_pied: true,
    pmr_accessible: true,
    natural_daylight: true,
    studio2_multi_level: true,
    access_note_fr: 'Accès plain-pied PMR aux plateaux principaux et espaces communs ; le Studio 2 (Atelier E) se répartit sur 3 niveaux (95,48 m² RDC + 24,52 m² entresol + 31,00 m² R+1).',
    access_note_en: 'Ground-floor PMR access to main shooting stages and common areas; Studio 2 (Atelier E) spans 3 levels (95.48 m² ground floor + 24.52 m² mezzanine + 31.00 m² 1st floor).',
  }),
});

export const CURRENCY_RATES_BPS = Object.freeze({
  EUR: Object.freeze({ code: 'EUR', symbol: '€', rate_bps: 10000, rate: 1.0, indicative_fx: false }),
  USD: Object.freeze({ code: 'USD', symbol: '$', rate_bps: 10800, rate: 1.08, indicative_fx: true }),
  GBP: Object.freeze({ code: 'GBP', symbol: '£', rate_bps: 8500, rate: 0.85, indicative_fx: true }),
});

export const SPACES = Object.freeze([
  Object.freeze({
    id: 'studio-1',
    architectural_ref: 'Atelier C',
    name_fr: 'Studio 1',
    name_en: 'Studio 1',
    area_m2: 90,
    plan_net_area_m2: 77.83,
    ceiling_height_m: 3.6,
    capacity_pax: 15,
    ground_floor: true,
    pmr_accessible: true,
    natural_light: true,
    has_cyclorama: false,
    two_hours_hours: 2,
    half_day_hours: 5,
    full_day_hours: 10,
    two_hours_cents_ht: 16000,
    half_day_cents_ht: 40000,
    full_day_cents_ht: 80000,
    overtime_hour_cents_ht: 10000,
    overtime_rate_indicative: true,
    indicative_estimate: false,
    quote_confirmation_required: false,
    shooting_depth_m: 12.675,
    width_m: 6.475,
    double_door_width_m: 2.06,
    estimated_shooting_depth_m: 12.675,
    estimated_width_m: 6.475,
    dimensions_estimated: false,
    dimensions_verified: true,
    dimensions_source: 'More Architecture & Design',
    features_fr: Object.freeze([
      'Verrières zénithales',
      'Mur en brique blanche',
      'Double porte 2,06 m',
      'Plain-pied PMR',
    ]),
    features_en: Object.freeze([
      'Overhead skylights',
      'White brick wall',
      '2.06 m double doors',
      'Ground-floor PMR access',
    ]),
    dimensions_note_fr: 'Atelier C (More Architecture & Design) : 12,675 m × 6,475 m (77,83 m² plan / 90 m² commercial), HSP 3,60 m, double porte 2,06 m, verrières zénithales + mur brique blanche.',
    dimensions_note_en: 'Atelier C (More Architecture & Design): 12.675 m × 6.475 m (77.83 m² net plan / 90 m² commercial), 3.60 m ceiling, 2.06 m double doors, overhead skylights + white brick wall.',
    use_cases: Object.freeze(['editorial', 'portrait', 'e-commerce', 'lookbook', 'packshot', 'interview']),
  }),
  Object.freeze({
    id: 'studio-2',
    architectural_ref: 'Atelier E',
    name_fr: 'Studio 2',
    name_en: 'Studio 2',
    area_m2: 150,
    rdc_area_m2: 95.48,
    mezzanine_area_m2: 24.52,
    first_floor_area_m2: 31.0,
    total_plan_area_m2: 151.0,
    ceiling_height_m: 3.4,
    capacity_pax: 20,
    ground_floor: true,
    pmr_accessible: true,
    natural_light: true,
    has_cyclorama: false,
    two_hours_hours: 2,
    half_day_hours: 5,
    full_day_hours: 10,
    two_hours_cents_ht: 18000,
    half_day_cents_ht: 45000,
    full_day_cents_ht: 90000,
    overtime_hour_cents_ht: 11000,
    overtime_rate_indicative: true,
    indicative_estimate: false,
    quote_confirmation_required: false,
    main_stage_depth_m: 8.645,
    main_stage_width_m: 8.0,
    clear_span_depth_m: 8.645,
    clear_span_width_m: 5.385,
    alcove_axis_depth_m: 11.465,
    courtyard_glazing_width_m: 5.5,
    shooting_depth_m: 11.465,
    width_m: 8.0,
    estimated_shooting_depth_m: 11.465,
    estimated_width_m: 8.0,
    dimensions_estimated: false,
    dimensions_verified: true,
    dimensions_source: 'More Architecture & Design',
    features_fr: Object.freeze([
      'Baies vitrées 5,50 m sur cour arborée',
      'Mezzanine (entresol 24,52 m² + R+1 31,00 m²)',
      'Zone sans poteau 8,645 × 5,385 m',
      'Axe alcôves 11,465 m',
      'Plain-pied PMR',
    ]),
    features_en: Object.freeze([
      '5.50 m glazed bays onto tree-lined courtyard',
      'Mezzanine (24.52 m² entresol + 31.00 m² first floor)',
      'Column-free zone 8.645 × 5.385 m',
      'Alcove axis 11.465 m',
      'Ground-floor PMR access',
    ]),
    dimensions_note_fr: 'Atelier E (More Architecture & Design) : plateau principal RDC 8,645 m × 8,00 m (zone sans poteau 8,645 × 5,385 m, axe alcôves 11,465 m), 95,48 m² RDC + 24,52 m² entresol + 31,00 m² R+1 = 151 m², HSP 3,40 m, baies vitrées 5,50 m sur cour arborée + mezzanine.',
    dimensions_note_en: 'Atelier E (More Architecture & Design): ground main stage 8.645 m × 8.00 m (column-free zone 8.645 × 5.385 m, alcove axis 11.465 m), 95.48 m² ground + 24.52 m² mezzanine + 31.00 m² 1st floor = 151 m², 3.40 m ceiling, 5.50 m courtyard glazing + mezzanine.',
    use_cases: Object.freeze(['fashion_campaign', 'music_video', 'commercial_video', 'furniture', 'group_shoot']),
  }),
  Object.freeze({
    id: 'dual-studios',
    architectural_ref: 'Ateliers C + E',
    name_fr: 'Privatisation 2 Studios (1 + 2)',
    name_en: 'Dual Studio Privatisation (Studio 1 + Studio 2)',
    area_m2: 240,
    ceiling_height_m: 3.6,
    ceiling_heights_detail: 'Studio 1: 3.60 m / Studio 2: 3.40 m',
    capacity_pax: 35,
    ground_floor: true,
    pmr_accessible: true,
    natural_light: true,
    has_cyclorama: false,
    two_hours_hours: null,
    half_day_hours: 5,
    full_day_hours: 10,
    two_hours_cents_ht: null,
    half_day_cents_ht: 70000,
    full_day_cents_ht: 140000,
    overtime_hour_cents_ht: 17500,
    overtime_rate_indicative: true,
    indicative_estimate: false,
    quote_confirmation_required: false,
    shooting_depth_m: 12.675,
    width_m: 8.0,
    estimated_shooting_depth_m: 12.675,
    estimated_width_m: 8.0,
    dimensions_estimated: false,
    dimensions_verified: true,
    dimensions_source: 'More Architecture & Design',
    reception_hall_m2: 60.14,
    corridor_length_m: 16.22,
    corridor_width_m: 2.84,
    dimensions_note_fr: 'Surface cumulée vérifiée 240 m² commerciaux (Atelier C 12,675 × 6,475 m + Atelier E 151 m² sur 3 niveaux) + hall d’accueil 60,14 m² et couloir 16,22 × 2,84 m, plain-pied PMR.',
    dimensions_note_en: 'Verified combined 240 m² commercial stages (Atelier C 12.675 × 6.475 m + Atelier E 151 m² across 3 levels) plus 60.14 m² reception hall and 16.22 × 2.84 m corridor, ground-floor PMR access.',
    use_cases: Object.freeze(['multi_set_production', 'high_volume_ecommerce', 'fashion_week_shoot', 'castings']),
  }),
  Object.freeze({
    id: 'full-complex-430',
    architectural_ref: 'Complexe Complet (Ateliers C + E + Hall & Couloir)',
    name_fr: 'Privatisation Complète 430 m² (Showroom / Pop-Up / Événement)',
    name_en: 'Full Complex Privatisation 430 m² (Showroom / Pop-Up / Event)',
    area_m2: 430,
    ceiling_height_m: 3.6,
    ceiling_heights_detail: 'Up to 3.60 m (Studio 1: 3.60 m / Studio 2: 3.40 m)',
    capacity_pax: 170,
    capacity_range_pax: Object.freeze([120, 170]),
    ground_floor: true,
    pmr_accessible: true,
    natural_light: true,
    has_cyclorama: false,
    two_hours_hours: null,
    half_day_hours: 5,
    full_day_hours: 10,
    two_hours_cents_ht: null,
    half_day_cents_ht: 140000,
    full_day_cents_ht: 240000,
    overtime_hour_cents_ht: 25000,
    overtime_rate_indicative: true,
    indicative_estimate: true,
    quote_confirmation_required: true,
    shooting_depth_m: 16.22,
    width_m: 8.0,
    estimated_shooting_depth_m: 16.22,
    estimated_width_m: 8.0,
    dimensions_estimated: false,
    dimensions_verified: true,
    dimensions_source: 'More Architecture & Design',
    reception_hall_m2: 60.14,
    corridor_length_m: 16.22,
    corridor_width_m: 2.84,
    dimensions_note_fr: 'Estimation indicative soumise à confirmation devis Annodine Studio (430 m² au total avec accès plain-pied PMR aux plateaux principaux et parties communes : Atelier C 77,83 m² plan, Atelier E 151 m² sur 3 niveaux [95,48 m² RDC + 24,52 m² entresol + 31,00 m² R+1], hall d’accueil 60,14 m², couloir 16,22 m × 2,84 m ; 120 à 170 pax selon configuration).',
    dimensions_note_en: 'Indicative estimate subject to confirmed studio quote (430 m² total complex with ground-floor PMR access to main stages and common areas: Atelier C 77.83 m² net plan, Atelier E 151 m² across 3 levels [95.48 m² ground + 24.52 m² mezzanine + 31.00 m² 1st floor], 60.14 m² reception hall, 16.22 m × 2.84 m corridor; 120–170 guests depending on layout).',
    use_cases: Object.freeze(['showroom', 'popup_store', 'press_day', 'fashion_week_event', 'brand_launch', 'corporate_event']),
  }),
]);

export const SUBSCRIPTIONS = Object.freeze([
  Object.freeze({
    id: 'sub-standard',
    name_fr: 'Abonnement Standard (6 mois)',
    name_en: 'Standard Subscription (6 months)',
    validity_months: 6,
    hours_included: 18,
    total_cents_ht: 126000,
    hourly_cents_ht: 7000,
    no_weekend_surcharge: false,
    last_minute_cancellation: false,
    equipment_included: false,
    perks_fr: Object.freeze(['18 heures valables 6 mois', '70 € HT / heure']),
    perks_en: Object.freeze(['18 hours valid for 6 months', '€70 excl. VAT / hour']),
  }),
  Object.freeze({
    id: 'sub-avance',
    name_fr: 'Abonnement Avancé (6 mois)',
    name_en: 'Advanced Subscription (6 months)',
    validity_months: 6,
    hours_included: 36,
    total_cents_ht: 234000,
    hourly_cents_ht: 6500,
    no_weekend_surcharge: true,
    last_minute_cancellation: false,
    equipment_included: false,
    perks_fr: Object.freeze(['36 heures valables 6 mois', '65 € HT / heure', 'Sans majoration week-end']),
    perks_en: Object.freeze(['36 hours valid for 6 months', '€65 excl. VAT / hour', 'No weekend surcharge']),
  }),
  Object.freeze({
    id: 'sub-premium',
    name_fr: 'Abonnement Premium (6 mois)',
    name_en: 'Premium Subscription (6 months)',
    validity_months: 6,
    hours_included: 54,
    total_cents_ht: 324000,
    hourly_cents_ht: 6000,
    no_weekend_surcharge: true,
    last_minute_cancellation: true,
    equipment_included: true,
    perks_fr: Object.freeze([
      '54 heures valables 6 mois',
      '60 € HT / heure',
      'Sans majoration week-end',
      'Annulation dernière minute incluse',
      'Matériel inclus',
    ]),
    perks_en: Object.freeze([
      '54 hours valid for 6 months',
      '€60 excl. VAT / hour',
      'No weekend surcharge',
      'Last-minute cancellation included',
      'Studio equipment included',
    ]),
  }),
]);

export const CREW_AND_CATERING = Object.freeze({
  lighting_assistant: Object.freeze({
    none: 0,
    half_day: 30000,
    full_day: 50000,
    verified: true,
  }),
  catering_per_guest_day_cents_ht: Object.freeze({
    none: 0,
    breakfast_coffee: 1800,
    full_day_plateau: 4500,
  }),
  catering_indicative: true,
});

export const MULTI_DAY_DISCOUNT_SCALE = Object.freeze([
  Object.freeze({ min_days: 5, discount_bps: 1500, label_fr: 'Remise multi-jours 5j+ / Fashion Week (-15 %, barème simulateur indicatif)', label_en: 'Multi-day 5+ days / Fashion Week discount (-15%, indicative simulator tier)' }),
  Object.freeze({ min_days: 3, discount_bps: 1000, label_fr: 'Remise multi-jours 3–4j (-10 %, barème simulateur indicatif)', label_en: 'Multi-day 3–4 days discount (-10%, indicative simulator tier)' }),
]);

export const RETOUCHING_TIERS = Object.freeze({
  id: 'ecommerce-retouching',
  tier_1_max_photos: 100,
  tier_1_unit_cents_ht: 1750,
  tier_2_max_photos: 200,
  tier_2_unit_cents_ht: 1500,
  custom_quote_above_photos: 200,
  note_fr: 'Retouche e-commerce dégressive par tranches : 17,50 € HT/photo (1–100 photos), 15,00 € HT/photo (101–200 photos), sur devis dédié au-delà de 200 photos.',
  note_en: 'Progressive e-commerce retouching tiers: €17.50 excl. VAT/photo (1–100 photos), €15.00 excl. VAT/photo (101–200 photos), custom quote above 200 photos.',
});

/**
 * Exact 66 live equipment references from https://www.annodinestudio.fr/materiel-all/1
 * (37 paid rental items + 29 items included free with studio booking).
 */
const RAW_EQUIPMENT_66 = [
  { id: 'godox-ub-130w', name: 'Godox UB -130W', category: 'modeleurs_flags', price_eur_ht_day: 35.0, included_free_with_studio: false },
  { id: 'profoto-pro-d3', name: 'Profoto Pro-D3', category: 'flash', price_eur_ht_day: 50.0, included_free_with_studio: false },
  { id: 'godox-ad600-pro', name: 'Godox AD600 Pro', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-qt600iii', name: 'Godox QT600III', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-ad100-pro', name: 'Godox AD100 Pro', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'aputure-amaran-200x-s', name: 'Aputure - Amaran 200X S', category: 'lumiere_continue', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'amaran-spotlight-36', name: 'Amaran Spotlight 36', category: 'lumiere_continue', price_eur_ht_day: 20.0, included_free_with_studio: false },
  { id: 'aputure-amaran-300c', name: 'Aputure - Amaran 300C', category: 'lumiere_continue', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'aputure-600d-pro', name: 'Aputure 600D Pro', category: 'lumiere_continue', price_eur_ht_day: 50.0, included_free_with_studio: false },
  { id: 'm1-torche-led-rgb', name: 'M1 Torche Led RGB', category: 'lumiere_continue', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'nanlite-forza-500b-ii', name: 'Nanlite Forza 500B II', category: 'lumiere_continue', price_eur_ht_day: 40.0, included_free_with_studio: false },
  { id: 'nanlite-mixpanel-150w', name: 'Nanlite MixPanel 150W', category: 'lumiere_continue', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'nanlite-spotlight-36', name: 'Nanlite Spotlight 36', category: 'lumiere_continue', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'avenger-i750s-24-x36-scrim-black', name: 'Avenger I750S 24"x36" Scrim Black', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'avenger-i750k-24-x36-silk-scrim', name: 'Avenger I750K 24"x36" Silk Scrim', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'avenger-i750d-24-x36-scrim-black', name: 'Avenger I750D 24"x36" Scrim Black', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'avenger-i750b-24-x36-solid-black-flag', name: 'Avenger I750B 24"x36" Solid Black Flag', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'v-flat', name: 'V-Flat', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'avenger-floppy-noir-48-x48', name: 'Avenger Floppy Noir - 48”x48”', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'bol-beaut-bowens', name: 'Bol Beauté Bowens', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-dpu-130bs-silver-black-reflective-diffuser', name: 'Godox DPU-130BS Silver Black Reflective Diffuser', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-ub-003-black-and-gold', name: 'Godox UB-003 Black and Gold', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-ub-130d-parabolique-transparent', name: 'Godox UB-130D Parabolique Transparent', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-ub-130s-parabolique-argent', name: 'Godox UB-130S Parabolique Argenté', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-ub-130w-parabolique', name: 'Godox UB-130W Parabolique', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'manfroto-skyline-2mx2m', name: 'Manfroto Skyline - 2Mx2M', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'photek-l-soft-lighter-7mm-and-8mm-60', name: 'Photek L - Soft Lighter 7mm and 8mm 60’', category: 'modeleurs_flags', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'photek-m-soft-lighter-7mm-and-8mm-46', name: 'Photek M - Soft Lighter 7mm and 8mm 46’', category: 'modeleurs_flags', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'photek-s-soft-lighter-7mm-and-8mm-36', name: 'Photek S - Soft Lighter 7mm and 8mm 36’', category: 'modeleurs_flags', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'polyboard', name: 'Polyboard', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'profoto-beauty-dish-white', name: 'Profoto Beauty Dish White', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'profoto-beauty-softbox-rfi-4x6', name: 'Profoto Beauty Softbox RFI 4x6', category: 'modeleurs_flags', price_eur_ht_day: 20.0, included_free_with_studio: false },
  { id: 'profoto-r-flecteur-zoom', name: 'Profoto Réflecteur Zoom', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'profoto-softlight-r-flecteur', name: 'Profoto Softlight Réflecteur', category: 'modeleurs_flags', price_eur_ht_day: 20.0, included_free_with_studio: false },
  { id: 'softbox-qr-p90', name: 'Softbox QR-P90', category: 'modeleurs_flags', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'eizo-cran-coloriage-led-ils-24', name: 'Eizo Écran Coloriage LED ILS 24”', category: 'regie_tethering', price_eur_ht_day: 150.0, included_free_with_studio: false },
  { id: 'chariot-conecart', name: 'Chariot Conecart', category: 'regie_tethering', price_eur_ht_day: 25.0, included_free_with_studio: false },
  { id: 'apple-box-full-30x50x20cm', name: 'Apple Box Full 30x50x20cm', category: 'pieds_grip', price_eur_ht_day: 5.0, included_free_with_studio: false },
  { id: 'manfrotto-087nw-wind-up-roulette', name: 'Manfrotto 087NW Wind Up + Roulette', category: 'pieds_grip', price_eur_ht_day: 14.0, included_free_with_studio: false },
  { id: 'avenger-a2030-c-stand-kit-30-bk', name: 'Avenger A2030 C-Stand Kit 30 BK', category: 'pieds_grip', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'manfrotto-126bsu-stand-roulette', name: 'Manfrotto 126BSU Stand + Roulette', category: 'pieds_grip', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'manfrotto-425b-girafe-mega-boom', name: 'Manfrotto 425B Girafe Mega Boom', category: 'pieds_grip', price_eur_ht_day: 40.0, included_free_with_studio: false },
  { id: 'fond-textur-3m-x-6m-gris-bleu', name: 'Fond Texturé - 3m x 6m - Gris Bleu', category: 'fonds', price_eur_ht_day: 80.0, included_free_with_studio: false },
  { id: 'fond-textur-3m-x-6m-brun-clair', name: 'Fond Texturé - 3m x 6m - Brun Clair', category: 'fonds', price_eur_ht_day: 80.0, included_free_with_studio: false },
  { id: 'fond-textur-toile-3m-x-3m-bleu-clair-r-tro', name: 'Fond Texturé Toile - 3m x 3m - Bleu Clair Rétro', category: 'fonds', price_eur_ht_day: 80.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-boysenberry', name: 'Fond Papier BD - 2.75m x 11m - Boysenberry', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-aqua', name: 'Fond Papier BD - 2.75m x 11m - Aqua', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-foto-blue', name: 'Fond Papier BD - 2.75m x 11m - Foto Blue', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-jade', name: 'Fond Papier BD - 2.75m x 11m - Jade', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-tangerine', name: 'Fond Papier BD - 2.75m x 11m - Tangerine', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-marigold', name: 'Fond Papier BD - 2.75m x 11m - Marigold', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-pink', name: 'Fond Papier BD - 2.75m x 11m - Pink', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-latte', name: 'Fond Papier BD - 2.75m x 11m - Latte', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-flametone', name: 'Fond Papier BD - 2.75m x 11m - Flametone', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-black', name: 'Fond Papier BD - 2.75m x 11m - Black', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-thunder-gray', name: 'Fond Papier BD - 2.75m x 11m - Thunder Gray', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-storm-gray', name: 'Fond Papier BD - 2.75m x 11m - Storm Gray', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-white', name: 'Fond Papier BD - 2.75m x 11m - White', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'fond-papier-bd-2-75m-x-11m-super-white', name: 'Fond Papier BD - 2.75m x 11m - Super White', category: 'fonds', price_eur_ht_day: 15.0, included_free_with_studio: false },
  { id: 'profoto-softbox-3-90cm-octa-silver', name: "Profoto Softbox 3' (90cm) Octa Silver", category: 'modeleurs_flags', price_eur_ht_day: 20.0, included_free_with_studio: false },
  { id: 'godox-transmetteur-pour-sony', name: 'GODOX Transmetteur pour Sony', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'godox-emetteur-radio-pour-canon', name: 'GODOX Emetteur radio pour Canon', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'profoto-connect-pro', name: 'Profoto Connect Pro', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
  { id: 'profoto-r-flecteur-magnum', name: 'Profoto Réflecteur Magnum', category: 'modeleurs_flags', price_eur_ht_day: 20.0, included_free_with_studio: false },
  { id: 'profoto-b3', name: 'Profoto B3', category: 'flash', price_eur_ht_day: 50.0, included_free_with_studio: false },
  { id: 'godox-ad200-pro', name: 'Godox AD200 Pro', category: 'flash', price_eur_ht_day: 0.0, included_free_with_studio: true },
];

/**
 * Clean display names fixing raw Webflow CMS typos without altering raw `id` or `name`
 * (maintaining 100% item-for-item parity with annodine-gear-66.json).
 */
const DISPLAY_NAME_OVERRIDES = Object.freeze({
  'eizo-cran-coloriage-led-ils-24': 'Eizo ColorEdge 24" LED',
  'manfroto-skyline-2mx2m': 'Manfrotto Skyline 2m × 2m',
  'godox-ub-130w': 'Godox UB-130W',
  'godox-emetteur-radio-pour-canon': 'Godox Émetteur Radio pour Canon',
  'godox-transmetteur-pour-sony': 'Godox Transmetteur pour Sony',
});

// Keep the original catalogue identifiers and commercial model names.
function englishGear(name){
  const labels = [
    ['Fond Papier BD','BD paper background'],['Fond Texturé Toile','Textured canvas background'],['Fond Texturé','Textured background'],
    ['Brun Clair','Light brown'],['Gris Bleu','Blue-grey'],['Bleu Clair Rétro','Retro light blue'],
    ['Torche Led','LED light'],['Floppy Noir','Black floppy'],['Bol Beauté Bowens','Bowens beauty dish'],
    ['Parabolique Transparent','Translucent parabolic umbrella'],['Parabolique Argenté','Silver parabolic umbrella'],
    ['Parabolique','Parabolic umbrella'],['Réflecteur','Reflector'],
    ['Chariot Conecart','Conecart trolley'],['+ Roulette','with casters'],['Girafe Mega Boom','Mega Boom'],
    ['Transmetteur pour','Transmitter for'],['Émetteur Radio pour','Radio transmitter for']
  ];
  return labels.reduce((v,[fr,en])=>v.replace(fr,en),name);
}
export const EQUIPMENT_CATALOG = Object.freeze(
  RAW_EQUIPMENT_66.map((item) =>
    Object.freeze({
      ...item,
      display_name: DISPLAY_NAME_OVERRIDES[item.id] ?? item.name,
      display_name_en: englishGear(DISPLAY_NAME_OVERRIDES[item.id] ?? item.name),
      price_cents_ht_day: Math.round(item.price_eur_ht_day * 100),
    })
  )
);

export const EQUIPMENT_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'flash', label_fr: 'Flash & Émetteurs', label_en: 'Strobes & Triggers' }),
  Object.freeze({ id: 'lumiere_continue', label_fr: 'Lumière Continue LED', label_en: 'Continuous LED Lighting' }),
  Object.freeze({ id: 'modeleurs_flags', label_fr: 'Modeleurs, Flags & Diffusion', label_en: 'Modifiers, Flags & Diffusion' }),
  Object.freeze({ id: 'pieds_grip', label_fr: 'Pieds, Girafes & Grip', label_en: 'Stands, Booms & Grip' }),
  Object.freeze({ id: 'regie_tethering', label_fr: 'Régie, Écrans & Tethering', label_en: 'Digi-Tech & Tethering' }),
  Object.freeze({ id: 'fonds', label_fr: 'Fonds Papier & Toiles Texturées', label_en: 'Paper & Textured Backdrops' }),
]);

export const EQUIPMENT_PACKS = Object.freeze([
  Object.freeze({
    id: 'pack-profoto-fashion',
    name_fr: 'Pack Mode & Éditorial Profoto',
    name_en: 'Profoto Fashion & Editorial Pack',
    description_fr: 'Configuration flash haute cadence Profoto Pro-D3 avec modeleurs silver/beauty, girafe Mega Boom et fond Super White + accessoires inclus.',
    description_en: 'High-speed Profoto Pro-D3 strobe setup with silver octa & RFI softbox, Mega Boom, Super White paper, plus included studio grip.',
    recommended_space_id: 'studio-2',
    items: Object.freeze([
      Object.freeze({ id: 'profoto-pro-d3', qty: 2 }),
      Object.freeze({ id: 'profoto-softbox-3-90cm-octa-silver', qty: 1 }),
      Object.freeze({ id: 'profoto-beauty-softbox-rfi-4x6', qty: 1 }),
      Object.freeze({ id: 'manfrotto-425b-girafe-mega-boom', qty: 1 }),
      Object.freeze({ id: 'fond-papier-bd-2-75m-x-11m-super-white', qty: 1 }),
      Object.freeze({ id: 'profoto-connect-pro', qty: 1 }),
      Object.freeze({ id: 'profoto-beauty-dish-white', qty: 1 }),
      Object.freeze({ id: 'v-flat', qty: 2 }),
      Object.freeze({ id: 'avenger-a2030-c-stand-kit-30-bk', qty: 3 }),
      Object.freeze({ id: 'polyboard', qty: 2 }),
    ]),
  }),
  Object.freeze({
    id: 'pack-video-clip-led',
    name_fr: 'Pack Tournage Vidéo & Clip LED',
    name_en: 'Video Production & Music Video LED Pack',
    description_fr: 'Kit lumière continue Aputure 600D Pro + Nanlite Forza 500B II + MixPanel 150W + Spotlight 36 avec pieds Wind-Up et LED RGB incluses.',
    description_en: 'Continuous LED package with Aputure 600D Pro, Nanlite Forza 500B II, MixPanel 150W, Spotlight 36, Wind-Up stands, and included RGB accents.',
    recommended_space_id: 'studio-2',
    items: Object.freeze([
      Object.freeze({ id: 'aputure-600d-pro', qty: 1 }),
      Object.freeze({ id: 'nanlite-forza-500b-ii', qty: 1 }),
      Object.freeze({ id: 'nanlite-mixpanel-150w', qty: 2 }),
      Object.freeze({ id: 'nanlite-spotlight-36', qty: 1 }),
      Object.freeze({ id: 'manfrotto-087nw-wind-up-roulette', qty: 2 }),
      Object.freeze({ id: 'aputure-amaran-300c', qty: 1 }),
      Object.freeze({ id: 'aputure-amaran-200x-s', qty: 1 }),
      Object.freeze({ id: 'm1-torche-led-rgb', qty: 1 }),
      Object.freeze({ id: 'avenger-floppy-noir-48-x48', qty: 2 }),
      Object.freeze({ id: 'manfrotto-126bsu-stand-roulette', qty: 2 }),
    ]),
  }),
  Object.freeze({
    id: 'pack-ecommerce-tethering',
    name_fr: 'Pack E-Commerce & Régie Tethering Eizo',
    name_en: 'E-Commerce & Eizo Tethering Pack',
    description_fr: 'Workflow e-commerce calibré : 2x Profoto B3, écran Eizo ILS 24", chariot Conecart, fond papier blanc + softboxes et C-stands inclus.',
    description_en: 'Color-calibrated e-commerce workflow: 2x Profoto B3, Eizo 24" ILS monitor, Conecart workstation, white backdrop, plus included softboxes & stands.',
    recommended_space_id: 'studio-1',
    items: Object.freeze([
      Object.freeze({ id: 'profoto-b3', qty: 2 }),
      Object.freeze({ id: 'eizo-cran-coloriage-led-ils-24', qty: 1 }),
      Object.freeze({ id: 'chariot-conecart', qty: 1 }),
      Object.freeze({ id: 'fond-papier-bd-2-75m-x-11m-white', qty: 1 }),
      Object.freeze({ id: 'apple-box-full-30x50x20cm', qty: 2 }),
      Object.freeze({ id: 'profoto-connect-pro', qty: 1 }),
      Object.freeze({ id: 'softbox-qr-p90', qty: 2 }),
      Object.freeze({ id: 'v-flat', qty: 2 }),
      Object.freeze({ id: 'avenger-a2030-c-stand-kit-30-bk', qty: 2 }),
    ]),
  }),
  Object.freeze({
    id: 'pack-showroom-popup',
    name_fr: 'Pack Showroom / Pop-Up / Press Day',
    name_en: 'Showroom / Pop-Up / Press Day Pack',
    description_fr: 'Mise en lumière architecturale LED silencieuse + toile texturée Gris Bleu 3x6m pour zone photocall + chariot logistique.',
    description_en: 'Silent architectural LED lighting + 3x6m Grey-Blue textured backdrop for press photocall + logistics cart.',
    recommended_space_id: 'full-complex-430',
    items: Object.freeze([
      Object.freeze({ id: 'aputure-600d-pro', qty: 1 }),
      Object.freeze({ id: 'nanlite-mixpanel-150w', qty: 2 }),
      Object.freeze({ id: 'fond-textur-3m-x-6m-gris-bleu', qty: 1 }),
      Object.freeze({ id: 'chariot-conecart', qty: 1 }),
      Object.freeze({ id: 'apple-box-full-30x50x20cm', qty: 2 }),
      Object.freeze({ id: 'aputure-amaran-300c', qty: 2 }),
      Object.freeze({ id: 'aputure-amaran-200x-s', qty: 1 }),
      Object.freeze({ id: 'v-flat', qty: 2 }),
      Object.freeze({ id: 'manfrotto-126bsu-stand-roulette', qty: 2 }),
    ]),
  }),
]);

const SPACE_MAP = new Map(SPACES.map((s) => [s.id, s]));
const EQUIPMENT_MAP = new Map(EQUIPMENT_CATALOG.map((e) => [e.id, e]));
const PACK_MAP = new Map(EQUIPMENT_PACKS.map((p) => [p.id, p]));

export const CATALOG_METADATA = Object.freeze({
  source: 'https://www.annodinestudio.fr/materiel-all/1',
  retrieved_at: '2026-12-24',
  count: EQUIPMENT_CATALOG.length,
  paid_count: EQUIPMENT_CATALOG.filter((item) => !item.included_free_with_studio).length,
  included_free_count: EQUIPMENT_CATALOG.filter((item) => item.included_free_with_studio).length,
});

export function getSpaceById(id) {
  return SPACE_MAP.get(id) ?? null;
}

export function getEquipmentById(id) {
  return EQUIPMENT_MAP.get(id) ?? null;
}

export function getPackById(id) {
  return PACK_MAP.get(id) ?? null;
}

/**
 * Search and filter the 66-item Annodine Studio equipment inventory.
 * @param {{ query?: string, category?: string, pricing?: 'all'|'free'|'paid', limit?: number }} [opts]
 */
export function searchEquipment(opts = {}) {
  const { query = '', category = '', pricing = 'all', limit = 66 } = opts;
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const normalizedCategory = String(category || '').trim().toLowerCase();

  let results = EQUIPMENT_CATALOG;

  if (normalizedCategory) {
    results = results.filter((item) => item.category === normalizedCategory);
  }
  if (pricing === 'free') {
    results = results.filter((item) => item.included_free_with_studio);
  } else if (pricing === 'paid') {
    results = results.filter((item) => !item.included_free_with_studio);
  }
  if (normalizedQuery) {
    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    results = results.filter((item) => {
      const hay = `${item.id} ${item.name} ${item.display_name} ${item.category}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }

  const cappedLimit = Math.max(1, Math.min(Number.isInteger(limit) ? limit : 66, 66));
  const sliced = results.slice(0, cappedLimit);

  return {
    total_catalog_count: EQUIPMENT_CATALOG.length,
    matched_count: results.length,
    returned_count: sliced.length,
    paid_matched_count: results.filter((i) => !i.included_free_with_studio).length,
    free_matched_count: results.filter((i) => i.included_free_with_studio).length,
    items: sliced,
  };
}

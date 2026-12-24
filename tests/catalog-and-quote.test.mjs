import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_INFO,
  SPACES,
  SUBSCRIPTIONS,
  RETOUCHING_TIERS,
  EQUIPMENT_CATALOG,
  EQUIPMENT_PACKS,
  CATALOG_METADATA,
  getSpaceById,
  getEquipmentById,
  searchEquipment,
} from '../data/catalog.mjs';
import { calculateQuote, renderQuotePrintHtml } from '../engines/quote-engine.mjs';
import { ValidationError } from '../utils/format.mjs';

test('Catalog integrity: 66 unique verified items (37 paid + 29 included free) with exact integer-cent prices', () => {
  assert.equal(CATALOG_METADATA.count, 66);
  assert.equal(CATALOG_METADATA.paid_count, 37);
  assert.equal(CATALOG_METADATA.included_free_count, 29);
  assert.equal(EQUIPMENT_CATALOG.length, 66);

  const ids = new Set(EQUIPMENT_CATALOG.map((item) => item.id));
  assert.equal(ids.size, 66);

  for (const item of EQUIPMENT_CATALOG) {
    assert.equal(item.price_cents_ht_day, Math.round(item.price_eur_ht_day * 100));
    assert.ok(Number.isSafeInteger(item.price_cents_ht_day));
    if (item.included_free_with_studio) {
      assert.equal(item.price_cents_ht_day, 0);
    } else {
      assert.ok(item.price_cents_ht_day > 0);
    }
  }
});

test('Studio identity, 4 spaces, 3 subscriptions, and 4 trade packs are complete, honest, and valid', () => {
  assert.equal(STUDIO_INFO.brand, 'Annodine Studio');
  assert.equal(STUDIO_INFO.legal_entity, 'SAS ANNODINE STUDIO');
  assert.equal(STUDIO_INFO.siren, '952 404 028');
  assert.equal(STUDIO_INFO.mcp_public_url, 'https://www.annodinestudio.fr/mcp');
  assert.equal(SPACES.length, 4);
  assert.equal(SUBSCRIPTIONS.length, 3);
  assert.equal(EQUIPMENT_PACKS.length, 4);

  // Honest physical specs: no fixed concrete cyclorama & no "430 m² intégralement de plain-pied" claim
  for (const space of SPACES) {
    assert.equal(space.has_cyclorama, false);
    assert.doesNotMatch(space.dimensions_note_fr, /totaux plain-pied|intégralement.*plain-pied/i);
    assert.doesNotMatch(space.dimensions_note_en, /total ground-floor|100% ground-floor/i);
  }

  const fullComplex = SPACES.find((s) => s.id === 'full-complex-430');
  assert.ok(fullComplex);
  assert.equal(fullComplex.indicative_estimate, true);
  assert.equal(fullComplex.full_day_cents_ht, 240000);

  for (const pack of EQUIPMENT_PACKS) {
    assert.ok(pack.items.length > 0);
    for (const entry of pack.items) {
      assert.ok(getEquipmentById(entry.id), `Pack ${pack.id} references unknown gear ${entry.id}`);
    }
  }
});

test('searchEquipment filters accurately by query, category, and free/paid pricing', () => {
  const freeOnly = searchEquipment({ pricing: 'free' });
  assert.equal(freeOnly.matched_count, 29);
  assert.ok(freeOnly.items.every((i) => i.included_free_with_studio && i.price_cents_ht_day === 0));

  const paidOnly = searchEquipment({ pricing: 'paid' });
  assert.equal(paidOnly.matched_count, 37);
  assert.ok(paidOnly.items.every((i) => !i.included_free_with_studio && i.price_cents_ht_day > 0));

  const profoto = searchEquipment({ query: 'profoto' });
  assert.ok(profoto.matched_count >= 6);
  assert.ok(profoto.items.some((i) => i.id === 'profoto-pro-d3'));
  assert.ok(profoto.items.some((i) => i.id === 'profoto-connect-pro' && i.included_free_with_studio));

  const fonds = searchEquipment({ category: 'fonds' });
  assert.equal(fonds.matched_count, 17);
});

test('Quote engine computes exact integer cents with +25% weekend surcharge and 20% VAT', () => {
  const quote = calculateQuote({
    spaceId: 'studio-1',
    durationType: 'full_day',
    days: 1,
    isWeekend: true,
    overtimeHours: 2,
    equipmentIds: [
      { id: 'profoto-pro-d3', qty: 2 },
      { id: 'v-flat', qty: 2 },
      'godox-ad600-pro',
    ],
    lightingAssistant: 'full_day',
    cateringGuests: 5,
    cateringTier: 'breakfast_coffee',
    currency: 'USD',
    lang: 'fr',
  });

  const b = quote.breakdown_cents_ht;
  assert.equal(b.space_base_cents, 80000);
  assert.equal(b.multi_day_discount_cents, 0);
  assert.equal(b.weekend_surcharge_cents, 20000);
  assert.equal(b.overtime_cents, 20000);
  assert.equal(b.space_subtotal_cents, 120000);
  assert.equal(b.equipment_paid_cents, 10000);
  assert.equal(quote.equipment.paid_items.length, 1);
  assert.equal(quote.equipment.free_items.length, 2);
  assert.ok(quote.equipment.free_items.every((i) => i.line_total_cents_ht === 0));
  assert.equal(b.lighting_assistant_cents, 50000);
  assert.equal(b.catering_cents, 9000);
  assert.equal(b.total_ht_cents, 189000);
  assert.equal(b.vat_cents, 37800);
  assert.equal(b.total_ttc_cents, 226800);

  for (const [k, v] of Object.entries(b)) {
    if (k.endsWith('_cents')) {
      assert.ok(Number.isSafeInteger(v), `${k} must be a safe integer`);
    }
  }

  assert.equal(quote.currency_conversion.currency, 'USD');
  assert.equal(quote.currency_conversion.indicative_fx, true);
  assert.equal(
    quote.currency_conversion.total_ht_cents + quote.currency_conversion.vat_cents,
    quote.currency_conversion.total_ttc_cents
  );

  const premium = quote.subscription_comparison.plans.find((p) => p.plan_id === 'sub-premium');
  assert.ok(premium);
  assert.equal(premium.pro_rata_equivalent_cents_ht, 72000);
  assert.equal(premium.estimated_savings_cents_ht, 58000);
  assert.equal(quote.subscription_comparison.best_plan_id, 'sub-premium');
});

test('Quote engine applies multi-day discounts (-10% for 3d, -15% for 5d Fashion Week) and flags 430m² indicative', () => {
  const q3 = calculateQuote({ spaceId: 'studio-2', durationType: 'full_day', days: 3 });
  assert.equal(q3.breakdown_cents_ht.space_base_cents, 270000);
  assert.equal(q3.breakdown_cents_ht.multi_day_discount_percent, 10);
  assert.equal(q3.breakdown_cents_ht.multi_day_discount_cents, 27000);
  assert.equal(q3.breakdown_cents_ht.space_subtotal_cents, 243000);

  const q5 = calculateQuote({
    spaceId: 'full-complex-430',
    durationType: 'full_day',
    days: 5,
    packId: 'pack-showroom-popup',
    currency: 'GBP',
    lang: 'en',
  });
  assert.equal(q5.indicative_estimate, true);
  assert.equal(q5.space.indicative_estimate, true);
  assert.equal(q5.breakdown_cents_ht.multi_day_discount_percent, 15);
  assert.equal(q5.breakdown_cents_ht.multi_day_discount_cents, 180000);
  assert.equal(q5.breakdown_cents_ht.space_subtotal_cents, 1020000);
  assert.ok(q5.equipment.paid_items.length > 0);
  assert.ok(q5.equipment.free_items.length > 0);
});

test('renderQuotePrintHtml escapes XSS payloads strictly in all user fields', () => {
  const xss = '<script>alert("xss")</script><img src=x onerror=\'boom()\'> & "quotes"';
  const quote = calculateQuote({
    spaceId: 'studio-1',
    durationType: 'half_day',
    days: 1,
    packId: 'pack-ecommerce-tethering',
    clientName: xss,
    projectName: xss,
    shootDate: '2026-12-30"><script>1</script>',
    notes: xss,
  });

  const html = renderQuotePrintHtml(quote);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('SAS ANNODINE STUDIO'));
  assert.ok(html.includes('952 404 028'));
});

test('Quote engine rejects invalid inputs with ValidationError', () => {
  assert.throws(() => calculateQuote({ spaceId: 'nonexistent' }), ValidationError);
  assert.throws(() => calculateQuote({ days: 0 }), ValidationError);
  assert.throws(() => calculateQuote({ days: 31 }), ValidationError);
  assert.throws(() => calculateQuote({ currency: 'JPY' }), ValidationError);
  assert.throws(() => calculateQuote({ equipmentIds: ['unknown-gear-id'] }), ValidationError);
  assert.throws(() => calculateQuote({ packId: 'fake-pack' }), ValidationError);
});

test('Catalog exposes clean display_name without mutating raw id/name and supports searching by clean names', () => {
  const eizo = getEquipmentById('eizo-cran-coloriage-led-ils-24');
  assert.ok(eizo);
  assert.equal(eizo.name, 'Eizo Écran Coloriage LED ILS 24”');
  assert.equal(eizo.display_name, 'Eizo ColorEdge 24" LED');

  const skyline = getEquipmentById('manfroto-skyline-2mx2m');
  assert.ok(skyline);
  assert.equal(skyline.name, 'Manfroto Skyline - 2Mx2M');
  assert.equal(skyline.display_name, 'Manfrotto Skyline 2m × 2m');

  assert.ok(EQUIPMENT_CATALOG.every((item) => typeof item.display_name === 'string' && item.display_name.length > 0));

  const searchEizo = searchEquipment({ query: 'coloredge' });
  assert.ok(searchEizo.items.some((i) => i.id === 'eizo-cran-coloriage-led-ils-24'));

  const searchSkyline = searchEquipment({ query: 'manfrotto skyline' });
  assert.ok(searchSkyline.items.some((i) => i.id === 'manfroto-skyline-2mx2m'));

  const quote = calculateQuote({
    spaceId: 'studio-1',
    equipmentIds: ['eizo-cran-coloriage-led-ils-24', 'manfroto-skyline-2mx2m'],
  });
  assert.equal(quote.equipment.paid_items[0].display_name, 'Eizo ColorEdge 24" LED');
  assert.equal(quote.equipment.free_items[0].display_name, 'Manfrotto Skyline 2m × 2m');
  const html = renderQuotePrintHtml(quote);
  assert.ok(html.includes('Eizo ColorEdge 24&quot; LED'));
  assert.ok(html.includes('Manfrotto Skyline 2m × 2m'));
});

test('Verified More Architecture & Design dimensions, IGN GPS, and EU VAT FR78952404028 metadata', () => {
  assert.equal(STUDIO_INFO.vat_number, 'FR78952404028');
  assert.equal(STUDIO_INFO.coordinates.latitude, 48.906321);
  assert.equal(STUDIO_INFO.coordinates.longitude, 2.344833);
  assert.equal(STUDIO_INFO.common_areas.reception_hall_m2, 60.14);
  assert.equal(STUDIO_INFO.common_areas.corridor_length_m, 16.22);
  assert.equal(STUDIO_INFO.common_areas.corridor_width_m, 2.84);

  const s1 = getSpaceById('studio-1');
  assert.equal(s1.architectural_ref, 'Atelier C');
  assert.equal(s1.shooting_depth_m, 12.675);
  assert.equal(s1.width_m, 6.475);
  assert.equal(s1.plan_net_area_m2, 77.83);
  assert.equal(s1.area_m2, 90);
  assert.equal(s1.ceiling_height_m, 3.6);
  assert.equal(s1.double_door_width_m, 2.06);
  assert.equal(s1.dimensions_estimated, false);
  assert.equal(s1.has_cyclorama, false);

  const s2 = getSpaceById('studio-2');
  assert.equal(s2.architectural_ref, 'Atelier E');
  assert.equal(s2.main_stage_depth_m, 8.645);
  assert.equal(s2.main_stage_width_m, 8.0);
  assert.equal(s2.clear_span_depth_m, 8.645);
  assert.equal(s2.clear_span_width_m, 5.385);
  assert.equal(s2.alcove_axis_depth_m, 11.465);
  assert.equal(s2.rdc_area_m2, 95.48);
  assert.equal(s2.mezzanine_area_m2, 24.52);
  assert.equal(s2.first_floor_area_m2, 31.0);
  assert.equal(s2.total_plan_area_m2, 151.0);
  assert.equal(s2.ceiling_height_m, 3.4);
  assert.equal(s2.courtyard_glazing_width_m, 5.5);
  assert.equal(s2.dimensions_estimated, false);
  assert.equal(s2.has_cyclorama, false);
});

test('Quote engine supports two_hours slot (160 € S1 / 180 € S2) and progressive e-commerce retouching in integer cents', () => {
  assert.equal(RETOUCHING_TIERS.tier_1_unit_cents_ht, 1750);
  assert.equal(RETOUCHING_TIERS.tier_2_unit_cents_ht, 1500);

  const s1TwoH = calculateQuote({ spaceId: 'studio-1', duration: 'two_hours' });
  assert.equal(s1TwoH.hours.base_hours_per_day, 2);
  assert.equal(s1TwoH.breakdown_cents_ht.space_base_cents, 16000);
  assert.equal(s1TwoH.breakdown_cents_ht.total_ht_cents, 16000);
  assert.equal(s1TwoH.breakdown_cents_ht.vat_cents, 3200);
  assert.equal(s1TwoH.breakdown_cents_ht.total_ttc_cents, 19200);
  assert.equal(s1TwoH.studio.vat_number, 'FR78952404028');

  const s2TwoH = calculateQuote({ spaceId: 'studio-2', durationType: 'two_hours', isWeekend: true });
  assert.equal(s2TwoH.hours.total_hours, 2);
  assert.equal(s2TwoH.breakdown_cents_ht.space_base_cents, 18000);
  assert.equal(s2TwoH.breakdown_cents_ht.weekend_surcharge_cents, 4500);
  assert.equal(s2TwoH.breakdown_cents_ht.total_ht_cents, 22500);

  assert.throws(() => calculateQuote({ spaceId: 'dual-studios', duration: 'two_hours' }), ValidationError);
  assert.throws(() => calculateQuote({ spaceId: 'full-complex-430', durationType: 'two_hours' }), ValidationError);

  const q80 = calculateQuote({ spaceId: 'studio-1', durationType: 'half_day', retouching_photos: 80 });
  assert.equal(q80.retouching.tier_1_photos, 80);
  assert.equal(q80.retouching.tier_2_photos, 0);
  assert.equal(q80.retouching.custom_quote_required, false);
  assert.equal(q80.breakdown_cents_ht.retouching_cents, 140000);
  assert.equal(q80.breakdown_cents_ht.total_ht_cents, 40000 + 140000);

  const q150 = calculateQuote({ spaceId: 'studio-1', durationType: 'full_day', retouching_photos: 150 });
  assert.equal(q150.retouching.photos, 150);
  assert.equal(q150.retouching.tier_1_photos, 100);
  assert.equal(q150.retouching.tier_2_photos, 50);
  assert.equal(q150.retouching.tier_1_subtotal_cents_ht, 175000);
  assert.equal(q150.retouching.tier_2_subtotal_cents_ht, 75000);
  assert.equal(q150.retouching.total_cents_ht, 250000);
  assert.equal(q150.retouching.custom_quote_required, false);
  assert.equal(q150.breakdown_cents_ht.retouching_cents, 250000);
  assert.equal(q150.breakdown_cents_ht.total_ht_cents, 80000 + 250000);
  assert.equal(q150.breakdown_cents_ht.vat_cents, 66000);
  assert.equal(q150.breakdown_cents_ht.total_ttc_cents, 396000);

  const html150 = renderQuotePrintHtml(q150);
  assert.ok(html150.includes('FR78952404028'));
  assert.ok(html150.includes('150 photos'));
  assert.ok(html150.includes('100 × 17,50 €'));
  assert.ok(html150.includes('50 × 15,00 €'));

  const q200 = calculateQuote({ spaceId: 'studio-1', durationType: 'half_day', retouchingPhotos: 200 });
  assert.equal(q200.retouching.total_cents_ht, 325000);
  assert.equal(q200.retouching.custom_quote_required, false);

  const q250 = calculateQuote({ spaceId: 'studio-1', durationType: 'half_day', retouching_photos: 250 });
  assert.equal(q250.retouching.custom_quote_required, true);
  assert.equal(q250.retouching.custom_quote_overflow_photos, 50);
  assert.equal(q250.retouching.total_cents_ht, 325000);
  assert.equal(q250.indicative_estimate, true);
  assert.ok(q250.review_reasons.some((r) => r.includes('250')));

  assert.throws(() => calculateQuote({ retouching_photos: -1 }), ValidationError);
  assert.throws(() => calculateQuote({ retouching_photos: 12.5 }), ValidationError);
});

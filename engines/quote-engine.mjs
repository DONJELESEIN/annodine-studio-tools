/**
 * Annodine Studio Universal Production Quote Engine (100% integer cents arithmetic).
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import {
  STUDIO_INFO,
  CURRENCY_RATES_BPS,
  SUBSCRIPTIONS,
  CREW_AND_CATERING,
  MULTI_DAY_DISCOUNT_SCALE,
  RETOUCHING_TIERS,
  getSpaceById,
  getEquipmentById,
  getPackById,
} from '../data/catalog.mjs';
import {
  ValidationError,
  applyBps,
  assertIntInRange,
  centsToDecimalString,
  escapeHtml,
  formatCurrencyCents,
} from '../utils/format.mjs';

const VALID_LANGS = new Set(['fr', 'en']);
const VALID_DURATIONS = new Set(['two_hours', 'half_day', 'full_day']);
const VALID_ASSISTANTS = new Set(['none', 'half_day', 'full_day']);
const VALID_CATERING_TIERS = new Set(['none', 'breakfast_coffee', 'full_day_plateau']);

function sanitizeMetaString(value, maxLen = 240) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, maxLen);
}

/**
 * Resolve pack + explicit equipment items into merged validated lines.
 * @param {string|null|undefined} packId
 * @param {Array<string|{id:string,qty?:number,quantity?:number}>|undefined} equipmentIds
 */
function resolveEquipmentSelection(packId, equipmentIds) {
  const merged = new Map();

  let selectedPack = null;
  if (packId !== undefined && packId !== null && packId !== '') {
    if (typeof packId !== 'string') {
      throw new ValidationError('Field "packId" must be a string.', 'packId');
    }
    selectedPack = getPackById(packId);
    if (!selectedPack) {
      throw new ValidationError(`Unknown equipment pack "${packId}".`, 'packId');
    }
    for (const entry of selectedPack.items) {
      merged.set(entry.id, (merged.get(entry.id) ?? 0) + entry.qty);
    }
  }

  if (equipmentIds !== undefined && equipmentIds !== null) {
    if (!Array.isArray(equipmentIds)) {
      throw new ValidationError('Field "equipmentIds" must be an array.', 'equipmentIds');
    }
    for (let i = 0; i < equipmentIds.length; i += 1) {
      const entry = equipmentIds[i];
      let id;
      let qty = 1;
      if (typeof entry === 'string') {
        id = entry;
      } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        id = entry.id;
        qty = entry.qty ?? entry.quantity ?? 1;
      } else {
        throw new ValidationError(`Invalid equipment entry at index ${i}.`, 'equipmentIds');
      }

      if (typeof id !== 'string' || !id.trim()) {
        throw new ValidationError(`Equipment ID at index ${i} must be a non-empty string.`, 'equipmentIds');
      }
      assertIntInRange(qty, `equipmentIds[${i}].qty`, 1, 20);

      const catalogItem = getEquipmentById(id);
      if (!catalogItem) {
        throw new ValidationError(`Unknown equipment ID "${id}".`, 'equipmentIds');
      }
      const nextQty = (merged.get(id) ?? 0) + qty;
      if (nextQty > 30) {
        throw new ValidationError(`Combined quantity for "${id}" cannot exceed 30.`, 'equipmentIds');
      }
      merged.set(id, nextQty);
    }
  }

  return { selectedPack, merged };
}

/**
 * Calculate a complete production quote in exact integer cents.
 * @param {object} [rawInput]
 */
export function calculateQuote(rawInput = {}) {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    throw new ValidationError('Quote input must be a JSON object.');
  }

  const lang = rawInput.lang ?? 'fr';
  if (!VALID_LANGS.has(lang)) {
    throw new ValidationError('Field "lang" must be "fr" or "en".', 'lang');
  }

  const currency = rawInput.currency ?? 'EUR';
  const fx = CURRENCY_RATES_BPS[currency];
  if (!fx) {
    throw new ValidationError('Field "currency" must be "EUR", "USD", or "GBP".', 'currency');
  }

  const spaceId = rawInput.spaceId ?? 'studio-1';
  if (typeof spaceId !== 'string') {
    throw new ValidationError('Field "spaceId" must be a string.', 'spaceId');
  }
  const space = getSpaceById(spaceId);
  if (!space) {
    throw new ValidationError(`Unknown spaceId "${spaceId}".`, 'spaceId');
  }

  const durationType = rawInput.durationType ?? rawInput.duration ?? 'full_day';
  if (!VALID_DURATIONS.has(durationType)) {
    throw new ValidationError('Field "durationType" must be "two_hours", "half_day", or "full_day".', 'durationType');
  }
  if (durationType === 'two_hours' && (space.two_hours_cents_ht === null || space.two_hours_cents_ht === undefined)) {
    throw new ValidationError('Duration "two_hours" is only available for Studio 1 and Studio 2.', 'durationType');
  }

  const days = assertIntInRange(rawInput.days ?? 1, 'days', 1, 30);

  const isWeekend = rawInput.isWeekend ?? false;
  if (typeof isWeekend !== 'boolean') {
    throw new ValidationError('Field "isWeekend" must be a boolean.', 'isWeekend');
  }

  const overtimeHours = assertIntInRange(rawInput.overtimeHours ?? 0, 'overtimeHours', 0, 40);

  const lightingAssistant = rawInput.lightingAssistant ?? 'none';
  if (!VALID_ASSISTANTS.has(lightingAssistant)) {
    throw new ValidationError('Field "lightingAssistant" must be "none", "half_day", or "full_day".', 'lightingAssistant');
  }

  const cateringGuests = assertIntInRange(rawInput.cateringGuests ?? 0, 'cateringGuests', 0, 200);
  const cateringTier = rawInput.cateringTier ?? 'none';
  if (!VALID_CATERING_TIERS.has(cateringTier)) {
    throw new ValidationError('Field "cateringTier" must be "none", "breakfast_coffee", or "full_day_plateau".', 'cateringTier');
  }

  const rawRetouchingPhotos = rawInput.retouching_photos ?? rawInput.retouchingPhotos ?? 0;
  const retouchingPhotos = assertIntInRange(rawRetouchingPhotos, 'retouching_photos', 0, 10000);

  const { selectedPack, merged } = resolveEquipmentSelection(rawInput.packId, rawInput.equipmentIds);

  // 1. Space rental calculation (integer cents)
  const baseHoursPerDay =
    durationType === 'two_hours'
      ? space.two_hours_hours
      : durationType === 'half_day'
        ? space.half_day_hours
        : space.full_day_hours;
  const totalBaseHours = baseHoursPerDay * days;
  const totalHours = totalBaseHours + overtimeHours;
  const unitSpaceCents =
    durationType === 'two_hours'
      ? space.two_hours_cents_ht
      : durationType === 'half_day'
        ? space.half_day_cents_ht
        : space.full_day_cents_ht;
  const spaceBaseCents = unitSpaceCents * days;

  // Multi-day discount (simulator indicative schedule)
  const discountTier = MULTI_DAY_DISCOUNT_SCALE.find((tier) => days >= tier.min_days) ?? null;
  const discountBps = discountTier ? discountTier.discount_bps : 0;
  const multiDayDiscountCents = discountBps > 0 ? applyBps(spaceBaseCents, discountBps) : 0;
  const spaceAfterDiscountCents = spaceBaseCents - multiDayDiscountCents;

  // Weekend surcharge (+25% verified Acuity rule)
  const weekendSurchargeBps = isWeekend ? STUDIO_INFO.weekend_surcharge_bps : 0;
  const weekendSurchargeCents = isWeekend ? applyBps(spaceAfterDiscountCents, weekendSurchargeBps) : 0;

  // Overtime hours
  const overtimeCents = overtimeHours * space.overtime_hour_cents_ht;

  const spaceSubtotalCents = spaceAfterDiscountCents + weekendSurchargeCents + overtimeCents;

  // 2. Equipment calculation (exact 66-item catalog, paid vs included free)
  const paidItems = [];
  const freeItems = [];
  let equipmentPaidCents = 0;

  for (const [id, qty] of merged.entries()) {
    const item = getEquipmentById(id);
    const lineTotalCents = item.included_free_with_studio ? 0 : item.price_cents_ht_day * qty * days;
    const record = {
      id: item.id,
      name: item.name,
      display_name: (lang==='en'?item.display_name_en:item.display_name) ?? item.name,
      category: item.category,
      qty,
      days,
      unit_cents_ht_day: item.price_cents_ht_day,
      unit_eur_ht_day: centsToDecimalString(item.price_cents_ht_day),
      line_total_cents_ht: lineTotalCents,
      line_total_eur_ht: centsToDecimalString(lineTotalCents),
      included_free_with_studio: item.included_free_with_studio,
    };
    if (item.included_free_with_studio) {
      freeItems.push(record);
    } else {
      paidItems.push(record);
      equipmentPaidCents += lineTotalCents;
    }
  }

  // 3. Crew, Catering & Optional E-Commerce Progressive Retouching (integer cents)
  const lightingAssistantUnitCents = CREW_AND_CATERING.lighting_assistant[lightingAssistant];
  const lightingAssistantCents = lightingAssistantUnitCents * days;

  const cateringUnitCents = CREW_AND_CATERING.catering_per_guest_day_cents_ht[cateringTier];
  const cateringCents = cateringTier === 'none' || cateringGuests === 0 ? 0 : cateringUnitCents * cateringGuests * days;

  const retouchTier1Count = Math.min(retouchingPhotos, RETOUCHING_TIERS.tier_1_max_photos);
  const retouchTier2Count = Math.max(
    0,
    Math.min(retouchingPhotos, RETOUCHING_TIERS.tier_2_max_photos) - RETOUCHING_TIERS.tier_1_max_photos
  );
  const retouchOverflowCount = Math.max(0, retouchingPhotos - RETOUCHING_TIERS.custom_quote_above_photos);
  const retouchCustomQuoteRequired = retouchOverflowCount > 0;
  const retouchTier1Cents = retouchTier1Count * RETOUCHING_TIERS.tier_1_unit_cents_ht;
  const retouchTier2Cents = retouchTier2Count * RETOUCHING_TIERS.tier_2_unit_cents_ht;
  const retouchingCents = retouchTier1Cents + retouchTier2Cents;

  // 4. Totals & French VAT (20% = 2000 bps)
  const totalHtCents = spaceSubtotalCents + equipmentPaidCents + lightingAssistantCents + cateringCents + retouchingCents;
  const vatCents = applyBps(totalHtCents, STUDIO_INFO.vat_rate_bps);
  const totalTtcCents = totalHtCents + vatCents;

  // 5. Currency conversion (integer cents via basis points; HT + VAT === TTC exact)
  const convertedHtCents = currency === 'EUR' ? totalHtCents : applyBps(totalHtCents, fx.rate_bps);
  const convertedVatCents = currency === 'EUR' ? vatCents : applyBps(convertedHtCents, STUDIO_INFO.vat_rate_bps);
  const convertedTtcCents = convertedHtCents + convertedVatCents;

  // 6. Subscription 6-month comparison (Standard / Avancé / Premium)
  const currentComparableHtCents = spaceSubtotalCents + equipmentPaidCents;
  const effectiveHourlyCurrentCents = totalHours > 0 ? Math.round(spaceSubtotalCents / totalHours) : 0;

  const subscriptionComparisons = SUBSCRIPTIONS.map((plan) => {
    const allocatedHoursCents = plan.hourly_cents_ht * totalHours;
    const planWeekendCents =
      isWeekend && !plan.no_weekend_surcharge
        ? applyBps(allocatedHoursCents, STUDIO_INFO.weekend_surcharge_bps)
        : 0;
    const planEquipmentCents = plan.equipment_included ? 0 : equipmentPaidCents;
    const proRataComparableHtCents = allocatedHoursCents + planWeekendCents + planEquipmentCents;
    const savingsHtCents = currentComparableHtCents - proRataComparableHtCents;
    const savingsPercent =
      currentComparableHtCents > 0 ? Math.round((savingsHtCents * 10000) / currentComparableHtCents) / 100 : 0;

    return {
      plan_id: plan.id,
      name: lang === 'fr' ? plan.name_fr : plan.name_en,
      validity_months: plan.validity_months,
      hours_included: plan.hours_included,
      pack_price_cents_ht: plan.total_cents_ht,
      outlay_savings_cents_ht: totalHours<=plan.hours_included && ['studio-1','studio-2'].includes(spaceId)
        ?currentComparableHtCents-plan.total_cents_ht-planWeekendCents-planEquipmentCents:null,
      pack_price_formatted: formatCurrencyCents(plan.total_cents_ht, 'EUR', lang),
      hourly_cents_ht: plan.hourly_cents_ht,
      no_weekend_surcharge: plan.no_weekend_surcharge,
      last_minute_cancellation: plan.last_minute_cancellation,
      equipment_included: plan.equipment_included,
      pro_rata_equivalent_cents_ht: proRataComparableHtCents,
      current_comparable_cents_ht: currentComparableHtCents,
      estimated_savings_cents_ht: savingsHtCents,
      estimated_savings_formatted: formatCurrencyCents(savingsHtCents, 'EUR', lang),
      estimated_savings_percent: savingsPercent,
      fits_within_single_pack: totalHours <= plan.hours_included,
      hours_remaining_after_shoot: Math.max(0, plan.hours_included - totalHours),
      perks: lang === 'fr' ? plan.perks_fr : plan.perks_en,
    };
  });

  const bestPlan =
    [...subscriptionComparisons]
      .filter((c) => c.estimated_savings_cents_ht > 0)
      .sort((a, b) => b.estimated_savings_cents_ht - a.estimated_savings_cents_ht)[0] ?? null;

  // 7. Transparent disclaimers
  const disclaimers = [];
  if (space.indicative_estimate) {
    disclaimers.push(
      lang === 'fr'
        ? 'Privatisation Complète 430 m² : estimation indicative soumise à confirmation écrite sur devis par Annodine Studio.'
        : 'Full Complex 430 m² Privatisation: indicative estimate subject to written studio quote confirmation by Annodine Studio.'
    );
  }
  if (discountBps > 0) {
    disclaimers.push(lang === 'fr' ? discountTier.label_fr : discountTier.label_en);
  }
  if (overtimeHours > 0) {
    disclaimers.push(
      lang === 'fr'
        ? 'Tarif des heures supplémentaires simulé à titre indicatif (confirmation lors de la réservation).'
        : 'Overtime hourly rate is an indicative simulator baseline (confirmed at booking).'
    );
  }
  if (cateringCents > 0) {
    disclaimers.push(
      lang === 'fr'
        ? 'Poste catering estimé à titre indicatif selon le niveau de prestation sélectionné.'
        : 'Catering line item is an indicative estimate based on the selected tier.'
    );
  }
  if (retouchCustomQuoteRequired) {
    disclaimers.push(
      lang === 'fr'
        ? `Retouche e-commerce (${retouchingPhotos} photos) : les 200 premières photos sont chiffrées à 3 250,00 € HT ; les ${retouchOverflowCount} photo(s) au-delà de 200 nécessitent un devis sur mesure Annodine Studio.`
        : `E-commerce retouching (${retouchingPhotos} photos): first 200 photos priced at €3,250.00 excl. VAT; ${retouchOverflowCount} photo(s) above 200 require a custom quote from Annodine Studio.`
    );
  }
  if (fx.indicative_fx) {
    disclaimers.push(
      lang === 'fr'
        ? `Conversion ${currency} indicative au taux de référence 1 EUR = ${fx.rate} ${currency}. Facturation officielle en EUR.`
        : `Indicative ${currency} conversion at reference rate 1 EUR = ${fx.rate} ${currency}. Official invoicing is in EUR.`
    );
  }
  disclaimers.push(
    lang === 'fr'
      ? 'TVA simulée à 20 %, régime à confirmer. Politique d’annulation standard : 48 h avant la prestation (annulation dernière minute incluse en formule Premium).'
      : 'Illustrative VAT at 20%, subject to confirmation. Standard cancellation policy: 48 hours notice (last-minute cancellation included with Premium subscription).'
  );

  const checks=[];
  if(cateringGuests>space.capacity_pax && cateringTier!=='none') checks.push(lang==='fr'?'Couverts au-delà de la jauge indicative. Valider les rotations et la capacité.':'Meals exceed planning capacity. Confirm rotations and occupancy.');
  if([...merged.values()].some(q=>q>1)) checks.push(lang==='fr'?'Quantités multiples à confirmer sur inventaire.':'Confirm multiple units against inventory.');
  if(retouchCustomQuoteRequired) checks.push(lang==='fr'?`Volume retouche (${retouchingPhotos} photos > 200) : devis sur mesure requis pour le surplus (${retouchOverflowCount} photos).`:`Retouching volume (${retouchingPhotos} photos > 200): custom quote required for the extra ${retouchOverflowCount} photos.`);
  if(totalHours>days*24) throw new ValidationError('More than 24 h per day.', 'overtimeHours');
  disclaimers.push(...checks);
  const needsReview=Boolean(space.indicative_estimate||discountBps||overtimeHours||cateringCents||retouchCustomQuoteRequired||checks.length||lightingAssistantUnitCents);
  const metadata = {
    client_name: sanitizeMetaString(rawInput.clientName),
    project_name: sanitizeMetaString(rawInput.projectName),
    shoot_date: sanitizeMetaString(rawInput.shootDate, 64),
    notes: sanitizeMetaString(rawInput.notes, 600),
  };

  return {
    quote_version: '1.1.0',
    generated_at: new Date().toISOString(),
    lang,
    currency,
    indicative_estimate: needsReview, review_reasons:checks,
    studio: {
      brand: STUDIO_INFO.brand,
      legal_entity: STUDIO_INFO.legal_entity,
      siren: STUDIO_INFO.siren,
      vat_number: STUDIO_INFO.vat_number,
      address: STUDIO_INFO.address,
      phone: STUDIO_INFO.phone,
      website: STUDIO_INFO.website,
    },
    space: {
      id: space.id,
      name: lang === 'fr' ? space.name_fr : space.name_en,
      area_m2: space.area_m2,
      ceiling_height_m: space.ceiling_height_m,
      capacity_pax: space.capacity_pax,
      indicative_estimate: space.indicative_estimate,
      quote_confirmation_required: space.quote_confirmation_required,
    },
    parameters: {
      spaceId,
      durationType,
      days,
      isWeekend,
      overtimeHours,
      packId: selectedPack ? selectedPack.id : null,
      lightingAssistant,
      cateringGuests,
      cateringTier,
      retouching_photos: retouchingPhotos,
      currency,
      lang,
    },
    metadata,
    hours: {
      base_hours_per_day: baseHoursPerDay,
      total_base_hours: totalBaseHours,
      overtime_hours: overtimeHours,
      total_hours: totalHours,
    },
    breakdown_cents_ht: {
      unit_space_cents: unitSpaceCents,
      space_base_cents: spaceBaseCents,
      multi_day_discount_bps: discountBps,
      multi_day_discount_percent: discountBps / 100,
      multi_day_discount_indicative: true,
      multi_day_discount_cents: multiDayDiscountCents,
      space_after_discount_cents: spaceAfterDiscountCents,
      weekend_surcharge_bps: weekendSurchargeBps,
      weekend_surcharge_percent: weekendSurchargeBps / 100,
      weekend_surcharge_cents: weekendSurchargeCents,
      overtime_unit_cents: space.overtime_hour_cents_ht,
      overtime_cents: overtimeCents,
      space_subtotal_cents: spaceSubtotalCents,
      equipment_paid_cents: equipmentPaidCents,
      equipment_free_count: freeItems.length,
      lighting_assistant_cents: lightingAssistantCents,
      catering_cents: cateringCents,
      retouching_cents: retouchingCents,
      total_ht_cents: totalHtCents,
      vat_rate_bps: STUDIO_INFO.vat_rate_bps,
      vat_rate_percent: STUDIO_INFO.vat_rate_percent,
      vat_cents: vatCents,
      total_ttc_cents: totalTtcCents,
    },
    formatted_eur: {
      space_subtotal_ht: formatCurrencyCents(spaceSubtotalCents, 'EUR', lang),
      equipment_paid_ht: formatCurrencyCents(equipmentPaidCents, 'EUR', lang),
      lighting_assistant_ht: formatCurrencyCents(lightingAssistantCents, 'EUR', lang),
      catering_ht: formatCurrencyCents(cateringCents, 'EUR', lang),
      retouching_ht: formatCurrencyCents(retouchingCents, 'EUR', lang),
      total_ht: formatCurrencyCents(totalHtCents, 'EUR', lang),
      vat: formatCurrencyCents(vatCents, 'EUR', lang),
      total_ttc: formatCurrencyCents(totalTtcCents, 'EUR', lang),
      total_ht_decimal: centsToDecimalString(totalHtCents),
      vat_decimal: centsToDecimalString(vatCents),
      total_ttc_decimal: centsToDecimalString(totalTtcCents),
    },
    retouching: {
      photos: retouchingPhotos,
      tier_1_photos: retouchTier1Count,
      tier_1_unit_cents_ht: RETOUCHING_TIERS.tier_1_unit_cents_ht,
      tier_1_subtotal_cents_ht: retouchTier1Cents,
      tier_2_photos: retouchTier2Count,
      tier_2_unit_cents_ht: RETOUCHING_TIERS.tier_2_unit_cents_ht,
      tier_2_subtotal_cents_ht: retouchTier2Cents,
      custom_quote_overflow_photos: retouchOverflowCount,
      custom_quote_required: retouchCustomQuoteRequired,
      total_cents_ht: retouchingCents,
      total_formatted_eur_ht: formatCurrencyCents(retouchingCents, 'EUR', lang),
      note: lang === 'fr' ? RETOUCHING_TIERS.note_fr : RETOUCHING_TIERS.note_en,
    },
    currency_conversion: {
      currency,
      rate_bps: fx.rate_bps,
      rate: fx.rate,
      indicative_fx: fx.indicative_fx,
      total_ht_cents: convertedHtCents,
      vat_cents: convertedVatCents,
      total_ttc_cents: convertedTtcCents,
      formatted_ht: formatCurrencyCents(convertedHtCents, currency, lang),
      formatted_vat: formatCurrencyCents(convertedVatCents, currency, lang),
      formatted_ttc: formatCurrencyCents(convertedTtcCents, currency, lang),
    },
    equipment: {
      pack_id: selectedPack ? selectedPack.id : null,
      pack_name: selectedPack ? (lang === 'fr' ? selectedPack.name_fr : selectedPack.name_en) : null,
      paid_items: paidItems,
      free_items: freeItems,
      paid_total_cents_ht: equipmentPaidCents,
      free_items_included_badge: freeItems.length > 0,
    },
    subscription_comparison: {
      applicable_to_standard_studios: space.id === 'studio-1' || space.id === 'studio-2',
      note:
        space.id === 'studio-1' || space.id === 'studio-2'
          ? lang === 'fr'
            ? 'Comparaison calculée au prorata des heures réservées par rapport aux formules 6 mois Annodine Studio.'
            : 'Comparison calculated pro-rata on booked hours against Annodine Studio 6-month subscriptions.'
          : lang === 'fr'
            ? 'Note : les formules d’abonnement 6 mois s’appliquent principalement aux réservations Studio 1 / Studio 2 ; comparaison fournie à titre indicatif.'
            : 'Note: 6-month subscriptions primarily apply to Studio 1 / Studio 2 bookings; comparison provided for reference.',
      effective_hourly_current_cents_ht: effectiveHourlyCurrentCents,
      best_plan_id: bestPlan ? bestPlan.plan_id : null,
      best_plan_savings_cents_ht: bestPlan ? bestPlan.estimated_savings_cents_ht : 0,
      plans: subscriptionComparisons,
    },
    disclaimers,
  };
}

/**
 * Render a strictly XSS-escaped, print-ready client HTML quote document.
 * @param {ReturnType<typeof calculateQuote>} quote
 * @returns {string}
 */
export function renderQuotePrintHtml(quote) {
  if (!quote || typeof quote !== 'object' || !quote.breakdown_cents_ht) {
    throw new ValidationError('Invalid quote object passed to renderQuotePrintHtml.');
  }

  const isFr = quote.lang !== 'en';
  const b = quote.breakdown_cents_ht;
  const t = isFr
    ? {
        docTitle: 'Estimation de Production — Annodine Studio',
        badge: quote.indicative_estimate ? 'ESTIMATION INDICATIVE — CONFIRMATION REQUISE' : 'ESTIMATION DE PRODUCTION',
        client: 'Client',
        project: 'Projet',
        shootDate: 'Date souhaitée',
        space: 'Espace sélectionné',
        duration: 'Durée',
        lineItem: 'Poste',
        details: 'Détails',
        amountHt: 'Montant HT (EUR)',
        spaceBase: 'Location espace (tarif de base)',
        discount: `Remise multi-jours (-${b.multi_day_discount_percent} %, indicatif)`,
        weekend: `Majoration week-end (+${b.weekend_surcharge_percent} %)`,
        overtime: `Heures supplémentaires (${quote.hours.overtime_hours} h)`,
        equipmentPaid: 'Matériel loué (références payantes)',
        assistant: 'Assistant lumière',
        catering: 'Catering équipe (indicatif)',
        retouching: 'Retouche e-commerce dégressive',
        totalHt: 'TOTAL HT',
        vat: `TVA (${b.vat_rate_percent} %)`,
        totalTtc: 'TOTAL TTC',
        converted: `Équivalent indicatif (${quote.currency})`,
        freeGearTitle: 'Matériel inclus gratuitement avec le studio (0 €)',
        paidGearTitle: 'Détail du matériel payant sélectionné',
        subsTitle: 'Comparaison Abonnements 6 Mois Annodine Studio',
        notesTitle: 'Notes de production',
        disclaimersTitle: 'Mentions & Conditions',
        includedFree: 'Inclus (0 €)',
      }
    : {
        docTitle: 'Production Estimate — Annodine Studio',
        badge: quote.indicative_estimate ? 'INDICATIVE ESTIMATE — CONFIRMATION REQUIRED' : 'PRODUCTION ESTIMATE',
        client: 'Client',
        project: 'Project',
        shootDate: 'Target Date',
        space: 'Selected Space',
        duration: 'Duration',
        lineItem: 'Line Item',
        details: 'Details',
        amountHt: 'Amount excl. VAT (EUR)',
        spaceBase: 'Studio space rental (base rate)',
        discount: `Multi-day discount (-${b.multi_day_discount_percent}%, indicative)`,
        weekend: `Weekend surcharge (+${b.weekend_surcharge_percent}%)`,
        overtime: `Overtime hours (${quote.hours.overtime_hours}h)`,
        equipmentPaid: 'Paid equipment rental',
        assistant: 'Lighting assistant',
        catering: 'Crew catering (indicative)',
        retouching: 'Progressive e-commerce retouching',
        totalHt: 'SUBTOTAL EXCL. VAT',
        vat: `French VAT (${b.vat_rate_percent}%)`,
        totalTtc: 'TOTAL INCL. VAT',
        converted: `Indicative conversion (${quote.currency})`,
        freeGearTitle: 'Equipment Included Free with Studio (€0)',
        paidGearTitle: 'Selected Paid Equipment Breakdown',
        subsTitle: '6-Month Subscription Savings Comparison',
        notesTitle: 'Production Notes',
        disclaimersTitle: 'Terms & Disclaimers',
        includedFree: 'Included (€0)',
      };

  const rows = [
    `<tr><td>${escapeHtml(t.spaceBase)}</td><td>${escapeHtml(quote.space.name)} · ${quote.parameters.days} × ${quote.hours.base_hours_per_day}h</td><td class="num">${escapeHtml(formatCurrencyCents(b.space_base_cents, 'EUR', quote.lang))}</td></tr>`,
  ];

  if (b.multi_day_discount_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.discount)}</td><td>${quote.parameters.days} ${isFr ? 'jours' : 'days'}</td><td class="num">-${escapeHtml(formatCurrencyCents(b.multi_day_discount_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.weekend_surcharge_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.weekend)}</td><td>${isFr ? 'Barème week-end' : 'Weekend rate'}</td><td class="num">${escapeHtml(formatCurrencyCents(b.weekend_surcharge_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.overtime_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.overtime)}</td><td>${quote.hours.overtime_hours} h</td><td class="num">${escapeHtml(formatCurrencyCents(b.overtime_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.equipment_paid_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.equipmentPaid)}</td><td>${quote.equipment.paid_items.length} ${isFr ? 'référence(s)' : 'item(s)'}</td><td class="num">${escapeHtml(formatCurrencyCents(b.equipment_paid_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.lighting_assistant_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.assistant)}</td><td>${escapeHtml(quote.parameters.lightingAssistant)} × ${quote.parameters.days}</td><td class="num">${escapeHtml(formatCurrencyCents(b.lighting_assistant_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.catering_cents > 0) {
    rows.push(
      `<tr><td>${escapeHtml(t.catering)}</td><td>${escapeHtml(quote.parameters.cateringTier)} · ${quote.parameters.cateringGuests} pax × ${quote.parameters.days}</td><td class="num">${escapeHtml(formatCurrencyCents(b.catering_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }
  if (b.retouching_cents > 0 && quote.retouching) {
    const r = quote.retouching;
    const tierParts = [];
    if (r.tier_1_photos > 0) tierParts.push(`${r.tier_1_photos} × 17,50 €`);
    if (r.tier_2_photos > 0) tierParts.push(`${r.tier_2_photos} × 15,00 €`);
    if (r.custom_quote_required) {
      tierParts.push(
        isFr
          ? `+ ${r.custom_quote_overflow_photos} sur devis`
          : `+ ${r.custom_quote_overflow_photos} custom quote`
      );
    }
    rows.push(
      `<tr><td>${escapeHtml(t.retouching)}</td><td>${r.photos} ${isFr ? 'photos' : 'photos'} (${escapeHtml(tierParts.join(' · '))})</td><td class="num">${escapeHtml(formatCurrencyCents(b.retouching_cents, 'EUR', quote.lang))}</td></tr>`
    );
  }

  const paidGearSection =
    quote.equipment.paid_items.length > 0
      ? `<section><h2>${escapeHtml(t.paidGearTitle)}</h2><ul>${quote.equipment.paid_items
          .map(
            (i) =>
              `<li>${escapeHtml(i.display_name ?? i.name)} × ${i.qty} (${i.days}${quote.lang==='en'?'d':'j'}) — <strong>${escapeHtml(formatCurrencyCents(i.line_total_cents_ht, 'EUR', quote.lang))}</strong></li>`
          )
          .join('')}</ul></section>`
      : '';

  const freeGearSection =
    quote.equipment.free_items.length > 0
      ? `<section><h2>${escapeHtml(t.freeGearTitle)}</h2><ul>${quote.equipment.free_items
          .map((i) => `<li>${escapeHtml(i.display_name ?? i.name)} × ${i.qty} — <span class="badge-free">${escapeHtml(t.includedFree)}</span></li>`)
          .join('')}</ul></section>`
      : '';

  const subsRows = quote.subscription_comparison.plans
    .map(
      (p) =>
        `<tr><td>${escapeHtml(p.name)}</td><td>${p.hours_included}h (${escapeHtml(p.pack_price_formatted)})</td><td class="num">${escapeHtml(formatCurrencyCents(p.pro_rata_equivalent_cents_ht, 'EUR', quote.lang))}</td><td class="num">${escapeHtml(p.estimated_savings_formatted)}</td></tr>`
    )
    .join('');

  const metaItems = [
    quote.metadata.client_name ? `<div><strong>${escapeHtml(t.client)}:</strong> ${escapeHtml(quote.metadata.client_name)}</div>` : '',
    quote.metadata.project_name ? `<div><strong>${escapeHtml(t.project)}:</strong> ${escapeHtml(quote.metadata.project_name)}</div>` : '',
    quote.metadata.shoot_date ? `<div><strong>${escapeHtml(t.shootDate)}:</strong> ${escapeHtml(quote.metadata.shoot_date)}</div>` : '',
    `<div><strong>${escapeHtml(t.space)}:</strong> ${escapeHtml(quote.space.name)} (${quote.space.area_m2} m² · H ${quote.space.ceiling_height_m} m)</div>`,
    `<div><strong>${escapeHtml(t.duration)}:</strong> ${quote.parameters.days} × ${quote.hours.base_hours_per_day}h${quote.hours.overtime_hours > 0 ? ` + ${quote.hours.overtime_hours}h` : ''} (${quote.hours.total_hours}h total)</div>`,
  ]
    .filter(Boolean)
    .join('');

  const notesBlock = quote.metadata.notes
    ? `<section><h2>${escapeHtml(t.notesTitle)}</h2><p>${escapeHtml(quote.metadata.notes)}</p></section>`
    : '';

  const fxBlock =
    quote.currency !== 'EUR'
      ? `<tr class="fx-row"><td colspan="2">${escapeHtml(t.converted)} (1 EUR = ${escapeHtml(quote.currency_conversion.rate)} ${escapeHtml(quote.currency)})</td><td class="num">${escapeHtml(quote.currency_conversion.formatted_ttc)} TTC</td></tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(quote.lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(t.docTitle)}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;color:#111;margin:0;padding:24px;background:#fff}
    .sheet{max-width:860px;margin:0 auto}
    header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:16px}
    h1{margin:0 0 4px;font-size:20px}h2{font-size:14px;margin:18px 0 8px}
    .meta-studio{font-size:12px;color:#444}.badge{font-size:11px;font-weight:700;border:1px solid #111;padding:4px 8px;display:inline-block}
    .grid-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 16px;font-size:13px;margin-bottom:16px}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px}
    th,td{border-bottom:1px solid #ddd;padding:7px 6px;text-align:left}.num{text-align:right;white-space:nowrap}
    .total-row td{font-weight:700;border-top:2px solid #111}.disclaimers{font-size:11px;color:#444;border-top:1px solid #ccc;padding-top:10px}
    @media print{body{padding:0}}
  </style>
</head>
<body>
  <div class="sheet">
    <header>
      <div>
        <h1>${escapeHtml(quote.studio.brand)}</h1>
        <div class="meta-studio">${escapeHtml(quote.studio.legal_entity)} · SIREN ${escapeHtml(quote.studio.siren)} · TVA ${escapeHtml(quote.studio.vat_number ?? STUDIO_INFO.vat_number)}</div>
        <div class="meta-studio">${escapeHtml(quote.studio.address)}</div>
        <div class="meta-studio">${escapeHtml(quote.studio.phone)} · ${escapeHtml(quote.studio.website)}</div>
      </div>
      <div data-layout="quote26924">
        <div class="badge">${escapeHtml(t.badge)}</div>
        <div class="meta-studio" data-layout="quote27040">${escapeHtml(quote.generated_at.slice(0, 10))}</div>
      </div>
    </header>

    <div class="grid-meta">${metaItems}</div>

    <table>
      <thead>
        <tr>
          <th>${escapeHtml(t.lineItem)}</th>
          <th>${escapeHtml(t.details)}</th>
          <th class="num">${escapeHtml(t.amountHt)}</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('\n        ')}
        <tr class="total-row"><td colspan="2">${escapeHtml(t.totalHt)}</td><td class="num">${escapeHtml(quote.formatted_eur.total_ht)}</td></tr>
        <tr><td colspan="2">${escapeHtml(t.vat)}</td><td class="num">${escapeHtml(quote.formatted_eur.vat)}</td></tr>
        <tr class="total-row"><td colspan="2">${escapeHtml(t.totalTtc)}</td><td class="num">${escapeHtml(quote.formatted_eur.total_ttc)}</td></tr>
        ${fxBlock}
      </tbody>
    </table>

    ${paidGearSection}
    ${freeGearSection}

    <section>
      <h2>${escapeHtml(t.subsTitle)}</h2>
      <table>
        <thead>
          <tr>
            <th>${isFr ? 'Formule' : 'Plan'}</th>
            <th>${isFr ? 'Volume' : 'Allowance'}</th>
            <th class="num">${isFr ? 'Coût prorata HT' : 'Pro-rata excl. VAT'}</th>
            <th class="num">${isFr ? 'Économie estimée HT' : 'Est. Savings excl. VAT'}</th>
          </tr>
        </thead>
        <tbody>${subsRows}</tbody>
      </table>
    </section>

    ${notesBlock}

    <section class="disclaimers">
      <strong>${escapeHtml(t.disclaimersTitle)}</strong>
      <ul>${quote.disclaimers.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
    </section>
  </div>
</body>
</html>`;
}

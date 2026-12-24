import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCallSheet,
  generateDualStageCallSheet,
  generateModelRelease,
  generateLocationChecklist,
  generateStudioTechnicalRider,
  generateProductionDocument,
} from '../engines/production-docs-engine.mjs';
import { ValidationError } from '../utils/format.mjs';

test('generateCallSheet works in FR and EN with verified studio address, transit, gear, and XSS safety', () => {
  for (const lang of ['fr', 'en']) {
    const doc = generateCallSheet({
      lang,
      spaceId: 'studio-2',
      productionTitle: 'Campagne <script>x</script> Automne',
      clientName: 'Maison "Lumière" & Co',
      shootDate: '2026-12-28',
      callTime: '08:30',
      wrapTime: '18:30',
      crew: [{ role: 'DP', name: '<b>Camille</b>', phone: '+33 6 00 00 00 00' }],
      equipmentIds: ['profoto-pro-d3', 'v-flat'],
      specialNotes: '<img src=x onerror=alert(1)>',
    });

    assert.equal(doc.document_type, 'call_sheet');
    assert.equal(doc.lang, lang);
    assert.equal(doc.data.location.address, '6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine, France');
    assert.ok(doc.markdown.includes('M4 Porte de Clignancourt'));
    assert.ok(doc.markdown.includes('M13 Garibaldi'));
    assert.ok(doc.markdown.includes('M14 Mairie de Saint-Ouen'));
    assert.ok(doc.markdown.includes('Profoto Pro-D3'));
    assert.ok(doc.markdown.includes('V-Flat'));
    assert.ok(!doc.printHtml.includes('<script>'));
    assert.ok(!doc.printHtml.includes('<img src=x'));
    assert.ok(doc.printHtml.includes('&lt;script&gt;x&lt;/script&gt;'));
  }
});

test('generateModelRelease works in FR and EN with mandatory legal disclaimer and paid/TFP modes', () => {
  const frPaid = generateModelRelease({
    lang: 'fr',
    modelName: 'Modèle Exemple',
    photographerOrBrand: 'Maison Parisienne',
    projectTitle: 'Lookbook SS27',
    compensationType: 'paid',
    compensationAmountEur: 650,
    usageMedia: ['Web', 'Print', 'Social'],
    duration: '2 ans',
    territory: 'Europe',
  });
  assert.equal(frPaid.document_type, 'model_release');
  assert.ok(frPaid.data.legal_disclaimer.includes('Modèle indicatif ne constituant pas un conseil juridique'));
  assert.ok(frPaid.markdown.includes('Modèle indicatif ne constituant pas un conseil juridique'));
  assert.ok(frPaid.printHtml.includes('Modèle indicatif ne constituant pas un conseil juridique'));
  assert.ok(frPaid.markdown.includes('650 €'));

  const enTfp = generateModelRelease({
    lang: 'en',
    modelName: '<script>evil</script>',
    photographerOrBrand: 'Editorial Studio',
    projectTitle: 'Test Shoot',
    compensationType: 'tfp',
  });
  assert.ok(enTfp.data.legal_disclaimer.includes('Informational template, not legal advice'));
  assert.ok(enTfp.markdown.includes('TFP'));
  assert.ok(!enTfp.printHtml.includes('<script>evil</script>'));
});

test('generateLocationChecklist works in FR and EN with 16A, 48h cancellation, ERP, and Ecoprod checks', () => {
  for (const lang of ['fr', 'en']) {
    const doc = generateLocationChecklist({
      lang,
      spaceId: 'full-complex-430',
      eventType: 'showroom_popup',
      clientName: 'Fashion House',
      projectTitle: 'Paris Fashion Week Showroom',
      expectedGuests: 150,
      hasHeavyLighting: true,
      hasSoundSystem: true,
      hasCatering: true,
    });
    assert.equal(doc.document_type, 'location_checklist');
    assert.equal(doc.lang, lang);
    assert.equal(doc.data.sections.length, 5);
    assert.equal(doc.data.capacity_warning, false);
    assert.ok(doc.markdown.includes('16A'));
    assert.ok(doc.markdown.includes('48'));
    assert.ok(doc.markdown.includes('Ecoprod'));
    assert.ok(doc.printHtml.includes('<!DOCTYPE html>'));
  }

  // Over-capacity warning check on Studio 1 (15 pax)
  const overCap = generateLocationChecklist({
    lang: 'fr',
    spaceId: 'studio-1',
    eventType: 'photo_shoot',
    expectedGuests: 25,
  });
  assert.equal(overCap.data.capacity_warning, true);
});

test('generateStudioTechnicalRider works in FR and EN and honestly marks unmeasured specs', () => {
  for (const lang of ['fr', 'en']) {
    const rider = generateStudioTechnicalRider(lang);
    assert.equal(rider.document_type, 'technical_rider');
    assert.equal(rider.lang, lang);
    assert.equal(rider.data.spaces.length, 4);
    assert.equal(rider.data.equipment_summary.total_references, 66);
    assert.equal(rider.data.equipment_summary.included_free_count, 29);
    assert.equal(rider.data.equipment_summary.paid_rental_count, 37);
    assert.ok(rider.markdown.includes('952 404 028'));
    assert.ok(rider.markdown.includes(lang==='fr'?'À confirmer sur site':'To be confirmed on site'));
    if(lang==='en') assert.doesNotMatch(rider.markdown,/Journée|½j|À confirmer sur site/);
    assert.ok(rider.data.unmeasured_fields_honesty_table.length >= 6);
  }
});

test('generateDualStageCallSheet manages Studio 1 (90m²) + Studio 2 (150m²) and detects overlapping crew & critical gear conflicts with XSS safety', () => {
  // 1. Conflict-free sequential handoff (10:00-12:00 on S1, 12:00-14:00 on S2)
  const cleanDoc = generateDualStageCallSheet({
    lang: 'fr',
    productionTitle: 'Campagne Double Plateau Propre',
    clientName: 'Maison Claire',
    shootDate: '2026-12-29',
    studio1: {
      schedule: [
        {
          startTime: '10:00',
          endTime: '12:00',
          activity: 'Lookbook Studio 1',
          photographer: 'Camille Laurent',
          model: 'Inès Moreau',
          equipmentIds: ['eizo-cran-coloriage-led-ils-24'],
        },
      ],
    },
    studio2: {
      schedule: [
        {
          startTime: '12:00',
          endTime: '14:00',
          activity: 'Campagne Studio 2',
          photographer: 'Camille Laurent',
          model: 'Inès Moreau',
          equipmentIds: ['eizo-cran-coloriage-led-ils-24'],
        },
      ],
    },
  });
  assert.equal(cleanDoc.document_type, 'dual_stage_call_sheet');
  assert.equal(cleanDoc.data.studio1.area_m2, 90);
  assert.equal(cleanDoc.data.studio2.area_m2, 150);
  assert.equal(cleanDoc.data.location.total_area_m2, 240);
  assert.equal(cleanDoc.data.conflict_summary.has_conflicts, false);
  assert.equal(cleanDoc.data.conflict_summary.total_conflicts, 0);
  assert.equal(cleanDoc.data.conflict_summary.status, 'clear');

  // 2. Overlapping simultaneous conflicts across Photographer, Model, HMC, Lighting Assistant & Critical Gear + XSS payloads
  for (const lang of ['fr', 'en']) {
    const conflictDoc = generateDualStageCallSheet({
      lang,
      productionTitle: 'Double Shoot <script>alert(1)</script>',
      clientName: 'Brand "Dual" & Co',
      shootDate: '2026-12-30',
      studio1: {
        lead: '<b>Lead S1</b>',
        schedule: [
          {
            startTime: '10:00',
            endTime: '12:30',
            activity: 'E-Com Studio 1 <img src=x onerror=1>',
            photographer: 'Camille Laurent',
            model: 'Inès Moreau',
            hmc: 'Léa Petit',
            lightingAssistant: 'Hugo Bernard',
            equipmentIds: ['eizo-cran-coloriage-led-ils-24', 'profoto-pro-d3'],
          },
        ],
      },
      studio2: {
        schedule: [
          {
            startTime: '11:00',
            endTime: '13:30',
            activity: 'Campagne Vidéo Studio 2',
            crew: [
              { role: 'Photographe', name: 'camille laurent' }, // case/whitespace match
              { role: 'Mannequin', name: 'Ines Moreau' }, // accent-insensitive match
              { role: 'HMC', name: 'Lea Petit' },
              { role: 'Assistant Lumière', name: 'Hugo Bernard' },
            ],
            equipmentIds: ['eizo-cran-coloriage-led-ils-24', 'profoto-pro-d3'],
          },
        ],
      },
      specialNotes: '<script>xss()</script>',
    });

    assert.equal(conflictDoc.data.conflict_summary.has_conflicts, true);
    assert.equal(conflictDoc.data.conflict_summary.status, 'conflict_detected');
    assert.equal(conflictDoc.data.conflict_summary.person_conflicts, 4);
    assert.equal(conflictDoc.data.conflict_summary.equipment_conflicts, 2);
    assert.equal(conflictDoc.data.conflict_summary.total_conflicts, 6);

    // Every overlapping conflict has exact 90 min overlap (11:00 -> 12:30)
    for (const c of conflictDoc.data.conflicts) {
      assert.equal(c.overlap_start, '11:00');
      assert.equal(c.overlap_end, '12:30');
      assert.equal(c.overlap_minutes, 90);
    }
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_role === 'photographer'));
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_role === 'model'));
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_role === 'hmc'));
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_role === 'lighting_assistant'));
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_id === 'eizo-cran-coloriage-led-ils-24'));
    assert.ok(conflictDoc.data.conflicts.some((c) => c.resource_id === 'profoto-pro-d3'));

    // Markdown & XSS-safe Print HTML checks
    assert.ok(conflictDoc.markdown.includes('Eizo ColorEdge 24" LED'));
    assert.ok(!conflictDoc.printHtml.includes('<script>'));
    assert.ok(!conflictDoc.printHtml.includes('<img src=x'));
    assert.ok(conflictDoc.printHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(conflictDoc.printHtml.includes('Eizo ColorEdge 24&quot; LED'));
  }

  // 3. Stage-level shared critical gear conflict (dotation journée Studio 1 vs Studio 2)
  const stagePoolDoc = generateDualStageCallSheet({
    lang: 'fr',
    studio1: {
      equipmentIds: ['manfrotto-425b-girafe-mega-boom'],
      schedule: [{ startTime: '09:00', endTime: '17:00', activity: 'Studio 1 Full Day' }],
    },
    studio2: {
      equipmentIds: ['manfrotto-425b-girafe-mega-boom'],
      schedule: [{ startTime: '10:00', endTime: '18:00', activity: 'Studio 2 Full Day' }],
    },
  });
  assert.equal(stagePoolDoc.data.conflict_summary.has_conflicts, true);
  assert.equal(stagePoolDoc.data.conflict_summary.equipment_conflicts, 1);
  assert.equal(stagePoolDoc.data.conflicts[0].scope, 'cross_stage_day_pool');
  assert.equal(stagePoolDoc.data.conflicts[0].overlap_start, '10:00');
  assert.equal(stagePoolDoc.data.conflicts[0].overlap_end, '17:00');

  // Invalid time validation
  assert.throws(
    () =>
      generateDualStageCallSheet({
        studio1: { schedule: [{ startTime: '14:00', endTime: '12:00', activity: 'Inverted' }] },
      }),
    ValidationError
  );
  assert.throws(
    () =>
      generateDualStageCallSheet({
        studio2: { schedule: [{ startTime: '99:99', endTime: '12:00', activity: 'Bad time' }] },
      }),
    ValidationError
  );
});

test('generateProductionDocument dispatches all 5 types and rejects invalid inputs', () => {
  for (const type of ['call_sheet', 'dual_stage_call_sheet', 'model_release', 'location_checklist', 'technical_rider']) {
    const res = generateProductionDocument({ type, lang: 'en' });
    assert.equal(res.document_type, type);
    assert.equal(res.lang, 'en');
  }
  assert.throws(() => generateProductionDocument({ type: 'invoice' }), ValidationError);
  assert.throws(() => generateProductionDocument({ type: 'call_sheet', lang: 'de' }), ValidationError);
  assert.throws(() => generateModelRelease({ compensationType: 'crypto' }), ValidationError);
});

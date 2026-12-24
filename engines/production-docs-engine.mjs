/**
 * Annodine Studio Bilingual (FR + EN) Production Documents Engine.
 * Generates Call Sheets, Model Releases, Pre-Production / Event 400m² Checklists,
 * and the Official 430m² Studio Technical Rider in JSON, Markdown, and XSS-safe Print HTML.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import {
  STUDIO_INFO,
  SPACES,
  SUBSCRIPTIONS,
  CATALOG_METADATA,
  EQUIPMENT_CATEGORIES,
  getSpaceById,
  getEquipmentById,
} from '../data/catalog.mjs';
import { ValidationError, escapeHtml, formatCurrencyCents } from '../utils/format.mjs';

const VALID_LANGS = new Set(['fr', 'en']);
const VALID_DOC_TYPES = new Set([
  'call_sheet',
  'dual_stage_call_sheet',
  'model_release',
  'location_checklist',
  'technical_rider',
]);

function assertLang(lang) {
  const normalized = lang ?? 'fr';
  if (!VALID_LANGS.has(normalized)) {
    throw new ValidationError('Field "lang" must be "fr" or "en".', 'lang');
  }
  return normalized;
}

function cleanStr(value, fallback = '', maxLen = 300) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  return String(value).trim().slice(0, maxLen);
}

function wrapPrintHtml({ lang, title, subtitle, bodyHtml, footerNote }) {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;color:#111;margin:0;padding:24px;background:#fff}
    .doc{max-width:880px;margin:0 auto}
    header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:16px}
    h1{margin:0 0 4px;font-size:20px}h2{font-size:14px;margin:18px 0 8px}
    .sub{font-size:12px;color:#444}.box{border:1px solid #ddd;padding:10px 12px;margin-bottom:14px;font-size:13px}
    .callout{border:1px solid #b91c1c;background:#fef2f2;padding:10px 12px;margin-bottom:14px;font-size:13px}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px}
    th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}
    footer{margin-top:20px;border-top:1px solid #ccc;padding-top:10px;font-size:11px;color:#555}
    @media print{body{padding:0}}
  </style>
</head>
<body>
  <div class="doc">
    <header>
      <div>
        <h1>${escapeHtml(title)}</h1>
        <div class="sub">${escapeHtml(subtitle)}</div>
      </div>
      <div class="sub" data-layout="docs1681">
        <strong>${escapeHtml(STUDIO_INFO.brand)}</strong><br/>
        ${escapeHtml(STUDIO_INFO.address)}<br/>
        ${escapeHtml(STUDIO_INFO.phone)} · SIREN ${escapeHtml(STUDIO_INFO.siren)} · TVA ${escapeHtml(STUDIO_INFO.vat_number)}
      </div>
    </header>
    ${bodyHtml}
    <footer>${escapeHtml(footerNote)}</footer>
  </div>
</body>
</html>`;
}

/**
 * 1. Generate a Bilingual Call Sheet (Feuille de Service FR / EN).
 * @param {object} [input]
 */
export function generateCallSheet(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Call sheet input must be an object.');
  }
  const lang = assertLang(input.lang);
  const isFr = lang === 'fr';

  const spaceId = input.spaceId ?? 'studio-1';
  const space = getSpaceById(spaceId);
  if (!space) {
    throw new ValidationError(`Unknown spaceId "${spaceId}".`, 'spaceId');
  }

  const productionTitle = cleanStr(input.productionTitle, isFr ? 'Production Studio' : 'Studio Production');
  const clientName = cleanStr(input.clientName, isFr ? 'À confirmer' : 'TBD');
  const shootDate = cleanStr(input.shootDate, new Date().toISOString().slice(0, 10), 64);
  const callTime = cleanStr(input.callTime, '09:00', 32);
  const wrapTime = cleanStr(input.wrapTime, '19:00', 32);
  const emergencyContact = cleanStr(input.emergencyContact, isFr ? 'Urgences France : 112 / SAMU : 15 / Pompiers : 18' : 'France Emergency: 112 / Medical: 15 / Fire: 18');
  const parkingNotes = cleanStr(
    input.parkingNotes,
    isFr
      ? 'Accès plain-pied rue Eugène Berthoud pour déchargement matériel (largeur exacte porte camion [À confirmer sur site]).'
      : 'Ground-floor load-in on Rue Eugène Berthoud (exact truck loading door width [To be confirmed on site]).'
  );
  const specialNotes = cleanStr(input.specialNotes, '');

  const defaultSchedule = isFr
    ? [
        { time: callTime, activity: 'Ouverture studio & accueil équipe / café', notes: 'Accès plain-pied PMR' },
        { time: '09:30', activity: 'Installation lumière, fonds & poste tethering', notes: 'Vérification lignes 16A' },
        { time: '10:30', activity: 'Début des prises de vues — Session Matin', notes: '' },
        { time: '13:00', activity: 'Pause déjeuner équipe', notes: '' },
        { time: '14:00', activity: 'Reprise des prises de vues — Session Après-midi', notes: '' },
        { time: '18:00', activity: 'Dernier look / contrôle backup & sélection', notes: '' },
        { time: wrapTime, activity: 'Wrap, rangement matériel & état des lieux', notes: 'Restitution studio' },
      ]
    : [
        { time: callTime, activity: 'Studio doors open, crew arrival & coffee', notes: 'Ground-floor PMR access' },
        { time: '09:30', activity: 'Lighting setup, backdrops & tethering cart', notes: 'Verify 16A power lines' },
        { time: '10:30', activity: 'First shot — Morning Session', notes: '' },
        { time: '13:00', activity: 'Crew lunch break', notes: '' },
        { time: '14:00', activity: 'Resume shooting — Afternoon Session', notes: '' },
        { time: '18:00', activity: 'Final setup / data backup & QC', notes: '' },
        { time: wrapTime, activity: 'Wrap, gear check-in & studio handback', notes: 'Leave space clear' },
      ];

  const schedule = Array.isArray(input.schedule) && input.schedule.length > 0
    ? input.schedule.map((row) => ({
        time: cleanStr(row?.time, '--:--', 32),
        activity: cleanStr(row?.activity, '', 200),
        notes: cleanStr(row?.notes, '', 200),
      }))
    : fitCallWindow(defaultSchedule,callTime,wrapTime);

  const crew = Array.isArray(input.crew)
    ? input.crew.map((member) => ({
        role: cleanStr(member?.role, isFr ? 'Équipe' : 'Crew', 100),
        name: cleanStr(member?.name, isFr ? 'À confirmer' : 'TBD', 120),
        phone: cleanStr(member?.phone, '', 64),
        callTime: cleanStr(member?.callTime, callTime, 32),
      }))
    : [];

  const equipmentList = [];
  if (Array.isArray(input.equipmentIds)) {
    for (const entry of input.equipmentIds) {
      const id = typeof entry === 'string' ? entry : entry?.id;
      const qty = typeof entry === 'object' && entry !== null ? Number(entry.qty ?? entry.quantity ?? 1) : 1;
      const found = getEquipmentById(id);
      if (!found) {
        throw new ValidationError(`Unknown equipment ID "${id}" in call sheet.`, 'equipmentIds');
      }
      equipmentList.push({
        id: found.id,
        name: found.name,
        display_name: found.display_name ?? found.name,
        qty: Number.isInteger(qty) && qty > 0 ? qty : 1,
        included_free_with_studio: found.included_free_with_studio,
        price_eur_ht_day: found.price_eur_ht_day,
      });
    }
  }

  const safetyNotes = isFr
    ? [
        'Accès plain-pied PMR aux plateaux principaux et espaces communs (Studio 2 avec mezzanine / R+1).',
        'Respecter les limites de charge électrique sur circuits 16A (3 000 W continu conseillé par ligne).',
        'Issue de secours dégagée en permanence ; pas de flammes nues ni fumée lourde sans accord préalable.',
        `Urgences : ${emergencyContact}.`,
      ]
    : [
        'Ground-floor PMR access to main shooting stages and common areas (Studio 2 includes mezzanine / 1st floor).',
        'Observe 16A electrical circuit limits (3,000W safe continuous load per circuit).',
        'Keep fire exits clear at all times; no open flames or heavy haze without prior studio clearance.',
        `Emergency: ${emergencyContact}.`,
      ];

  const data = {
    production_title: productionTitle,
    client_name: clientName,
    shoot_date: shootDate,
    call_time: callTime,
    wrap_time: wrapTime,
    location: {
      brand: STUDIO_INFO.brand,
      space_id: space.id,
      space_name: isFr ? space.name_fr : space.name_en,
      area_m2: space.area_m2,
      ceiling_height_m: space.ceiling_height_m,
      capacity_pax: space.capacity_pax,
      address: STUDIO_INFO.address,
      district: isFr ? STUDIO_INFO.district_label : STUDIO_INFO.district_label_en,
      transit: STUDIO_INFO.transit,
      phone: STUDIO_INFO.phone,
      ground_floor: true,
      pmr_accessible: true,
    },
    schedule,
    crew,
    equipment: equipmentList,
    parking_and_load_in: parkingNotes,
    safety_notes: safetyNotes,
    special_notes: specialNotes,
  };

  const mdLines = [
    `# ${isFr ? 'FEUILLE DE SERVICE (CALL SHEET)' : 'PRODUCTION CALL SHEET'} — ${productionTitle}`,
    '',
    `- **${isFr ? 'Client' : 'Client'}**: ${clientName}`,
    `- **${isFr ? 'Date' : 'Shoot Date'}**: ${shootDate}`,
    `- **${isFr ? 'Horaires' : 'Hours'}**: Call ${callTime} → Wrap ${wrapTime}`,
    `- **${isFr ? 'Studio' : 'Venue'}**: ${STUDIO_INFO.brand} — ${data.location.space_name} (${space.area_m2} m², H ${space.ceiling_height_m} m, ${space.capacity_pax} pax)`,
    `- **${isFr ? 'Adresse' : 'Address'}**: ${STUDIO_INFO.address} (${data.location.district})`,
    `- **${isFr ? 'Accès Métro' : 'Metro Access'}**: ${STUDIO_INFO.transit.join(' · ')}`,
    `- **${isFr ? 'Contact Studio' : 'Studio Phone'}**: ${STUDIO_INFO.phone}`,
    '',
    `## ${isFr ? 'Planning Horaire' : 'Daily Schedule'}`,
    ...schedule.map((s) => `- **${s.time}** — ${s.activity}${s.notes ? ` _(${s.notes})_` : ''}`),
    '',
    `## ${isFr ? 'Équipe' : 'Crew List'}`,
    ...(crew.length > 0
      ? crew.map((c) => `- **${c.role}**: ${c.name}${c.phone ? ` · ${c.phone}` : ''} (Call ${c.callTime})`)
      : [`- ${isFr ? 'À compléter par la production.' : 'To be completed by production.'}`]),
    '',
    `## ${isFr ? 'Matériel Sélectionné' : 'Selected Equipment'}`,
    ...(equipmentList.length > 0
      ? equipmentList.map(
          (e) =>
            `- ${e.name} × ${e.qty} — ${
              e.included_free_with_studio
                ? isFr
                  ? 'Inclus gratuitement (0 €)'
                  : 'Included free (€0)'
                : `${e.price_eur_ht_day} € HT/j`
            }`
        )
      : [`- ${isFr ? 'Aucun équipement spécifique pré-sélectionné (29 références incluses sur place).' : 'No specific rental items pre-selected (29 studio items included free on site).'}`]),
    '',
    `## ${isFr ? 'Accès, Parking & Sécurité' : 'Access, Load-in & Safety'}`,
    `- ${parkingNotes}`,
    ...safetyNotes.map((n) => `- ${n}`),
  ];
  if (specialNotes) {
    mdLines.push('', `## ${isFr ? 'Notes Spécifiques' : 'Special Notes'}`, specialNotes);
  }

  const bodyHtml = `
    <div class="box">
      <strong>${isFr ? 'Client' : 'Client'}:</strong> ${escapeHtml(clientName)} ·
      <strong>${isFr ? 'Date' : 'Date'}:</strong> ${escapeHtml(shootDate)} ·
      <strong>Call / Wrap:</strong> ${escapeHtml(callTime)} – ${escapeHtml(wrapTime)}<br/>
      <strong>${isFr ? 'Plateau' : 'Stage'}:</strong> ${escapeHtml(data.location.space_name)} (${space.area_m2} m² · H ${space.ceiling_height_m} m · ${space.capacity_pax} pax)<br/>
      <strong>${isFr ? 'Métro' : 'Metro'}:</strong> ${escapeHtml(STUDIO_INFO.transit.join(' · '))} (${escapeHtml(data.location.district)})
    </div>
    <h2>${isFr ? 'Planning Horaire' : 'Schedule'}</h2>
    <table>
      <thead><tr><th>${isFr ? 'Heure' : 'Time'}</th><th>${isFr ? 'Activité' : 'Activity'}</th><th>${isFr ? 'Notes' : 'Notes'}</th></tr></thead>
      <tbody>${schedule.map((s) => `<tr><td><strong>${escapeHtml(s.time)}</strong></td><td>${escapeHtml(s.activity)}</td><td>${escapeHtml(s.notes)}</td></tr>`).join('')}</tbody>
    </table>
    <h2>${isFr ? 'Équipe' : 'Crew'}</h2>
    ${
      crew.length > 0
        ? `<table><thead><tr><th>${isFr ? 'Poste' : 'Role'}</th><th>${isFr ? 'Nom' : 'Name'}</th><th>${isFr ? 'Téléphone' : 'Phone'}</th><th>Call</th></tr></thead><tbody>${crew
            .map((c) => `<tr><td>${escapeHtml(c.role)}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.phone)}</td><td>${escapeHtml(c.callTime)}</td></tr>`)
            .join('')}</tbody></table>`
        : `<p>${escapeHtml(isFr ? 'Liste équipe à compléter.' : 'Crew roster to be completed.')}</p>`
    }
    <h2>${isFr ? 'Matériel' : 'Equipment'}</h2>
    ${
      equipmentList.length > 0
        ? `<ul>${equipmentList
            .map(
              (e) =>
                `<li>${escapeHtml(e.name)} × ${e.qty} — ${escapeHtml(
                  e.included_free_with_studio
                    ? isFr
                      ? 'Inclus (0 €)'
                      : 'Included (€0)'
                    : `${e.price_eur_ht_day} € HT/j`
                )}</li>`
            )
            .join('')}</ul>`
        : `<p>${escapeHtml(isFr ? '29 références de matériel studio incluses gratuitement sur place.' : '29 studio equipment items included free on site.')}</p>`
    }
    <h2>${isFr ? 'Logistique, PMR & Sécurité' : 'Logistics, PMR & Safety'}</h2>
    <ul>
      <li>${escapeHtml(parkingNotes)}</li>
      ${safetyNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
    </ul>
    ${specialNotes ? `<h2>${isFr ? 'Notes' : 'Notes'}</h2><p>${escapeHtml(specialNotes)}</p>` : ''}
  `;

  return {
    document_type: 'call_sheet',
    lang,
    generated_at: new Date().toISOString(),
    studio: STUDIO_INFO.brand,
    data,
    markdown: mdLines.join('\n'),
    printHtml: wrapPrintHtml({
      lang,
      title: `${isFr ? 'Feuille de Service' : 'Call Sheet'} — ${productionTitle}`,
      subtitle: `${clientName} · ${shootDate}`,
      bodyHtml,
      footerNote: `${STUDIO_INFO.brand} (${STUDIO_INFO.legal_entity}, SIREN ${STUDIO_INFO.siren}) · ${STUDIO_INFO.address}`,
    }),
  };
}

/**
 * 2. Generate a Bilingual Model Release (Autorisation de Droit à l'Image FR / EN).
 * Includes the mandatory legal disclaimer.
 * @param {object} [input]
 */
export function generateModelRelease(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Model release input must be an object.');
  }
  const lang = assertLang(input.lang);
  const isFr = lang === 'fr';

  const compensationType = input.compensationType ?? 'paid';
  if (compensationType !== 'paid' && compensationType !== 'tfp') {
    throw new ValidationError('Field "compensationType" must be "paid" or "tfp".', 'compensationType');
  }

  const modelName = cleanStr(input.modelName, isFr ? '[Nom et Prénom du Modèle]' : '[Model Full Name]');
  const modelBirthDate = cleanStr(input.modelBirthDate, isFr ? '[Date de naissance]' : '[Date of Birth]', 64);
  const modelAddress = cleanStr(input.modelAddress, isFr ? '[Adresse postale]' : '[Postal Address]');
  const modelEmail = cleanStr(input.modelEmail, isFr ? '[Email]' : '[Email]', 160);
  const photographerOrBrand = cleanStr(input.photographerOrBrand, isFr ? '[Photographe / Marque / Producteur]' : '[Photographer / Brand / Producer]');
  const projectTitle = cleanStr(input.projectTitle, isFr ? '[Nom du Projet / Campagne]' : '[Project / Campaign Title]');
  const shootDate = cleanStr(input.shootDate, new Date().toISOString().slice(0, 10), 64);
  const shootLocation = cleanStr(input.shootLocation, `${STUDIO_INFO.brand}, ${STUDIO_INFO.address}`);
  const duration = cleanStr(input.duration, isFr ? '3 ans à compter de la première diffusion' : '3 years from first publication', 120);
  const territory = cleanStr(input.territory, isFr ? 'Monde entier (y compris supports numériques)' : 'Worldwide (including digital media)', 120);
  const compensationAmountEur =
    input.compensationAmountEur !== undefined && input.compensationAmountEur !== null && input.compensationAmountEur !== ''
      ? String(input.compensationAmountEur)
      : '';
  const minorGuardianName = cleanStr(input.minorGuardianName, '', 160);

  const defaultMedia = isFr
    ? ['Site web officiel', 'Réseaux sociaux', 'Presse & Relations Publiques', 'Supports imprimés / Lookbook']
    : ['Official website', 'Social media channels', 'Press & PR', 'Print collateral / Lookbook'];
  const usageMedia = Array.isArray(input.usageMedia) && input.usageMedia.length > 0
    ? input.usageMedia.map((m) => cleanStr(m, '', 120)).filter(Boolean)
    : defaultMedia;

  const legalDisclaimerFr = 'Modèle indicatif ne constituant pas un conseil juridique.';
  const legalDisclaimerEn = 'Informational template, not legal advice.';
  const legalDisclaimer = isFr
    ? `${legalDisclaimerFr} (${legalDisclaimerEn})`
    : `${legalDisclaimerEn} (${legalDisclaimerFr})`;

  const compensationClause =
    compensationType === 'tfp'
      ? isFr
        ? 'Collaboration non rémunérée (TFP — Time For Print / échange de visuels) : les photographies et/ou vidéos sélectionnées sont remises au modèle pour son book personnel non commercial.'
        : 'Unpaid collaboration (TFP — Time For Print): selected photographs and/or clips are delivered to the Model for personal, non-commercial portfolio use.'
      : isFr
        ? `Prestation rémunérée${compensationAmountEur ? ` d’un montant convenu de ${compensationAmountEur} €` : ' selon les conditions contractuelles ou le cachet convenu séparément entre les parties'}.`
        : `Paid engagement${compensationAmountEur ? ` for an agreed fee of €${compensationAmountEur}` : ' subject to the separate fee agreement or booking confirmation between the parties'}.`;

  const data = {
    legal_disclaimer: legalDisclaimer,
    legal_disclaimer_fr: legalDisclaimerFr,
    legal_disclaimer_en: legalDisclaimerEn,
    model: {
      name: modelName,
      birth_date: modelBirthDate,
      address: modelAddress,
      email: modelEmail,
      minor_guardian_name: minorGuardianName || null,
    },
    beneficiary: {
      photographer_or_brand: photographerOrBrand,
    },
    project: {
      title: projectTitle,
      shoot_date: shootDate,
      shoot_location: shootLocation,
    },
    rights_scope: {
      usage_media: usageMedia,
      duration,
      territory,
      compensation_type: compensationType,
      compensation_amount_eur: compensationAmountEur || null,
      compensation_clause: compensationClause,
    },
  };

  const mdLines = [
    `# ${isFr ? "AUTORISATION D'EXPLOITATION DU DROIT À L'IMAGE" : 'MODEL IMAGE RIGHTS RELEASE'}`,
    '',
    `> **${legalDisclaimer}**`,
    '',
    `## ${isFr ? '1. Parties' : '1. Parties'}`,
    `- **${isFr ? 'Modèle' : 'Model'}**: ${modelName} (${isFr ? 'né(e) le' : 'DOB'}: ${modelBirthDate})`,
    `- **${isFr ? 'Adresse / Email' : 'Address / Email'}**: ${modelAddress} · ${modelEmail}`,
    ...(minorGuardianName ? [`- **${isFr ? 'Représentant légal (modèle mineur)' : 'Legal Guardian (Minor Model)'}**: ${minorGuardianName}`] : []),
    `- **${isFr ? 'Bénéficiaire (Photographe / Marque)' : 'Beneficiary (Photographer / Brand)'}**: ${photographerOrBrand}`,
    '',
    `## ${isFr ? '2. Séance & Projet' : '2. Shoot & Project'}`,
    `- **${isFr ? 'Projet' : 'Project'}**: ${projectTitle}`,
    `- **${isFr ? 'Date' : 'Shoot Date'}**: ${shootDate}`,
    `- **${isFr ? 'Lieu' : 'Location'}**: ${shootLocation}`,
    '',
    `## ${isFr ? "3. Étendue de l'Autorisation" : '3. Scope of Rights Granted'}`,
    `- **${isFr ? 'Supports autorisés' : 'Authorized Media'}**: ${usageMedia.join(', ')}`,
    `- **${isFr ? 'Durée' : 'Duration'}**: ${duration}`,
    `- **${isFr ? 'Territoire' : 'Territory'}**: ${territory}`,
    `- **${isFr ? 'Contrepartie' : 'Compensation'}**: ${compensationClause}`,
    '',
    isFr
      ? `Le Modèle autorise ${photographerOrBrand} à fixer, reproduire, diffuser et communiquer au public son image captée lors de la séance désignée ci-dessus, dans le strict respect des supports, de la durée et du territoire précisés, à l’exclusion de toute utilisation portant atteinte à la dignité, à la vie privée ou à la réputation du Modèle.`
      : `The Model hereby authorizes ${photographerOrBrand} to capture, reproduce, publish, and distribute the Model's likeness recorded during the shoot specified above, strictly within the authorized media, duration, and territory stated, excluding any defamatory use or use infringing privacy or personal dignity.`,
    '',
    `## ${isFr ? '4. Signatures' : '4. Signatures'}`,
    `- ${isFr ? 'Fait à Saint-Ouen-sur-Seine, le' : 'Signed in Saint-Ouen-sur-Seine on'} ${shootDate}`,
    `- ${isFr ? 'Signature du Modèle (précédée de « Lu et approuvé »)' : 'Model Signature'}: ____________________________`,
    `- ${isFr ? 'Signature du Bénéficiaire' : 'Beneficiary Signature'}: ____________________________`,
  ];

  const bodyHtml = `
    <div class="callout"><strong>${escapeHtml(legalDisclaimer)}</strong></div>
    <h2>${isFr ? '1. Identification des Parties' : '1. Parties'}</h2>
    <div class="box">
      <strong>${isFr ? 'Modèle' : 'Model'}:</strong> ${escapeHtml(modelName)} (${isFr ? 'né(e) le' : 'DOB'}: ${escapeHtml(modelBirthDate)})<br/>
      <strong>${isFr ? 'Coordonnées' : 'Contact'}:</strong> ${escapeHtml(modelAddress)} · ${escapeHtml(modelEmail)}<br/>
      ${minorGuardianName ? `<strong>${isFr ? 'Représentant légal' : 'Legal Guardian'}:</strong> ${escapeHtml(minorGuardianName)}<br/>` : ''}
      <strong>${isFr ? 'Bénéficiaire' : 'Beneficiary'}:</strong> ${escapeHtml(photographerOrBrand)}
    </div>
    <h2>${isFr ? '2. Séance Photographique / Vidéo' : '2. Photo / Video Session'}</h2>
    <ul>
      <li><strong>${isFr ? 'Projet' : 'Project'}:</strong> ${escapeHtml(projectTitle)}</li>
      <li><strong>${isFr ? 'Date' : 'Date'}:</strong> ${escapeHtml(shootDate)}</li>
      <li><strong>${isFr ? 'Lieu' : 'Location'}:</strong> ${escapeHtml(shootLocation)}</li>
    </ul>
    <h2>${isFr ? '3. Droits Cédés & Contrepartie' : '3. Scope & Compensation'}</h2>
    <ul>
      <li><strong>${isFr ? 'Supports' : 'Media'}:</strong> ${escapeHtml(usageMedia.join(', '))}</li>
      <li><strong>${isFr ? 'Durée' : 'Duration'}:</strong> ${escapeHtml(duration)}</li>
      <li><strong>${isFr ? 'Territoire' : 'Territory'}:</strong> ${escapeHtml(territory)}</li>
      <li><strong>${isFr ? 'Contrepartie' : 'Compensation'}:</strong> ${escapeHtml(compensationClause)}</li>
    </ul>
    <p>${escapeHtml(
      isFr
        ? `Le Modèle autorise ${photographerOrBrand} à fixer, reproduire et diffuser son image dans les limites ci-dessus, à l’exclusion de toute utilisation portant atteinte à la vie privée ou à la dignité.`
        : `The Model authorizes ${photographerOrBrand} to record, reproduce, and distribute their likeness within the limits above, excluding any use harming personal privacy or dignity.`
    )}</p>
    <div class="sig-grid">
      <div class="sig-box"><strong>${isFr ? 'Modèle (Lu et approuvé)' : 'Model Signature'}</strong><br/><span class="sub">${escapeHtml(modelName)}</span></div>
      <div class="sig-box"><strong>${isFr ? 'Bénéficiaire' : 'Beneficiary Signature'}</strong><br/><span class="sub">${escapeHtml(photographerOrBrand)}</span></div>
    </div>
  `;

  return {
    document_type: 'model_release',
    lang,
    generated_at: new Date().toISOString(),
    studio: STUDIO_INFO.brand,
    data,
    markdown: mdLines.join('\n'),
    printHtml: wrapPrintHtml({
      lang,
      title: isFr ? "Autorisation de Droit à l'Image" : 'Model Image Rights Release',
      subtitle: `${projectTitle} · ${shootDate}`,
      bodyHtml,
      footerNote: legalDisclaimer,
    }),
  };
}

/**
 * 3. Generate a Bilingual Pre-Production & Event 400m² Checklist / Framework Agreement.
 * @param {object} [input]
 */
export function generateLocationChecklist(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Location checklist input must be an object.');
  }
  const lang = assertLang(input.lang);
  const isFr = lang === 'fr';

  const spaceId = input.spaceId ?? 'full-complex-430';
  const space = getSpaceById(spaceId);
  if (!space) {
    throw new ValidationError(`Unknown spaceId "${spaceId}".`, 'spaceId');
  }

  const validEvents = new Set(['photo_shoot', 'video_shoot', 'showroom_popup', 'corporate_event']);
  const eventType = input.eventType ?? 'showroom_popup';
  if (!validEvents.has(eventType)) {
    throw new ValidationError(
      'Field "eventType" must be "photo_shoot", "video_shoot", "showroom_popup", or "corporate_event".',
      'eventType'
    );
  }

  const clientName = cleanStr(input.clientName, isFr ? '[Client / Agence]' : '[Client / Agency]');
  const projectTitle = cleanStr(input.projectTitle, isFr ? '[Opération / Tournage]' : '[Production / Event]');
  const shootDate = cleanStr(input.shootDate, new Date().toISOString().slice(0, 10), 64);
  const expectedGuests = Number.isInteger(input.expectedGuests) && input.expectedGuests > 0 ? input.expectedGuests : space.capacity_pax;
  const hasHeavyLighting = Boolean(input.hasHeavyLighting);
  const hasSoundSystem = Boolean(input.hasSoundSystem);
  const hasCatering = Boolean(input.hasCatering);

  const isLargeEvent = space.id === 'full-complex-430' || eventType === 'showroom_popup' || eventType === 'corporate_event' || expectedGuests > 35;

  const sections = [
    {
      id: 'access_logistics',
      title: isFr ? '1. Accès Plain-Pied, PMR & Logistique' : '1. Ground-Floor Access, PMR & Load-In',
      items: isFr
        ? [
            'Accès plain-pied PMR aux plateaux principaux et parties communes (6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine ; Studio 2 avec entresol et R+1).',
            'Accès transports en commun pour l’équipe et les invités : M4 Porte de Clignancourt / M13 Garibaldi / M14 Mairie de Saint-Ouen.',
            'Valider les dimensions des décors/véhicules avant arrivée (largeur porte camion exacte : [À confirmer sur site]).',
            'Prévoir protection des sols en cas d’installation scénographique lourde ou mobilier volumineux.',
          ]
        : [
            'Ground-floor PMR access to main stages and common areas (6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine; Studio 2 includes mezzanine and 1st floor).',
            'Public transit for crew & guests: M4 Porte de Clignancourt / M13 Garibaldi / M14 Mairie de Saint-Ouen.',
            'Confirm set/truck dimensions ahead of load-in (exact truck loading door width: [To be confirmed on site]).',
            'Provide floor protection for heavy scenic builds, racks, or bulky furniture.',
          ],
    },
    {
      id: 'electrical_power',
      title: isFr ? '2. Puissance Électrique 16A & Sécurité Plateau' : '2. 16A Electrical Power & Stage Safety',
      items: isFr
        ? [
            'Répartir les projecteurs continus et équipements (steamer, régie, café) pour ne pas dépasser 3 000 W continu par circuit 16A (3 680 W max disjoncteur).',
            hasHeavyLighting
              ? 'ALERTE ÉCLAIRAGE LOURD : vérifier le plan de répartition multi-lignes 16A et confirmer besoin triphasé 32A ([À confirmer sur site]).'
              : 'Pour les configurations standard LED/flash, privilégier les sources LED haute efficacité ou flashs sur batterie.',
            'Maintenir un cheminement câble sécurisé (passe-câbles / gaffer) dans les zones de passage.',
          ]
        : [
            'Balance continuous lights and auxiliaries (steamer, tethering, coffee) below 3,000W continuous per 16A circuit (3,680W breaker max).',
            hasHeavyLighting
              ? 'HEAVY LIGHTING FLAG: verify multi-circuit 16A balancing and confirm any 32A three-phase needs ([To be confirmed on site]).'
              : 'For standard LED/strobe setups, prioritize high-efficiency LEDs or battery strobes.',
            'Keep all floor cables taped or covered with cable ramps across walkways.',
          ],
    },
    {
      id: 'booking_cancellation',
      title: isFr ? '3. Conditions de Réservation & Politique Annulation 48h' : '3. Booking Terms & 48-Hour Cancellation Policy',
      items: isFr
        ? [
            'Horaires standards : Lun–Ven 9h00–19h00 ; week-end sur demande avec majoration +25 %.',
            'Politique d’annulation standard : préavis minimum 48 h avant la prestation (annulation dernière minute incluse uniquement avec l’Abonnement Premium 6 mois).',
            'Attestation d’assurance Responsabilité Civile Professionnelle (RC Pro) de la société de production ou de l’organisateur exigée avant entrée dans les lieux.',
            'État des lieux d’entrée et de sortie ; restitution du studio propre et libre de tout décor.',
          ]
        : [
            'Standard hours: Mon–Fri 09:00–19:00; weekends on request with +25% surcharge.',
            'Standard cancellation policy: 48 hours minimum notice (last-minute cancellation included with 6-month Premium Subscription only).',
            'Proof of production/event general liability insurance (RC Pro) required prior to load-in.',
            'Check-in and check-out walkthrough; venue returned clean and clear of set pieces.',
          ],
    },
    {
      id: 'erp_acoustics_event',
      title: isFr ? '4. Checklist ERP, Capacité & Acoustique (Événements jusqu’à 430 m²)' : '4. ERP Compliance, Capacity & Acoustics (Events up to 430 m²)',
      items: isFr
        ? [
            `Capacité déclarée pour ${space.name_fr} : jusqu’à ${space.capacity_pax} personnes (effectif prévu : ${expectedGuests} pax${expectedGuests > space.capacity_pax ? ' — DÉPASSEMENT CAPACITÉ, PASSER SUR PRIVATISATION SUPÉRIEURE' : ''}).`,
            isLargeEvent
              ? 'Événement / Showroom 430 m² (120–170 pax) : valider plan d’implantation, issues de secours dégagées, sécurité SSIAP / agents d’accueil si requis, et devis confirmé.'
              : 'Respect strict de la jauge plateau et maintien des dégagements de sécurité.',
            hasSoundSystem
              ? 'Sonorisation active : limiter les niveaux sonores en façade et respecter le voisinage résidentiel/professionnel (isolation dB exacte : [À confirmer sur site]).'
              : 'Respect du voisinage lors des chargements/déchargements matinaux ou tardifs.',
            hasCatering
              ? 'Traiteur / Catering : zone office dédiée, gestion chaîne du froid, zéro cuisson flamme nue sans validation préalable.'
              : 'Consommation alimentaire autorisée dans les zones dédiées hors plateaux et fonds papier.',
          ]
        : [
            `Declared capacity for ${space.name_en}: up to ${space.capacity_pax} pax (planned headcount: ${expectedGuests} pax${expectedGuests > space.capacity_pax ? ' — EXCEEDS CAPACITY, UPGRADE SPACE PRIVATISATION' : ''}).`,
            isLargeEvent
              ? '430 m² Event / Showroom (120–170 pax): confirm floorplan, unobstructed fire exits, security/host staffing if required, and signed quote.'
              : 'Observe stage occupancy limit and keep emergency exits unobstructed.',
            hasSoundSystem
              ? 'PA / Sound system: control sound pressure levels and observe neighborhood quiet hours (exact dB rating: [To be confirmed on site]).'
              : 'Observe neighborhood noise etiquette during early load-in or late wrap.',
            hasCatering
              ? 'Catering: dedicated prep area, cold-chain compliance, no open-flame cooking without prior written approval.'
              : 'Food and beverages restricted to designated hospitality areas away from paper backdrops.',
          ],
    },
    {
      id: 'ecoprod',
      title: isFr ? '5. Engagements Écoproduction (Ecoprod)' : '5. Sustainable Production Commitments (Ecoprod)',
      items: isFr
        ? [
            'Éclairage basse consommation : parc LED continu disponible sur place (Amaran 200X S, 300C inclus gratuitement ; Aputure 600D Pro, Nanlite Forza 500B II).',
            'Réduction transport matériel : 66 références disponibles directement sur site (dont 29 incluses), limitant les allers-retours camions.',
            'Mobilité bas-carbone : accès direct métro M4, M13 et M14.',
            'Tri sélectif des déchets, réutilisation des fonds/décors lorsque possible et vaisselle réutilisable recommandée pour le catering.',
          ]
        : [
            'Low-power lighting: on-site continuous LED fleet (Amaran 200X S & 300C included free; Aputure 600D Pro, Nanlite Forza 500B II).',
            'Reduced gear transport emissions: 66 equipment items available directly on site (29 included free), avoiding extra courier vans.',
            'Low-carbon crew transit: direct metro access via M4, M13, and M14.',
            'Waste sorting, reuse of backdrops/props where possible, and reusable tableware recommended for catering.',
          ],
    },
  ];

  const data = {
    client_name: clientName,
    project_title: projectTitle,
    shoot_date: shootDate,
    event_type: eventType,
    space: {
      id: space.id,
      name: isFr ? space.name_fr : space.name_en,
      area_m2: space.area_m2,
      capacity_pax: space.capacity_pax,
    },
    expected_guests: expectedGuests,
    capacity_warning: expectedGuests > space.capacity_pax,
    flags: { hasHeavyLighting, hasSoundSystem, hasCatering, isLargeEvent },
    sections,
  };

  const mdLines = [
    `# ${isFr ? 'CHECKLIST PRÉ-PRODUCTION & CONTRAT-CADRE STUDIO' : 'PRE-PRODUCTION & STUDIO VENUE CHECKLIST'} — ${projectTitle}`,
    '',
    `- **${isFr ? 'Client' : 'Client'}**: ${clientName}`,
    `- **${isFr ? 'Date' : 'Date'}**: ${shootDate}`,
    `- **${isFr ? 'Espace' : 'Space'}**: ${data.space.name} (${space.area_m2} m² · max ${space.capacity_pax} pax)`,
    `- **${isFr ? 'Effectif prévu' : 'Expected Attendance'}**: ${expectedGuests} pax`,
    '',
    ...sections.flatMap((sec) => [`## ${sec.title}`, ...sec.items.map((item) => `- [ ] ${item}`), '']),
  ];

  const bodyHtml = `
    <div class="box">
      <strong>${isFr ? 'Client' : 'Client'}:</strong> ${escapeHtml(clientName)} ·
      <strong>${isFr ? 'Date' : 'Date'}:</strong> ${escapeHtml(shootDate)} ·
      <strong>${isFr ? 'Type' : 'Type'}:</strong> ${escapeHtml(eventType)}<br/>
      <strong>${isFr ? 'Espace' : 'Space'}:</strong> ${escapeHtml(data.space.name)} (${space.area_m2} m² · max ${space.capacity_pax} pax) ·
      <strong>${isFr ? 'Effectif prévu' : 'Planned Pax'}:</strong> ${expectedGuests}
    </div>
    ${
      data.capacity_warning
        ? `<div class="callout"><strong>${escapeHtml(
            isFr
              ? `Attention : effectif prévu (${expectedGuests} pax) supérieur à la capacité de ${space.name_fr} (${space.capacity_pax} pax).`
              : `Warning: expected headcount (${expectedGuests} pax) exceeds ${space.name_en} capacity (${space.capacity_pax} pax).`
          )}</strong></div>`
        : ''
    }
    ${sections
      .map(
        (sec) =>
          `<h2>${escapeHtml(sec.title)}</h2><ul>${sec.items.map((i) => `<li>&#9744; ${escapeHtml(i)}</li>`).join('')}</ul>`
      )
      .join('')}
  `;

  return {
    document_type: 'location_checklist',
    lang,
    generated_at: new Date().toISOString(),
    studio: STUDIO_INFO.brand,
    data,
    markdown: mdLines.join('\n'),
    printHtml: wrapPrintHtml({
      lang,
      title: isFr ? 'Checklist Pré-Production & Événement' : 'Pre-Production & Event Checklist',
      subtitle: `${projectTitle} · ${clientName} · ${shootDate}`,
      bodyHtml,
      footerNote: `${STUDIO_INFO.brand} (${STUDIO_INFO.legal_entity}, SIREN ${STUDIO_INFO.siren}) · ${STUDIO_INFO.address}`,
    }),
  };
}

/**
 * 4. Generate the Official 430 m² Studio Technical Rider (Fiche Technique Officielle FR / EN).
 * Marks unverified physical measurements honestly as "[À confirmer sur site]".
 * @param {'fr'|'en'} [lang='fr']
 */
export function generateStudioTechnicalRider(lang = 'fr') {
  const validLang = assertLang(lang);
  const isFr = validLang === 'fr';
  const tbcTag = isFr ? '[À confirmer sur site]' : '[To be confirmed on site]';

  const unmeasuredSpecs = [
    {
      field: isFr ? 'Largeur / hauteur exacte porte de déchargement camion' : 'Exact truck loading door width / height',
      value: tbcTag,
    },
    {
      field: isFr ? 'Puissance électrique triphasée (32A / 63A)' : 'Three-phase electrical power (32A / 63A)',
      value: tbcTag,
    },
    {
      field: isFr ? 'Orientation magnétique exacte des verrières / baies (compas)' : 'Exact compass bearing of skylights / courtyard glazing',
      value: tbcTag,
    },
    {
      field: isFr ? 'Charge admissible accroche plafond / rigging' : 'Ceiling rigging load capacity',
      value: tbcTag,
    },
    {
      field: isFr ? 'Indice d’isolation acoustique mesuré (dB)' : 'Measured acoustic isolation rating (dB)',
      value: tbcTag,
    },
    {
      field: isFr ? 'Débit fibre symétrique mesuré (Mbps / Gbps)' : 'Measured symmetric fiber bandwidth (Mbps / Gbps)',
      value: tbcTag,
    },
  ];

  const data = {
    studio: {
      brand: STUDIO_INFO.brand,
      legal_entity: STUDIO_INFO.legal_entity,
      siren: STUDIO_INFO.siren,
      vat_number: STUDIO_INFO.vat_number,
      address: STUDIO_INFO.address,
      coordinates: STUDIO_INFO.coordinates,
      common_areas: STUDIO_INFO.common_areas,
      district: isFr ? STUDIO_INFO.district_label : STUDIO_INFO.district_label_en,
      transit: STUDIO_INFO.transit,
      phone: STUDIO_INFO.phone,
      website: STUDIO_INFO.website,
      opening_hours: isFr
        ? `${STUDIO_INFO.opening_hours.weekdays_fr} · ${STUDIO_INFO.opening_hours.weekend_fr}`
        : `${STUDIO_INFO.opening_hours.weekdays_en} · ${STUDIO_INFO.opening_hours.weekend_en}`,
      total_complex_area_m2: STUDIO_INFO.total_complex_area_m2,
      accessibility: STUDIO_INFO.accessibility,
    },
    spaces: SPACES.map((s) => ({
      id: s.id,
      name: isFr ? s.name_fr : s.name_en,
      area_m2: s.area_m2,
      ceiling_height_m: s.ceiling_height_m,
      capacity_pax: s.capacity_pax,
      ground_floor: s.ground_floor,
      pmr_accessible: s.pmr_accessible,
      natural_light: s.natural_light,
      half_day_eur_ht: formatCurrencyCents(s.half_day_cents_ht, 'EUR', validLang),
      full_day_eur_ht: formatCurrencyCents(s.full_day_cents_ht, 'EUR', validLang),
      indicative_estimate: s.indicative_estimate,
    })),
    equipment_summary: {
      source_url: CATALOG_METADATA.source,
      total_references: CATALOG_METADATA.count,
      included_free_count: CATALOG_METADATA.included_free_count,
      paid_rental_count: CATALOG_METADATA.paid_count,
      categories: EQUIPMENT_CATEGORIES.map((c) => ({
        id: c.id,
        label: isFr ? c.label_fr : c.label_en,
      })),
    },
    subscriptions_6_months: SUBSCRIPTIONS.map((sub) => ({
      id: sub.id,
      name: isFr ? sub.name_fr : sub.name_en,
      hours_included: sub.hours_included,
      total_eur_ht: formatCurrencyCents(sub.total_cents_ht, 'EUR', validLang),
      hourly_eur_ht: formatCurrencyCents(sub.hourly_cents_ht, 'EUR', validLang),
      perks: isFr ? sub.perks_fr : sub.perks_en,
    })),
    crew_options: {
      lighting_assistant_half_day: formatCurrencyCents(30000, 'EUR', validLang),
      lighting_assistant_full_day: formatCurrencyCents(50000, 'EUR', validLang),
    },
    unmeasured_fields_honesty_table: unmeasuredSpecs,
  };

  const mdLines = [
    `# ${isFr ? 'FICHE TECHNIQUE OFFICIELLE 430 m² — ANNODINE STUDIO' : 'OFFICIAL 430 m² TECHNICAL RIDER — ANNODINE STUDIO'}`,
    '',
    `- **${isFr ? 'Entité' : 'Entity'}**: ${STUDIO_INFO.legal_entity} (SIREN ${STUDIO_INFO.siren} · ${isFr ? 'TVA' : 'VAT'} ${STUDIO_INFO.vat_number})`,
    `- **${isFr ? 'Adresse' : 'Address'}**: ${STUDIO_INFO.address} (${data.studio.district}) · GPS IGN ${STUDIO_INFO.coordinates.latitude}, ${STUDIO_INFO.coordinates.longitude}`,
    `- **${isFr ? 'Parties communes (More Architecture & Design)' : 'Common areas (More Architecture & Design)'}**: ${isFr ? `Hall d'accueil ${STUDIO_INFO.common_areas.reception_hall_m2} m² · Couloir ${STUDIO_INFO.common_areas.corridor_length_m} m × ${STUDIO_INFO.common_areas.corridor_width_m} m` : `Reception hall ${STUDIO_INFO.common_areas.reception_hall_m2} m² · Corridor ${STUDIO_INFO.common_areas.corridor_length_m} m × ${STUDIO_INFO.common_areas.corridor_width_m} m`}`,
    `- **${isFr ? 'Métro' : 'Transit'}**: ${STUDIO_INFO.transit.join(' · ')}`,
    `- **${isFr ? 'Téléphone / Site' : 'Phone / Website'}**: ${STUDIO_INFO.phone} · ${STUDIO_INFO.website}`,
    `- **${isFr ? 'Horaires' : 'Hours'}**: ${data.studio.opening_hours}`,
    `- **${isFr ? 'Accessibilité' : 'Accessibility'}**: ${isFr ? 'Accès plain-pied PMR aux plateaux principaux et espaces communs (Studio 2 sur 3 niveaux avec mezzanine/R+1), lumière naturelle, sans cyclorama béton fixe' : 'Ground-floor PMR access to main stages & common areas (Studio 2 spans 3 levels with mezzanine/1st floor), natural daylight, no fixed concrete cyclorama'}`,
    '',
    `## ${isFr ? 'Espaces & tarifs HT' : 'Spaces & rates (excl. VAT)'}`,
    ...data.spaces.map(
      (s) =>
        `- **${s.name}** : ${s.area_m2} m² · H ${s.id==='dual-studios'||s.indicative_estimate?(isFr?'3,60 / 3,40':'3.60 / 3.40'):s.ceiling_height_m.toLocaleString(validLang)} m · ${s.capacity_pax} pax · ${isFr?'Demi-journée':'Half day'} (5 h) ${s.half_day_eur_ht} / ${isFr?'Journée':'Full day'} (10 h) ${s.full_day_eur_ht}${s.indicative_estimate ? (isFr ? ' _(estimation indicative sur devis confirmé)_' : ' _(indicative, subject to approval)_') : ''}`
    ),
    '',
    `## ${isFr ? 'Parc Matériel Vérifié' : 'On-site equipment'}`,
    `- **${CATALOG_METADATA.count} ${isFr ? 'références actives' : 'catalogue items'}** (${CATALOG_METADATA.included_free_count} ${isFr ? 'incluses gratuitement' : 'included free'} + ${CATALOG_METADATA.paid_count} ${isFr ? 'en location payante' : 'paid rental'}) — ${CATALOG_METADATA.source}`,
    `- ${isFr ? 'Assistant lumière' : 'Lighting Assistant'}: ${data.crew_options.lighting_assistant_half_day} (5 h) / ${data.crew_options.lighting_assistant_full_day} (10 h)`,
    '',
    `## ${isFr ? 'Abonnements 6 Mois' : '6-Month Subscriptions'}`,
    ...data.subscriptions_6_months.map((sub) => `- **${sub.name}**: ${sub.total_eur_ht} / ${sub.hours_included}h (${sub.hourly_eur_ht}/h) — ${sub.perks.join(' · ')}`),
    '',
    `## ${isFr ? 'Mesures & Spécifications à Confirmer sur Site' : 'On-Site Measurements to Confirm'}`,
    ...unmeasuredSpecs.map((u) => `- **${u.field}**: ${u.value}`),
  ];

  const bodyHtml = `
    <div class="box">
      <strong>${isFr ? 'Accès' : 'Transit'}:</strong> ${escapeHtml(STUDIO_INFO.transit.join(' · '))} (${escapeHtml(data.studio.district)})<br/>
      <strong>${isFr ? 'Horaires' : 'Hours'}:</strong> ${escapeHtml(data.studio.opening_hours)}<br/>
      <strong>${isFr ? 'Accessibilité' : 'Access'}:</strong> ${escapeHtml(isFr ? 'Accès plain-pied PMR (plateaux principaux) · Lumière naturelle · Sans cyclorama béton fixe' : 'Ground-Floor PMR Access (Main Stages) · Natural Daylight · No Fixed Concrete Cyclorama')}
    </div>
    <h2>${isFr ? 'Espaces & Tarifs HT' : 'Spaces & Rates (excl. VAT)'}</h2>
    <table>
      <thead><tr><th>${isFr ? 'Espace' : 'Space'}</th><th>${isFr ? 'Surface' : 'Area'}</th><th>${isFr ? 'Hauteur' : 'Ceiling'}</th><th>Pax</th><th>${isFr?'Demi-journée':'Half day'} (5 h)</th><th>${isFr ? 'Journée (10h)' : 'Full Day (10h)'}</th></tr></thead>
      <tbody>
        ${data.spaces
          .map(
            (s) =>
              `<tr><td><strong>${escapeHtml(s.name)}</strong>${s.indicative_estimate ? `<br/><span class="sub">${escapeHtml(isFr ? 'Estimation indicative sur devis' : 'Indicative on confirmed quote')}</span>` : ''}</td><td>${s.area_m2} m²</td><td>${s.ceiling_height_m} m</td><td>${s.capacity_pax}</td><td>${escapeHtml(s.half_day_eur_ht)}</td><td>${escapeHtml(s.full_day_eur_ht)}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
    <h2>${isFr ? 'Parc Matériel & Abonnements 6 Mois' : 'Equipment Fleet & 6-Month Subscriptions'}</h2>
    <p>${escapeHtml(
      isFr
        ? `${CATALOG_METADATA.count} références live sur annodinestudio.fr/materiel-all/1 : ${CATALOG_METADATA.included_free_count} incluses gratuitement avec le studio + ${CATALOG_METADATA.paid_count} références payantes. Assistant lumière : ${data.crew_options.lighting_assistant_half_day} (½j) / ${data.crew_options.lighting_assistant_full_day} (j).`
        : `${CATALOG_METADATA.count} live items on annodinestudio.fr/materiel-all/1: ${CATALOG_METADATA.included_free_count} included free with studio booking + ${CATALOG_METADATA.paid_count} paid rentals. Lighting assistant: ${data.crew_options.lighting_assistant_half_day} (½ day) / ${data.crew_options.lighting_assistant_full_day} (full day).`
    )}</p>
    <ul>${data.subscriptions_6_months
      .map((sub) => `<li><strong>${escapeHtml(sub.name)}</strong>: ${escapeHtml(sub.total_eur_ht)} / ${sub.hours_included}h (${escapeHtml(sub.hourly_eur_ht)}/h) — ${escapeHtml(sub.perks.join(' · '))}</li>`)
      .join('')}</ul>
    <h2>${isFr ? 'Spécifications Non Relevées — À Confirmer sur Site' : 'Unverified Measurements — To Be Confirmed on Site'}</h2>
    <table>
      <thead><tr><th>${isFr ? 'Paramètre' : 'Parameter'}</th><th>${isFr ? 'Statut' : 'Status'}</th></tr></thead>
      <tbody>${unmeasuredSpecs.map((u) => `<tr><td>${escapeHtml(u.field)}</td><td><strong>${escapeHtml(u.value)}</strong></td></tr>`).join('')}</tbody>
    </table>
  `;

  return {
    document_type: 'technical_rider',
    lang: validLang,
    generated_at: new Date().toISOString(),
    studio: STUDIO_INFO.brand,
    data,
    markdown: mdLines.join('\n'),
    printHtml: wrapPrintHtml({
      lang: validLang,
      title: isFr ? 'Fiche Technique Officielle 430 m²' : 'Official 430 m² Technical Rider',
      subtitle: `${STUDIO_INFO.brand} · ${STUDIO_INFO.address}`,
      bodyHtml,
      footerNote: `${STUDIO_INFO.legal_entity} · SIREN ${STUDIO_INFO.siren} · TVA ${STUDIO_INFO.vat_number} · ${STUDIO_INFO.website}`,
    }),
  };
}

/**
 * 5. Generate a Bilingual Dual-Stage Simultaneous Call Sheet (Studio 1 90 m² + Studio 2 150 m²)
 * with automatic cross-stage resource conflict detection (photographer, model, HMC,
 * lighting assistant, crew, and critical equipment overlaps).
 * @param {object} [input]
 */
const CRITICAL_SINGLE_UNIT_GEAR = new Set([
  'eizo-cran-coloriage-led-ils-24',
  'chariot-conecart',
  'manfrotto-425b-girafe-mega-boom',
  'aputure-600d-pro',
  'nanlite-forza-500b-ii',
  'profoto-pro-d3',
  'profoto-b3',
  'nanlite-spotlight-36',
  'amaran-spotlight-36',
  'fond-textur-3m-x-6m-gris-bleu',
  'fond-textur-3m-x-6m-brun-clair',
  'fond-textur-toile-3m-x-3m-bleu-clair-r-tro',
]);

function normalizeResourceKey(raw) {
  return String(raw ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function parseTimeToMinutes(rawTime, fieldLabel) {
  const s = String(rawTime ?? '').trim();
  const match = /^(\d{1,2})\s*[:hH]\s*(\d{2})$/.exec(s);
  if (!match) {
    throw new ValidationError(`Invalid time "${s}" for ${fieldLabel}; expected HH:MM.`, fieldLabel);
  }
  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  if (hh < 0 || hh > 24 || mm < 0 || mm > 59 || (hh === 24 && mm > 0)) {
    throw new ValidationError(`Out-of-range time "${s}" for ${fieldLabel}; expected 00:00–24:00.`, fieldLabel);
  }
  return hh * 60 + mm;
}

function formatMinutesToTime(totalMinutes) {
  const hh = Math.floor(totalMinutes % 1440 / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${totalMinutes>=1440?' +'+Math.floor(totalMinutes/1440):''}`;
}

function classifyRoleKey(roleText) {
  const n = normalizeResourceKey(roleText);
  if (n.includes('photo') || n === 'dp' || n.includes('dop') || n.includes('chef op')) return 'photographer';
  if (n.includes('mannequin') || n.includes('model') || n.includes('talent')) return 'model';
  if (n.includes('hmc') || n.includes('makeup') || n.includes('maquill') || n.includes('coiff') || n.includes('hair')) return 'hmc';
  if (n.includes('assistant') || n.includes('gaffer') || n.includes('electro') || n.includes('lumiere') || n.includes('light')) return 'lighting_assistant';
  return 'crew';
}

function extractSlotPeople(slot, isFr) {
  const people = [];
  const seen = new Set();

  const pushPerson = (role, name) => {
    const cleanName = cleanStr(name, '', 120);
    if (!cleanName) return;
    const key = normalizeResourceKey(cleanName);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const cleanRole = cleanStr(role, isFr ? 'Équipe' : 'Crew', 80);
    people.push({
      key,
      role: cleanRole,
      role_category: classifyRoleKey(cleanRole),
      name: cleanName,
    });
  };

  if (Array.isArray(slot?.crew)) {
    for (const entry of slot.crew) {
      if (typeof entry === 'string') {
        const colonIdx = entry.indexOf(':');
        if (colonIdx > 0) {
          pushPerson(entry.slice(0, colonIdx), entry.slice(colonIdx + 1));
        } else {
          pushPerson(isFr ? 'Équipe' : 'Crew', entry);
        }
      } else if (entry && typeof entry === 'object') {
        pushPerson(entry.role ?? (isFr ? 'Équipe' : 'Crew'), entry.name);
      }
    }
  }

  if (Array.isArray(slot?.people)) {
    for (const entry of slot.people) {
      if (typeof entry === 'string') pushPerson(isFr ? 'Équipe' : 'Crew', entry);
      else if (entry && typeof entry === 'object') pushPerson(entry.role ?? (isFr ? 'Équipe' : 'Crew'), entry.name);
    }
  }

  const shorthandFields = [
    ['photographer', isFr ? 'Photographe' : 'Photographer'],
    ['model', isFr ? 'Mannequin' : 'Model'],
    ['talent', isFr ? 'Mannequin / Talent' : 'Model / Talent'],
    ['hmc', 'HMC'],
    ['lightingAssistant', isFr ? 'Assistant Lumière' : 'Lighting Assistant'],
    ['stylist', isFr ? 'Styliste' : 'Stylist'],
    ['digiTech', 'Digi-Tech'],
    ['director', isFr ? 'Réalisateur' : 'Director'],
  ];

  for (const [prop, label] of shorthandFields) {
    const val = slot?.[prop];
    if (typeof val === 'string' && val.trim()) {
      pushPerson(label, val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string' && item.trim()) pushPerson(label, item);
      }
    }
  }

  return people;
}

function extractEquipmentEntries(rawList) {
  const result = [];
  const seen = new Set();
  if (!Array.isArray(rawList)) return result;

  for (const entry of rawList) {
    const rawId = typeof entry === 'string' ? entry : entry?.id ?? entry?.name;
    const qty = typeof entry === 'object' && entry !== null ? Number(entry.qty ?? entry.quantity ?? 1) : 1;
    if (!Number.isInteger(qty)||qty<1||qty>100) throw new ValidationError('Invalid equipment quantity','qty');
    const safeQty=qty;
    const cleaned = cleanStr(rawId, '', 140);
    if (!cleaned) continue;

    const catalogItem = getEquipmentById(cleaned);
    const key = catalogItem ? catalogItem.id : normalizeResourceKey(cleaned);
    if(seen.has(key)){ result.find(g=>g.id===key).qty+=safeQty; continue; }
    seen.add(key);

    const isCritical = catalogItem
      ? CRITICAL_SINGLE_UNIT_GEAR.has(catalogItem.id) || !catalogItem.included_free_with_studio
      : true;

    result.push({
      id: catalogItem ? catalogItem.id : key,
      name: catalogItem ? catalogItem.name : cleaned,
      display_name: catalogItem ? (catalogItem.display_name ?? catalogItem.name) : cleaned,
      qty: safeQty,
      in_catalog: Boolean(catalogItem),
      included_free_with_studio: catalogItem ? catalogItem.included_free_with_studio : false,
      is_critical: isCritical,
    });
  }
  return result;
}

// Scale only the example schedule. Never silently move user-entered slots.
function fitCallWindow(slots,start,end){
  const a=parseTimeToMinutes(start,'callTime'),b=parseTimeToMinutes(end,'wrapTime');
  if(a===b||a===1440)throw new ValidationError('Check call and wrap times.','callTime');
  const span=b-a+(a>b?1440:0);
  const at=value=>a+Math.round((parseTimeToMinutes(value,'time')-540)/600*span);
  return slots.map((slot,index)=>{
    if(slot.time!==undefined){
      const minutes=index===0?a:index===slots.length-1?a+span:at(slot.time);
      return {...slot,time:formatMinutesToTime(minutes)};
    }
    const u=at(slot.startTime),v=at(slot.endTime);
    return {...slot,startTime:formatMinutesToTime(u%1440),endTime:formatMinutesToTime(v%1440),
      dayOffset:Math.floor(u/1440),endsNextDay:u<1440&&v>=1440};
  });
}

function normalizeStageSchedule(rawSlots, stageKey, defaultSlots, isFr) {
  const source = rawSlots ?? defaultSlots;
  if (!Array.isArray(source) || source.length>64) throw new ValidationError('Expected at most 64 slots per stage.',stageKey);
  return source.map((slot, idx) => {
    if (!slot || typeof slot !== 'object' || Array.isArray(slot)) {
      throw new ValidationError(`Invalid schedule slot at ${stageKey}[${idx}].`, `${stageKey}.schedule`);
    }
    const rawStart = slot.startTime ?? slot.start ?? slot.time;
    const localStart = parseTimeToMinutes(rawStart, `${stageKey}.schedule[${idx}].startTime`);
    const offset=slot.dayOffset??0;
    if(![0,1].includes(offset)||localStart===1440)throw new ValidationError('Use dayOffset 1 for next-day calls.',stageKey);
    const startMin=localStart+offset*1440;
    const endMin = offset*1440+(slot.endsNextDay===true?1440:0)+(slot.endTime !== undefined || slot.end !== undefined
        ? parseTimeToMinutes(slot.endTime ?? slot.end, `${stageKey}.schedule[${idx}].endTime`)
        : Math.min(1440,localStart+60));
    if (endMin <= startMin || endMin-startMin>1440) {
      throw new ValidationError(
        `Slot endTime (${formatMinutesToTime(endMin)}) must be after startTime (${formatMinutesToTime(startMin)}) in ${stageKey}.schedule[${idx}].`,
        `${stageKey}.schedule`
      );
    }
    return {
      slot_index: idx + 1,
      startTime: formatMinutesToTime(startMin),
      endTime: formatMinutesToTime(endMin),
      start_min: startMin,
      end_min: endMin,
      activity: cleanStr(slot.activity, isFr ? 'Session plateau' : 'Stage session', 200),
      crew: extractSlotPeople(slot, isFr),
      equipment: extractEquipmentEntries(slot.equipmentIds ?? slot.equipment),
      notes: cleanStr(slot.notes, '', 200),
    };
  });
}

export function generateDualStageCallSheet(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Dual-stage call sheet input must be an object.');
  }
  const lang = assertLang(input.lang);
  const isFr = lang === 'fr';

  const studio1Space = getSpaceById('studio-1');
  const studio2Space = getSpaceById('studio-2');
  const dualSpace = getSpaceById('dual-studios');

  const productionTitle = cleanStr(
    input.productionTitle,
    isFr ? 'Production Double Plateau (Studio 1 + Studio 2)' : 'Dual-Stage Production (Studio 1 + Studio 2)'
  );
  const clientName = cleanStr(input.clientName, isFr ? 'À confirmer' : 'TBD');
  const shootDate = cleanStr(input.shootDate, new Date().toISOString().slice(0, 10), 64);
  const callTime = cleanStr(input.callTime, '09:00', 32);
  const wrapTime = cleanStr(input.wrapTime, '19:00', 32);
  const specialNotes = cleanStr(input.specialNotes, '');

  const defaultStudio1Schedule = isFr
    ? [
        { startTime: '09:00', endTime: '10:00', activity: 'Installation lumière & tethering Studio 1 (90 m²)', notes: 'H 3,60 m' },
        { startTime: '10:00', endTime: '13:00', activity: 'Prises de vues E-Commerce / Packshot Matin', notes: '' },
        { startTime: '14:00', endTime: '17:30', activity: 'Prises de vues Lookbook Après-midi', notes: '' },
        { startTime: '17:30', endTime: '19:00', activity: 'Backup, contrôle qualité & wrap Studio 1', notes: '' },
      ]
    : [
        { startTime: '09:00', endTime: '10:00', activity: 'Lighting & tethering setup Studio 1 (90 m²)', notes: '3.60 m ceiling' },
        { startTime: '10:00', endTime: '13:00', activity: 'Morning E-Commerce / Packshot Session', notes: '' },
        { startTime: '14:00', endTime: '17:30', activity: 'Afternoon Lookbook Session', notes: '' },
        { startTime: '17:30', endTime: '19:00', activity: 'Data backup, QC & Studio 1 wrap', notes: '' },
      ];

  const defaultStudio2Schedule = isFr
    ? [
        { startTime: '09:00', endTime: '10:30', activity: 'Montage décor & éclairage campagne Studio 2 (150 m²)', notes: 'H 3,40 m' },
        { startTime: '10:30', endTime: '13:00', activity: 'Tournage Vidéo / Campagne Matin', notes: '' },
        { startTime: '14:00', endTime: '18:00', activity: 'Campagne Mode & Plans Larges Après-midi', notes: '' },
        { startTime: '18:00', endTime: '19:00', activity: 'Démontage décor & wrap Studio 2', notes: '' },
      ]
    : [
        { startTime: '09:00', endTime: '10:30', activity: 'Set build & campaign lighting Studio 2 (150 m²)', notes: '3.40 m ceiling' },
        { startTime: '10:30', endTime: '13:00', activity: 'Morning Campaign / Video Shoot', notes: '' },
        { startTime: '14:00', endTime: '18:00', activity: 'Afternoon Wide Fashion Campaign', notes: '' },
        { startTime: '18:00', endTime: '19:00', activity: 'Set strike & Studio 2 wrap', notes: '' },
      ];

  const studio1Raw = input.studio1 && typeof input.studio1 === 'object' ? input.studio1 : {};
  const studio2Raw = input.studio2 && typeof input.studio2 === 'object' ? input.studio2 : {};

  const s1Slots = normalizeStageSchedule(
    studio1Raw.schedule ?? input.studio1Schedule,
    'studio1',
    fitCallWindow(defaultStudio1Schedule,callTime,wrapTime),
    isFr
  );
  const s2Slots = normalizeStageSchedule(
    studio2Raw.schedule ?? input.studio2Schedule,
    'studio2',
    fitCallWindow(defaultStudio2Schedule,callTime,wrapTime),
    isFr
  );

  const s1StageGear = extractEquipmentEntries(studio1Raw.equipmentIds ?? studio1Raw.equipment);
  const s2StageGear = extractEquipmentEntries(studio2Raw.equipmentIds ?? studio2Raw.equipment);

  // A pooled allocation is active only during scheduled intervals.
  for (const [slots,pool] of [[s1Slots,s1StageGear],[s2Slots,s2StageGear]]) {
    for(const slot of slots) {
      for(const g of pool) if(!slot.equipment.some(m=>m.id===g.id)) slot.equipment.push(g);
    }
  }
  const stock=input.confirmedInventory??{};
  if(!stock||typeof stock!=='object'||Array.isArray(stock)||Object.values(stock).some(x=>!Number.isSafeInteger(x)||x<0))
    throw new ValidationError('Expected a map of non-negative stock counts','confirmedInventory');

  // Automatic Cross-Stage Resource Conflict Detection (Studio 1 ↔ Studio 2)
  const conflicts = [];
  const dedupeConflictKeys = new Set();

  for (const a of s1Slots) {
    for (const b of s2Slots) {
      const overlapStart = Math.max(a.start_min, b.start_min);
      const overlapEnd = Math.min(a.end_min, b.end_min);
      if (overlapStart >= overlapEnd) continue;

      const overlapMin = overlapEnd - overlapStart;
      const overlapStartStr = formatMinutesToTime(overlapStart);
      const overlapEndStr = formatMinutesToTime(overlapEnd);

      // 1. Personnel conflicts (photographer, model, HMC, lighting assistant, crew)
      const bPeopleMap = new Map(b.crew.map((p) => [p.key, p]));
      for (const personA of a.crew) {
        const personB = bPeopleMap.get(personA.key);
        if (!personB) continue;
        const dedupeKey = `person:${personA.key}:${a.slot_index}:${b.slot_index}`;
        if (dedupeConflictKeys.has(dedupeKey)) continue;
        dedupeConflictKeys.add(dedupeKey);

        const roleLabel = personA.role || personB.role;
        conflicts.push({
          id: `conflict-${conflicts.length + 1}`,
          scope: 'cross_stage',
          resource_type: 'person',
          resource_role: personA.role_category,
          role_label: roleLabel,
          resource_id: personA.key,
          resource_name: personA.name,
          severity: 'critical',
          overlap_start: overlapStartStr,
          overlap_end: overlapEndStr,
          overlap_minutes: overlapMin,
          studio1_slot: { startTime: a.startTime, endTime: a.endTime, activity: a.activity },
          studio2_slot: { startTime: b.startTime, endTime: b.endTime, activity: b.activity },
          message: isFr
            ? `CONFLIT ÉQUIPE (${roleLabel}) : ${personA.name} planifié(e) simultanément sur Studio 1 (${a.startTime}–${a.endTime}) et Studio 2 (${b.startTime}–${b.endTime}) — chevauchement ${overlapStartStr}–${overlapEndStr} (${overlapMin} min).`
            : `CREW CONFLICT (${roleLabel}): ${personA.name} double-booked across Studio 1 (${a.startTime}–${a.endTime}) and Studio 2 (${b.startTime}–${b.endTime}) — overlap ${overlapStartStr}–${overlapEndStr} (${overlapMin} min).`,
        });
      }

      // 2. Per-slot equipment conflicts
      const bGearMap = new Map(b.equipment.map((g) => [g.id, g]));
      for (const gearA of a.equipment) {
        const gearB = bGearMap.get(gearA.id);
        if (!gearB) continue;
        const dedupeKey = `gear:${gearA.id}:${a.slot_index}:${b.slot_index}`;
        if (dedupeConflictKeys.has(dedupeKey)) continue;
        dedupeConflictKeys.add(dedupeKey);

        const needed=gearA.qty+gearB.qty;
        const available=Object.hasOwn(stock,gearA.id)?stock[gearA.id]:null;
        if(available!==null)continue; // use the interval sweep below for confirmed inventory
        const pool=s1StageGear.some(g=>g.id===gearA.id)&&s2StageGear.some(g=>g.id===gearA.id);
        const severity=available!==null||gearA.is_critical?'critical':'warning';
        conflicts.push({
          id: `conflict-${conflicts.length + 1}`,
          scope: pool?'cross_stage_day_pool':'cross_stage',
          quantity_required:needed, quantity_confirmed:available,
          resource_type: 'equipment',
          resource_role: 'critical_equipment',
          role_label: isFr ? 'Équipement critique' : 'Critical Equipment',
          resource_id: gearA.id,
          resource_name: gearA.display_name,
          severity,
          overlap_start: overlapStartStr,
          overlap_end: overlapEndStr,
          overlap_minutes: overlapMin,
          studio1_slot: { startTime: a.startTime, endTime: a.endTime, activity: a.activity },
          studio2_slot: { startTime: b.startTime, endTime: b.endTime, activity: b.activity },
          message: isFr
            ? `CONFLIT MATÉRIEL : ${gearA.display_name} affecté simultanément sur Studio 1 (${a.startTime}–${a.endTime}) et Studio 2 (${b.startTime}–${b.endTime}) — chevauchement ${overlapStartStr}–${overlapEndStr} (${overlapMin} min). Vérifier stock disponible ou décaler.`
            : `EQUIPMENT CONFLICT: ${gearA.display_name} assigned simultaneously to Studio 1 (${a.startTime}–${a.endTime}) and Studio 2 (${b.startTime}–${b.endTime}) — overlap ${overlapStartStr}–${overlapEndStr} (${overlapMin} min). Verify inventory or stagger.`,
        });
      }
    }
  }

  // Consider simultaneous allocations even when no single pair exceeds stock.
  const combined=[...s1Slots,...s2Slots];
  const cuts=[...new Set(combined.flatMap(s=>[s.start_min,s.end_min]))].sort((a,b)=>a-b);
  const latest=new Map();
  function report(key,start,end,detail) {
    const previous=latest.get(key);
    if(previous?.end===start && previous.item.quantity_required===detail.quantity_required){
      previous.item.overlap_end=formatMinutesToTime(end);
      previous.item.overlap_minutes+=end-start; previous.end=end;
    }else{
      const item={id:'conflict-'+(conflicts.length+1),severity:'critical',overlap_start:formatMinutesToTime(start),
        overlap_end:formatMinutesToTime(end),overlap_minutes:end-start,...detail};
      latest.set(key,{item,end});conflicts.push(item);
    }
    const c=latest.get(key).item;
    c.message=c.role_label+' · '+c.resource_name+' · '+c.overlap_start+'–'+c.overlap_end+
       (detail.quantity_required!=null?' · '+detail.quantity_required+' / '+detail.quantity_confirmed:'');
  }
  for(let i=1;i<cuts.length;i++){
    const begin=cuts[i-1],end=cuts[i];
    const active=combined.filter(s=>s.start_min<=begin&&s.end_min>=end);
    const counts=new Map();
    for(const slot of active)for(const g of slot.equipment){
      if(!Object.hasOwn(stock,g.id))continue;
      const row=counts.get(g.id)??{...g,qty:0};row.qty+=g.qty;counts.set(g.id,row);
    }
    for(const g of counts.values())if(g.qty>stock[g.id]){
      report('stock:'+g.id,begin,end,{scope:'inventory',resource_type:'equipment',resource_role:'critical_equipment',
         role_label:isFr?'Stock insuffisant':'Insufficient stock',resource_id:g.id,resource_name:g.display_name,
         quantity_required:g.qty,quantity_confirmed:stock[g.id]});
    }
    for(const [stage,slots] of [[1,s1Slots],[2,s2Slots]]){
      const seen=new Set();
      for(const slot of active)if(slots.includes(slot))for(const member of slot.crew){
        if(seen.has(member.key))report('same:'+stage+':'+member.key,begin,end,{scope:'same_stage',stage_id:stage,
           resource_type:'person',resource_role:member.role_category,role_label:'Studio '+stage+' · '+member.role,
           resource_name:member.name,resource_id:member.key});
        seen.add(member.key);
      }
    }
  }

  const stripInternalSlot = ({ start_min: _sm, end_min: _em, ...rest }) => rest;
  const mergedTimeline = [
    ...s1Slots.map((s) => ({ stage_id: 'studio-1', stage_label: 'Studio 1 (90 m²)', ...s })),
    ...s2Slots.map((s) => ({ stage_id: 'studio-2', stage_label: 'Studio 2 (150 m²)', ...s })),
  ]
    .sort((x, y) => x.start_min - y.start_min || x.stage_id.localeCompare(y.stage_id))
    .map(stripInternalSlot);

  const conflictSummary = {
    has_conflicts: conflicts.length > 0,
    total_conflicts: conflicts.length,
    critical_conflicts: conflicts.filter((c) => c.severity === 'critical').length,
    warning_conflicts: conflicts.filter((c) => c.severity === 'warning').length,
    person_conflicts: conflicts.filter((c) => c.resource_type === 'person').length,
    equipment_conflicts: conflicts.filter((c) => c.resource_type === 'equipment').length,
    status: conflicts.length === 0 ? 'clear' : 'conflict_detected',
  };

  const data = {
    production_title: productionTitle,
    client_name: clientName,
    shoot_date: shootDate,
    call_time: callTime,
    wrap_time: wrapTime,
    location: {
      brand: STUDIO_INFO.brand,
      space_id: dualSpace.id,
      space_name: isFr ? dualSpace.name_fr : dualSpace.name_en,
      total_area_m2: dualSpace.area_m2,
      combined_capacity_pax: dualSpace.capacity_pax,
      address: STUDIO_INFO.address,
      district: isFr ? STUDIO_INFO.district_label : STUDIO_INFO.district_label_en,
      transit: STUDIO_INFO.transit,
      phone: STUDIO_INFO.phone,
      ground_floor: true,
      pmr_accessible: true,
    },
    studio1: {
      space_id: studio1Space.id,
      name: cleanStr(studio1Raw.label, `${studio1Space.name_fr} (90 m²)`),
      area_m2: studio1Space.area_m2,
      ceiling_height_m: studio1Space.ceiling_height_m,
      capacity_pax: studio1Space.capacity_pax,
      lead: cleanStr(studio1Raw.lead, ''),
      schedule: s1Slots.map(stripInternalSlot),
      equipment: s1StageGear,
    },
    studio2: {
      space_id: studio2Space.id,
      name: cleanStr(studio2Raw.label, `${studio2Space.name_fr} (150 m²)`),
      area_m2: studio2Space.area_m2,
      ceiling_height_m: studio2Space.ceiling_height_m,
      capacity_pax: studio2Space.capacity_pax,
      lead: cleanStr(studio2Raw.lead, ''),
      schedule: s2Slots.map(stripInternalSlot),
      equipment: s2StageGear,
    },
    merged_timeline: mergedTimeline,
    conflict_summary: conflictSummary,
    conflicts,
    special_notes: specialNotes,
  };

  const formatSlotLineMd = (s) => {
    const crewStr = s.crew.length > 0 ? ` · ${s.crew.map((p) => `${p.role}: ${p.name}`).join(', ')}` : '';
    const gearStr = s.equipment.length > 0 ? ` · [${s.equipment.map((g) => g.display_name).join(', ')}]` : '';
    const notesStr = s.notes ? ` _(${s.notes})_` : '';
    return `- **${s.startTime}–${s.endTime}** — ${s.activity}${crewStr}${gearStr}${notesStr}`;
  };

  const mdLines = [
    `# ${isFr ? 'FEUILLE DE SERVICE DOUBLE PLATEAU (STUDIO 1 + STUDIO 2)' : 'DUAL-STAGE CALL SHEET (STUDIO 1 + STUDIO 2)'} — ${productionTitle}`,
    '',
    `- **Client**: ${clientName}`,
    `- **${isFr ? 'Date' : 'Shoot Date'}**: ${shootDate} · Call ${callTime} → Wrap ${wrapTime}`,
    `- **${isFr ? 'Lieu' : 'Venue'}**: ${STUDIO_INFO.brand} — ${data.location.space_name} (240 m² · Studio 1: 90 m² / H 3.60 m + Studio 2: 150 m² / H 3.40 m)`,
    `- **${isFr ? 'Adresse' : 'Address'}**: ${STUDIO_INFO.address} · ${STUDIO_INFO.transit.join(' · ')}`,
    `- **${isFr ? 'Statut Conflits' : 'Conflict Status'}**: ${
      conflictSummary.has_conflicts
        ? `${conflictSummary.total_conflicts} ${isFr ? 'conflit(s) détecté(s)' : 'conflict(s) detected'} (${conflictSummary.person_conflicts} ${isFr ? 'équipe' : 'crew'}, ${conflictSummary.equipment_conflicts} ${isFr ? 'matériel' : 'equipment'})`
        : isFr
          ? 'Aucun conflit de ressources détecté'
          : 'Zero resource conflicts detected'
    }`,
    '',
  ];

  if (conflictSummary.has_conflicts) {
    mdLines.push(
      `## ${isFr ? 'Alertes Conflits de Ressources (Studio 1 ↔ Studio 2)' : 'Resource Conflict Alerts (Studio 1 ↔ Studio 2)'}`,
      ...conflicts.map((c) => `- **[${c.severity.toUpperCase()}]** ${c.message}`),
      ''
    );
  }

  mdLines.push(
    `## ${data.studio1.name} — H ${isFr?'3,60':'3.60'} m · 15 pax`,
    ...data.studio1.schedule.map(formatSlotLineMd),
    '',
    `## ${data.studio2.name} — H ${isFr?'3,40':'3.40'} m · 20 pax`,
    ...data.studio2.schedule.map(formatSlotLineMd)
  );

  if (specialNotes) {
    mdLines.push('', `## ${isFr ? 'Notes Spécifiques' : 'Special Notes'}`, specialNotes);
  }

  const renderStageTableHtml = (stage) => `
    <div class="stage-col">
      <h2>${escapeHtml(stage.name)} <span class="sub">(${stage.area_m2} m² · H ${stage.ceiling_height_m} m)</span></h2>
      ${stage.lead ? `<p class="sub"><strong>${isFr ? 'Responsable' : 'Lead'}:</strong> ${escapeHtml(stage.lead)}</p>` : ''}
      <table>
        <thead><tr><th>${isFr ? 'Créneau' : 'Slot'}</th><th>${isFr ? 'Activité & Ressources' : 'Activity & Resources'}</th></tr></thead>
        <tbody>
          ${stage.schedule
            .map((s) => {
              const crewHtml =
                s.crew.length > 0
                  ? `<div class="sub">${s.crew.map((p) => `<strong>${escapeHtml(p.role)}:</strong> ${escapeHtml(p.name)}`).join(' · ')}</div>`
                  : '';
              const gearHtml =
                s.equipment.length > 0
                  ? `<div class="sub"><em>${escapeHtml(isFr ? 'Matériel' : 'Gear')}:</em> ${s.equipment.map((g) => escapeHtml(g.display_name)).join(', ')}</div>`
                  : '';
              const notesHtml = s.notes ? `<div class="sub">${escapeHtml(s.notes)}</div>` : '';
              return `<tr><td data-layout="docs65547"><strong>${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)}</strong></td><td>${escapeHtml(s.activity)}${crewHtml}${gearHtml}${notesHtml}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>`;

  const conflictBannerHtml = conflictSummary.has_conflicts
    ? `<div class="callout" data-layout="docs65895">
        <strong>${escapeHtml(
          isFr
            ? `ALERTE CONFLITS (${conflictSummary.total_conflicts}) — Vérifier les affectations et les stocks :`
            : `CONFLICT ALERT (${conflictSummary.total_conflicts}) — Review assignments and equipment quantities:`
        )}</strong>
        <ul>${conflicts.map((c) => `<li><strong>[${escapeHtml(c.severity.toUpperCase())}]</strong> ${escapeHtml(c.message)}</li>`).join('')}</ul>
      </div>`
    : `<div class="box" data-layout="docs66448"><strong>${escapeHtml(
        isFr
          ? 'Statut Planning Double Plateau : Aucun conflit équipe ou matériel détecté entre Studio 1 et Studio 2.'
          : 'Dual-Stage Schedule Status: No crew or equipment conflicts detected between Studio 1 and Studio 2.'
      )}</strong></div>`;

  const bodyHtml = `
    <div class="box">
      <strong>Client:</strong> ${escapeHtml(clientName)} ·
      <strong>Date:</strong> ${escapeHtml(shootDate)} ·
      <strong>Call / Wrap:</strong> ${escapeHtml(callTime)} – ${escapeHtml(wrapTime)}<br/>
      <strong>${isFr ? 'Complex' : 'Stages'}:</strong> Studio 1 (90 m² · H 3.60 m) + Studio 2 (150 m² · H 3.40 m) = 240 m² (${dualSpace.capacity_pax} pax)<br/>
      <strong>${isFr ? 'Métro' : 'Transit'}:</strong> ${escapeHtml(STUDIO_INFO.transit.join(' · '))} (${escapeHtml(data.location.district)})
    </div>
    ${conflictBannerHtml}
    <div data-layout="docs67374">
      ${renderStageTableHtml(data.studio1)}
      ${renderStageTableHtml(data.studio2)}
    </div>
    ${specialNotes ? `<h2>${isFr ? 'Notes de Production' : 'Production Notes'}</h2><p>${escapeHtml(specialNotes)}</p>` : ''}
  `;

  return {
    document_type: 'dual_stage_call_sheet',
    lang,
    generated_at: new Date().toISOString(),
    studio: STUDIO_INFO.brand,
    data,
    markdown: mdLines.join('\n'),
    printHtml: wrapPrintHtml({
      lang,
      title: `${isFr ? 'Feuille de Service Double Plateau' : 'Dual-Stage Call Sheet'} — ${productionTitle}`,
      subtitle: `${clientName} · ${shootDate} · Studio 1 (90 m²) + Studio 2 (150 m²)`,
      bodyHtml,
      footerNote: `${STUDIO_INFO.brand} (${STUDIO_INFO.legal_entity}, SIREN ${STUDIO_INFO.siren}) · ${STUDIO_INFO.address}`,
    }),
  };
}

/**
 * Unified dispatcher for HTTP API & MCP tool calls.
 * @param {{ type: string, lang?: 'fr'|'en', [key: string]: unknown }} input
 */
export function generateProductionDocument(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Document generation input must be an object.');
  }
  const { type, ...rest } = input;
  if (!VALID_DOC_TYPES.has(type)) {
    throw new ValidationError(
      'Field "type" must be one of "call_sheet", "dual_stage_call_sheet", "model_release", "location_checklist", or "technical_rider".',
      'type'
    );
  }
  if (type === 'call_sheet') return generateCallSheet(rest);
  if (type === 'dual_stage_call_sheet') return generateDualStageCallSheet(rest);
  if (type === 'model_release') return generateModelRelease(rest);
  if (type === 'location_checklist') return generateLocationChecklist(rest);
  return generateStudioTechnicalRider(rest.lang ?? 'fr');
}

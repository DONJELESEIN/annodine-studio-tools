/**
 * Annodine Studio Public Read-Only MCP Server (JSON-RPC 2.0 — https://www.annodinestudio.fr/mcp).
 * Zero external dependencies, zero Node fs imports — runs identically in Node.js and Cloudflare Workers.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import {
  STUDIO_INFO,
  SPACES,
  SUBSCRIPTIONS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_PACKS,
  CATALOG_METADATA,
  searchEquipment,
} from '../data/catalog.mjs';
import { calculateQuote, renderQuotePrintHtml } from '../engines/quote-engine.mjs';
import {
  generateProductionDocument,
  generateStudioTechnicalRider,
} from '../engines/production-docs-engine.mjs';
import {
  CAMERA_SENSORS,
  SUBJECT_PRESETS,
  LIGHTING_FIXTURES,
  calculateStudioFootprint,
  compareLightingAndPower,
  calculatePhotometricsAndExposure,
  calculateParisSolarDaylight,
  renderLightingDiagramSvg,
} from '../engines/optics-lighting-engine.mjs';
import { ValidationError, assertIntInRange } from '../utils/format.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2024-11-05', '2025-03-26', '2025-06-18']);
const VALID_CATEGORIES = new Set(EQUIPMENT_CATEGORIES.map((c) => c.id));
const VALID_PRICING_FILTERS = new Set(['all', 'free', 'paid']);

export const MCP_SERVER_INFO = Object.freeze({
  name: 'annodine-studio-mcp',
  version: '1.0.0',
  title: 'Annodine Studio Paris — Production, Pricing, Optics & Gear MCP',
  websiteUrl: STUDIO_INFO.website,
});

const READ_ONLY_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

export const MCP_TOOLS = Object.freeze([
  Object.freeze({
    name: 'estimate_paris_studio_quote',
    description:
      'Calculate an exact integer-cent production quote in EUR (with optional USD/GBP indicative conversion) for Annodine Studio in Paris / Saint-Ouen (Studio 1 90m², Studio 2 150m², Dual 240m², Full Complex 430m²), supporting two_hours (2h), half_day (5h) and full_day (10h), 66 live equipment references (29 included free + 37 paid), optional progressive e-commerce retouching (1–100 @ €17.50, 101–200 @ €15.00), +25% weekend surcharge, multi-day tiers, lighting assistant, catering, French VAT 20%, and 6-month subscription savings comparison.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        spaceId: {
          type: 'string',
          enum: SPACES.map((s) => s.id),
          description: 'Annodine Studio space identifier.',
        },
        durationType: {
          type: 'string',
          enum: ['two_hours', 'half_day', 'full_day'],
          description: 'two_hours (2h, Studio 1 & 2 only), half_day (5h), or full_day (10h).',
        },
        duration: {
          type: 'string',
          enum: ['two_hours', 'half_day', 'full_day'],
          description: 'Alias for durationType: two_hours (2h), half_day (5h), or full_day (10h).',
        },
        days: { type: 'integer', minimum: 1, maximum: 30 },
        isWeekend: { type: 'boolean', description: 'Applies verified +25% weekend surcharge.' },
        overtimeHours: { type: 'integer', minimum: 0, maximum: 40 },
        retouching_photos: {
          type: 'integer',
          minimum: 0,
          maximum: 10000,
          description: 'Optional progressive e-commerce retouching photo count (1–100 @ €17.50, 101–200 @ €15.00, >200 custom quote).',
        },
        retouchingPhotos: {
          type: 'integer',
          minimum: 0,
          maximum: 10000,
          description: 'Alias for retouching_photos.',
        },
        packId: {
          type: 'string',
          enum: EQUIPMENT_PACKS.map((p) => p.id),
          description: 'Optional preconfigured equipment pack.',
        },
        equipmentIds: {
          type: 'array',
          description: 'List of equipment IDs or { id, qty } objects from the 66-item live inventory.',
          items: {
            oneOf: [
              { type: 'string' },
              {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string' },
                  qty: { type: 'integer', minimum: 1, maximum: 20 },
                  quantity: { type: 'integer', minimum: 1, maximum: 20 },
                },
              },
            ],
          },
        },
        lightingAssistant: { type: 'string', enum: ['none', 'half_day', 'full_day'] },
        cateringGuests: { type: 'integer', minimum: 0, maximum: 200 },
        cateringTier: { type: 'string', enum: ['none', 'breakfast_coffee', 'full_day_plateau'] },
        currency: { type: 'string', enum: ['EUR', 'USD', 'GBP'] },
        lang: { type: 'string', enum: ['fr', 'en'] },
        includeHtml: { type: 'boolean', description: 'Include XSS-safe print-ready HTML quote.' },
        clientName: { type: 'string' },
        projectName: { type: 'string' },
        shootDate: { type: 'string' },
        notes: { type: 'string' },
      },
    },
  }),
  Object.freeze({
    name: 'search_annodine_equipment',
    description:
      'Search and filter the verified 66-item live equipment inventory at Annodine Studio (37 paid rental items + 29 items included free with studio booking).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Keyword search (e.g., "profoto", "aputure", "fond", "eizo", "v-flat").' },
        category: {
          type: 'string',
          enum: EQUIPMENT_CATEGORIES.map((c) => c.id),
          description: 'Filter by equipment category.',
        },
        pricing: {
          type: 'string',
          enum: ['all', 'free', 'paid'],
          description: 'Filter by included free (29 items) vs paid rental (37 items).',
        },
        limit: { type: 'integer', minimum: 1, maximum: 66 },
      },
    },
  }),
  Object.freeze({
    name: 'calculate_studio_footprint',
    description:
      'Calculate camera-to-subject shooting distance, horizontal/vertical FOV via exact optical trigonometry (2 * atan(sensor / (2 * focal))), required studio depth/width/ceiling height, backdrop width, and automatically recommend Studio 1 (90m², H 3.60m), Studio 2 (150m², H 3.40m), or Dual Studios (240m²).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        sensorId: { type: 'string', enum: Object.keys(CAMERA_SENSORS) },
        focalLengthMm: { type: 'number', minimum: 10, maximum: 400 },
        orientation: { type: 'string', enum: ['portrait', 'landscape'] },
        subjectType: { type: 'string', enum: Object.keys(SUBJECT_PRESETS) },
        subjectToBackdropM: { type: 'number', minimum: 0.5, maximum: 12 },
        operatorMarginM: { type: 'number', minimum: 1, maximum: 6 },
        framingMarginRatio: { type: 'number', minimum: 1, maximum: 1.5 },
        useOverheadBoom: { type: 'boolean' },
      },
    },
  }),
  Object.freeze({
    name: 'compare_studio_lighting_and_power',
    description:
      'Compare technical specs and Annodine Studio daily rental rates of flagship strobes and LEDs (Profoto Pro-D3, Profoto B3, Godox AD600 Pro, QT600III, Aputure LS 600d Pro, Nanlite Forza 500B II, Amaran 300c, 200x S, Nanlite MixPanel 150W) and compute 230V 16A/32A electrical load with overload warnings.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        fixtures: {
          type: 'array',
          items: {
            oneOf: [
              { type: 'string', enum: LIGHTING_FIXTURES.map((f) => f.id) },
              {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string', enum: LIGHTING_FIXTURES.map((f) => f.id) },
                  qty: { type: 'integer', minimum: 1, maximum: 20 },
                  dimmerPercent: { type: 'number', minimum: 0, maximum: 100 },
                  onAcPower: { type: 'boolean' },
                },
              },
            ],
          },
        },
        voltage: { type: 'number', minimum: 100, maximum: 250 },
        circuitBreakerAmps: { type: 'number', minimum: 10, maximum: 63 },
        extraLoadWatts: { type: 'number', minimum: 0, maximum: 20000 },
        days: { type: 'integer', minimum: 1, maximum: 30 },
        compareAll: { type: 'boolean' },
      },
    },
  }),
  Object.freeze({
    name: 'generate_production_document',
    description:
      'Generate bilingual (FR/EN) production documents in JSON, Markdown, and XSS-safe print HTML: Call Sheet (call_sheet), Dual-Stage Simultaneous Call Sheet with automatic Studio 1 + Studio 2 resource conflict detection (dual_stage_call_sheet), Model Image Rights Release with legal disclaimer (model_release), Pre-Production & 400m² Event Checklist (location_checklist), or Technical Rider (technical_rider).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      required: ['type'],
      properties: {
        type: {
          type: 'string',
          enum: ['call_sheet', 'dual_stage_call_sheet', 'model_release', 'location_checklist', 'technical_rider'],
        },
        lang: { type: 'string', enum: ['fr', 'en'] },
        spaceId: { type: 'string', enum: SPACES.map((s) => s.id) },
        productionTitle: { type: 'string' },
        projectTitle: { type: 'string' },
        clientName: { type: 'string' },
        shootDate: { type: 'string' },
        callTime: { type: 'string' },
        wrapTime: { type: 'string' },
        modelName: { type: 'string' },
        photographerOrBrand: { type: 'string' },
        compensationType: { type: 'string', enum: ['paid', 'tfp'] },
        eventType: { type: 'string', enum: ['photo_shoot', 'video_shoot', 'showroom_popup', 'corporate_event'] },
        expectedGuests: { type: 'integer', minimum: 1, maximum: 500 },
        confirmedInventory:{type:"object",additionalProperties:{type:"integer",minimum:0}},
        studio1: {
          type: 'object',
          description: 'Studio 1 (90 m²) timeline & equipment configuration for dual_stage_call_sheet.',
        },
        studio2: {
          type: 'object',
          description: 'Studio 2 (150 m²) timeline & equipment configuration for dual_stage_call_sheet.',
        },
        specialNotes: { type: 'string' },
      },
    },
  }),
  Object.freeze({
    name: 'get_studio_technical_rider',
    description:
      'Return the official bilingual (FR/EN) 430 m² Annodine Studio Technical Rider with verified spaces, rates, transit access, 66-item equipment fleet summary, 6-month subscriptions, and honest on-site confirmation fields.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        lang: { type: 'string', enum: ['fr', 'en'] },
      },
    },
  }),
  Object.freeze({
    name: 'calculate_lighting_photometrics_and_sun',
    description:
      'Estimate continuous illuminance or metered flash exposure (lx.s required), aperture and contrast and simulate Paris / Saint-Ouen (48.906321° N, 2.344833° E, IGN) solar elevation, azimuth, sunrise/sunset, and window glazing incidence angle for Studio 1 & Studio 2.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mode: {
          type: 'string',
          enum: ['both', 'photometrics', 'solar'],
          description: 'Compute both photometrics & solar daylight (default), or only one.',
        },
        fixtureId: { type: 'string', enum: LIGHTING_FIXTURES.map((f) => f.id) },
        year:{type:'integer',minimum:1977,maximum:2099},
        windowTopM:{type:'number',minimum:.1,maximum:20},
        transmission:{type:'number',minimum:.01,maximum:1},
        meterConstant:{type:'number',minimum:100,maximum:500},
        ...Object.fromEntries(['reading','fillReading'].map(k=>[k,{type:'object',required:['value','distanceM','unit'],properties:{value:{type:'number',minimum:.0001},unit:{enum:['lx','lx.s']},distanceM:{type:'number',minimum:.3,maximum:30}}}])),
        ...Object.fromEntries(['profile','fillProfile'].map(k=>[k,{enum:['inverse','bare','hyper','fresnel15']}])),
        modifierGainStops:{type:'number',minimum:0,maximum:6},fillModifierGainStops:{type:'number',minimum:0,maximum:6},
        distanceM: { type: 'number', minimum: 0.3, maximum: 30 },
        modifierLossStops: { type: 'number', minimum: 0, maximum: 8 },
        dimmerPercent: { type: 'number', minimum: 1, maximum: 100 },
        iso: { type: 'number', minimum: 25, maximum: 102400 },
        shutterDenom: { type: 'number', minimum: 1, maximum: 8000 },
        fillFixtureId: { type: 'string', enum: LIGHTING_FIXTURES.map((f) => f.id) },
        fillDistanceM: { type: 'number', minimum: 0.3, maximum: 30 },
        fillModifierLossStops: { type: 'number', minimum: 0, maximum: 8 },
        fillDimmerPercent: { type: 'number', minimum: 1, maximum: 100 },
        month: { type: 'integer', minimum: 1, maximum: 12 },
        day: { type: 'integer', minimum: 1, maximum: 31 },
        hourLocal: { type: 'number', minimum: 0, exclusiveMaximum: 24 },
        windowOrientationDeg: { type: 'number', minimum: 0, maximum: 360 },
        windowTiltDeg: { type: 'number', minimum: 0, maximum: 90 },
        utcOffsetHours: { type: 'number', minimum: -12, maximum: 14 },
      },
    },
  }),
  Object.freeze({
    name: 'render_studio_lighting_diagram',
    description: 'Use this to draw a scaled overhead SVG with subject, camera, backdrop and lights. Specify coordinates in metres. Uses verified More Architecture & Design floorplans (Studio 1 Atelier C: 12.675 × 6.475 m; Studio 2 Atelier E: 8.645 × 8.00 m, alcove axis 11.465 m).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        spaceId: {type:'string',enum:['studio-1','studio-2','custom']},
        title: {type:'string',maxLength:120},
        roomWidthM: {type:'number',minimum:3,maximum:30}, roomDepthM: {type:'number',minimum:4,maximum:35},
        camera: {type:'object',properties:{sensorId:{type:'string',enum:Object.keys(CAMERA_SENSORS)},focalLengthMm:{type:'number',minimum:10,maximum:400},orientation:{type:'string',enum:['portrait','landscape']},xM:{type:'number'},yM:{type:'number'}}},
        subject: {type:'object',properties:{xM:{type:'number'},yM:{type:'number'},label:{type:'string'}}},
        backdrop: {type:'object',properties:{widthM:{type:'number'},label:{type:'string'}}},
        lights: {type:'array',items:{type:'object',properties:{xM:{type:'number'},yM:{type:'number'},label:{type:'string'}}}},
      },
    },
  }),
]);

function executeTool(name, args) {
  if (args !== undefined && (typeof args !== 'object' || args === null || Array.isArray(args))) {
    throw new ValidationError('Tool arguments must be a JSON object.');
  }
  const safeArgs = args ?? {};

  switch (name) {
    case 'estimate_paris_studio_quote': {
      const { includeHtml, ...quoteArgs } = safeArgs;
      const quote = calculateQuote(quoteArgs);
      if (includeHtml) {
        return { ...quote, printHtml: renderQuotePrintHtml(quote) };
      }
      return quote;
    }

    case 'search_annodine_equipment': {
      const { query = '', category = '', pricing = 'all', limit = 66 } = safeArgs;
      if (typeof query !== 'string') {
        throw new ValidationError('Field "query" must be a string.', 'query');
      }
      if (typeof category !== 'string') {
        throw new ValidationError('Field "category" must be a string.', 'category');
      }
      if (category !== '' && !VALID_CATEGORIES.has(category)) {
        throw new ValidationError(`Unknown category "${category}".`, 'category');
      }
      if (!VALID_PRICING_FILTERS.has(pricing)) {
        throw new ValidationError('Field "pricing" must be "all", "free", or "paid".', 'pricing');
      }
      assertIntInRange(limit, 'limit', 1, 66);
      return searchEquipment({ query, category, pricing, limit });
    }

    case 'calculate_studio_footprint':
      return calculateStudioFootprint(safeArgs);

    case 'compare_studio_lighting_and_power':
      return compareLightingAndPower(safeArgs);

    case 'generate_production_document':
      return generateProductionDocument(safeArgs);

    case 'get_studio_technical_rider': {
      if (safeArgs.lang !== undefined && safeArgs.lang !== 'fr' && safeArgs.lang !== 'en') {
        throw new ValidationError('Field "lang" must be "fr" or "en".', 'lang');
      }
      return generateStudioTechnicalRider(safeArgs.lang ?? 'fr');
    }

    case 'calculate_lighting_photometrics_and_sun': {
      const mode = safeArgs.mode ?? 'both';
      if (mode !== 'both' && mode !== 'photometrics' && mode !== 'solar') {
        throw new ValidationError('Field "mode" must be "both", "photometrics", or "solar".', 'mode');
      }
      const out = {};
      if (mode === 'both' || mode === 'photometrics') {
        out.photometrics = calculatePhotometricsAndExposure(safeArgs);
      }
      if (mode === 'both' || mode === 'solar') {
        out.solar_daylight = calculateParisSolarDaylight(safeArgs);
      }
      return out;
    }

    case 'render_studio_lighting_diagram':
      return {mimeType:'image/svg+xml',svg:renderLightingDiagramSvg(safeArgs)};

    default:
      throw new ValidationError(`Unknown tool "${name}".`, 'name');
  }
}

/**
 * Handle a parsed JSON-RPC 2.0 request object for POST /mcp.
 * @param {unknown} payload
 * @returns {{ httpStatus: number, body: object | null }}
 */
export function handleMcpJsonRpc(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      httpStatus: 400,
      body: {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request: JSON-RPC payload must be an object.' },
      },
    };
  }

  const { jsonrpc, id, method, params } = payload;
  const hasId = Object.prototype.hasOwnProperty.call(payload, 'id');
  const responseId = hasId ? id : null;

  if (jsonrpc !== '2.0' || typeof method !== 'string' || !method.trim()) {
    return {
      httpStatus: 400,
      body: {
        jsonrpc: '2.0',
        id: responseId,
        error: { code: -32600, message: 'Invalid Request: expected jsonrpc="2.0" and a method string.' },
      },
    };
  }

  // Notifications without an id
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    if (!hasId) {
      return { httpStatus: 202, body: null };
    }
    return { httpStatus: 200, body: { jsonrpc: '2.0', id: responseId, result: {} } };
  }

  if (method === 'ping') {
    return { httpStatus: 200, body: { jsonrpc: '2.0', id: responseId, result: {} } };
  }

  if (method === 'initialize') {
    const requestedVersion = params && typeof params === 'object' ? params.protocolVersion : undefined;
    const protocolVersion =
      typeof requestedVersion === 'string' && SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : MCP_PROTOCOL_VERSION;

    return {
      httpStatus: 200,
      body: {
        jsonrpc: '2.0',
        id: responseId,
        result: {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: MCP_SERVER_INFO,
          instructions:
            'Annodine Studio (Paris / Saint-Ouen, 430 m²) read-only MCP server: estimate verified studio & equipment quotes, search 66 live gear items (29 free + 37 paid), calculate optical shooting distances & 16A/32A power load, and generate bilingual FR/EN production documents.',
        },
      },
    };
  }

  if (method === 'tools/list') {
    return {
      httpStatus: 200,
      body: {
        jsonrpc: '2.0',
        id: responseId,
        result: {
          tools: MCP_TOOLS,
        },
      },
    };
  }

  if (method === 'tools/call') {
    if (!params || typeof params !== 'object' || Array.isArray(params) || typeof params.name !== 'string') {
      return {
        httpStatus: 200,
        body: {
          jsonrpc: '2.0',
          id: responseId,
          error: { code: -32602, message: 'Invalid params: "params.name" must be a non-empty tool name.' },
        },
      };
    }

    try {
      const result = executeTool(params.name, params.arguments);
      return {
        httpStatus: 200,
        body: {
          jsonrpc: '2.0',
          id: responseId,
          result: {
            content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
            isError: false,
          },
        },
      };
    } catch (err) {
      if (err instanceof ValidationError) {
        return {
          httpStatus: 200,
          body: {
            jsonrpc: '2.0',
            id: responseId,
            error: {
              code: -32602,
              message: `Invalid params: ${err.message}`,
              data: err.field ? { field: err.field } : undefined,
            },
          },
        };
      }
      return {
        httpStatus: 500,
        body: {
          jsonrpc: '2.0',
          id: responseId,
          error: { code: -32603, message: 'Internal error executing tool.' },
        },
      };
    }
  }

  return {
    httpStatus: 200,
    body: {
      jsonrpc: '2.0',
      id: responseId,
      error: { code: -32601, message: `Method not found: "${method}".` },
    },
  };
}

/**
 * Discovery manifest served at GET /.well-known/mcp/server.json
 */
export function getWellKnownMcpManifest() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/server.schema.json',
    name: MCP_SERVER_INFO.name,
    title: MCP_SERVER_INFO.title,
    version: MCP_SERVER_INFO.version,
    protocol_version: MCP_PROTOCOL_VERSION,
    description:
      'Public read-only MCP server for Annodine Studio (6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine, Paris). Verified studio pricing, 66-item equipment catalog, optics & 16A/32A lighting calculators, and bilingual production documents.',
    publisher: {
      name: STUDIO_INFO.brand,
      legal_entity: STUDIO_INFO.legal_entity,
      siren: STUDIO_INFO.siren,
      vat_number: STUDIO_INFO.vat_number,
      url: STUDIO_INFO.website,
    },
    transport: {
      type: 'streamable-http',
      endpoint: STUDIO_INFO.mcp_public_url,
      relative_path: '/mcp',
      jsonrpc: '2.0',
    },
    authentication: {
      type: 'none',
      read_only: true,
    },
    privacy: {
      sets_cookies: false,
      stores_user_data: false,
    },
    tools: MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      read_only: true,
    })),
  };
}

/**
 * Concise, factual llms.txt served at GET /llms.txt
 */
export function getLlmsTxt() {
  const spaceLines = SPACES.map(
    (s) =>
      `- ${s.name_fr} (${s.id}): ${s.area_m2} m², H ${s.ceiling_height_m} m, ${s.capacity_pax} pax — ${s.half_day_cents_ht / 100} € HT / 5h, ${s.full_day_cents_ht / 100} € HT / 10h${s.indicative_estimate ? ' (indicative estimate, studio confirmation required)' : ''}`
  );
  const subLines = SUBSCRIPTIONS.map(
    (sub) =>
      `- ${sub.name_fr}: ${sub.total_cents_ht / 100} € HT / ${sub.hours_included}h (${sub.hourly_cents_ht / 100} €/h)`
  );
  const toolLines = MCP_TOOLS.map((tool) => `- ${tool.name}: ${tool.description}`);

  return [
    '# Annodine Studio — Paris / Saint-Ouen (430 m² Photo, Video & Event Studios)',
    '',
    '> Official public API, clean-room production tools, and read-only MCP server for Annodine Studio.',
    '',
    '## Verified Identity & Location',
    `- Brand / Entity: ${STUDIO_INFO.brand} (${STUDIO_INFO.legal_entity}, SIREN ${STUDIO_INFO.siren}, VAT ${STUDIO_INFO.vat_number})`,
    `- Address: ${STUDIO_INFO.address} (${STUDIO_INFO.district_label})`,
    `- GPS Coordinates (IGN): ${STUDIO_INFO.coordinates.latitude}° N, ${STUDIO_INFO.coordinates.longitude}° E`,
    `- Common Areas (More Architecture & Design): Reception Hall ${STUDIO_INFO.common_areas.reception_hall_m2} m² | Corridor ${STUDIO_INFO.common_areas.corridor_length_m} m × ${STUDIO_INFO.common_areas.corridor_width_m} m`,
    `- Metro Access: ${STUDIO_INFO.transit.join(' | ')}`,
    `- Phone: ${STUDIO_INFO.phone}`,
    `- Website: ${STUDIO_INFO.website}`,
    `- Hours: ${STUDIO_INFO.opening_hours.weekdays_fr} | ${STUDIO_INFO.opening_hours.weekend_fr}`,
    `- Features: Ground-floor (plain-pied) PMR access to main stages & common areas (Studio 2 includes mezzanine + 1st floor), natural daylight, no fixed concrete cyclorama (14 BD paper rolls + 3 textured backdrops), VAT 20%`,
    '',
    '## Verified Spaces & Rates (EUR excl. VAT)',
    ...spaceLines,
    '',
    '## 6-Month Subscriptions (EUR excl. VAT)',
    ...subLines,
    '- Lighting Assistant: 300 € HT (half-day) / 500 € HT (full day)',
    '- Short 2h Slot: 160 € HT (Studio 1) / 180 € HT (Studio 2)',
    '- Progressive E-Commerce Retouching: 17.50 € HT/photo (1–100) · 15.00 € HT/photo (101–200) · Custom quote (>200)',
    '',
    '## Live Equipment Fleet',
    `- Source: ${CATALOG_METADATA.source}`,
    `- Inventory: ${CATALOG_METADATA.count} verified items (${CATALOG_METADATA.included_free_count} included free with studio booking + ${CATALOG_METADATA.paid_count} paid rentals)`,
    '',
    '## Public Endpoints (Zero Cookies, Read-Only)',
    '- POST /mcp — JSON-RPC 2.0 Model Context Protocol endpoint',
    '- GET /.well-known/mcp/server.json — MCP discovery manifest',
    '- GET /llms.txt — This document',
    '- GET /health — Service health check',
    '- GET /api/catalog — Full verified spaces, packs, subscriptions & 66 equipment items',
    '- POST /api/quote — Integer-cent studio & equipment quote calculator',
    '- POST /api/docs/generate — Bilingual FR/EN Call Sheet, Dual-Stage Call Sheet (with conflict detection), Model Release, Checklist & Technical Rider',
    '- POST /api/optics-lighting — Optical shooting distance & 230V 16A/32A lighting load calculator',
    '- POST /api/photometrics — Pro inverse-square Lux, incident F/T-stop & Key-to-Fill ratio calculator',
    '- POST /api/solar-daylight — Paris / Saint-Ouen (48.906321° N, 2.344833° E, IGN) solar elevation, azimuth & window incidence simulator',
    '- POST /api/lighting-diagram.svg — Clean-room vector SVG stage floorplan generator (with optional solar azimuth & Lux/T-stop overlays)',
    '- GET /api/observatory-2027 — Global Studio Pricing Observatory 2027 dataset',
    '',
    `## MCP Tools (${MCP_TOOLS.length} Read-Only Tools)`,
    ...toolLines,
    '',
  ].join('\n');
}

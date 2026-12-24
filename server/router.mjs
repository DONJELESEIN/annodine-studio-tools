/**
 * Isomorphic Web-Standards HTTP Router for Annodine Studio Public API & Read-Only MCP Server.
 * Shared identically by Node.js (server/server.mjs) and Cloudflare Workers (cloudflare/worker.mjs).
 * Guarantees: HEAD 200 on all GET routes, 0 Set-Cookie, X-Content-Type-Options: nosniff,
 * proper Cache-Control, strict 400/404/405 and JSON-RPC -32602 handling.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import {
  STUDIO_INFO,
  SPACES,
  SUBSCRIPTIONS,
  RETOUCHING_TIERS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_PACKS,
  CATALOG_METADATA,
  searchEquipment,
} from '../data/catalog.mjs';
import { calculateQuote, renderQuotePrintHtml } from '../engines/quote-engine.mjs';
import { generateProductionDocument } from '../engines/production-docs-engine.mjs';
import {
  calculateStudioFootprint,
  compareLightingAndPower,
  calculatePhotometricsAndExposure,
  calculateParisSolarDaylight,
  renderLightingDiagramSvg,
} from '../engines/optics-lighting-engine.mjs';
import {
  MCP_TOOLS,
  handleMcpJsonRpc,
  getWellKnownMcpManifest,
  getLlmsTxt,
} from '../mcp/annodine-mcp.mjs';
import { ValidationError } from '../utils/format.mjs';

const MAX_BODY_BYTES = 256 * 1024; // 256 KB strict upper bound

const BASE_SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
});

function buildHeaders(contentType, cacheControl, extra = {}) {
  return {
    ...BASE_SECURITY_HEADERS,
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ...extra,
  };
}

function jsonResponse(status, data, { cacheControl = 'no-store', isHead = false, extraHeaders = {} } = {}) {
  const headers = buildHeaders('application/json; charset=utf-8', cacheControl, extraHeaders);
  return new Response(isHead ? null : JSON.stringify(data), { status, headers });
}

function textResponse(status, text, contentType, { cacheControl = 'public, max-age=300', isHead = false, extraHeaders = {} } = {}) {
  const headers = buildHeaders(contentType, cacheControl, extraHeaders);
  return new Response(isHead ? null : text, { status, headers });
}

function methodNotAllowed(allowedMethods) {
  return jsonResponse(
    405,
    {
      error: 'method_not_allowed',
      message: `Method not allowed. Allowed: ${allowedMethods.join(', ')}`,
    },
    {
      cacheControl: 'no-store',
      extraHeaders: { Allow: allowedMethods.join(', ') },
    }
  );
}

/**
 * Bounded UTF-8 JSON body reader safe for both Node Fetch Request and Cloudflare Workers.
 * @param {Request} request
 */
async function readBoundedJson(request) {
  if (!request.body) {
    throw new ValidationError('Request body is required and must be valid JSON.');
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel errors
        }
        const err = new ValidationError(`Request body exceeds ${MAX_BODY_BYTES} byte limit.`);
        err.statusCode = 413;
        throw err;
      }
      chunks.push(value);
    }
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(merged).trim();
  if (!rawText) {
    throw new ValidationError('Request body is empty; expected JSON object.');
  }

  try {
    return JSON.parse(rawText);
  } catch {
    const err = new ValidationError('Malformed JSON in request body.');
    err.code = 'PARSE_ERROR';
    throw err;
  }
}

const GET_ROUTES = new Set([
  '/',
  '/health',
  '/.well-known/mcp/server.json',
  '/llms.txt',
  '/api/catalog',
  '/api/observatory-2027',
]);

const POST_ROUTES = new Set([
  '/mcp',
  '/api/quote',
  '/api/docs/generate',
  '/api/optics-lighting',
  '/api/photometrics',
  '/api/solar-daylight',
  '/api/lighting-diagram.svg',
]);

/**
 * Handle an incoming Web Standards Request.
 * @param {Request} request
 * @param {{ getObservatory2027?: () => Promise<object> | object }} [deps]
 * @returns {Promise<Response>}
 */
export async function handleHttpRequest(request, deps = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname.length > 1 && url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    const isKnown = GET_ROUTES.has(pathname) || POST_ROUTES.has(pathname);
    if (!isKnown) {
      return jsonResponse(404, { error: 'not_found', path: pathname });
    }
    return new Response(null, {
      status: 204,
      headers: {
        ...BASE_SECURITY_HEADERS,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  const isGetOrHead = method === 'GET' || method === 'HEAD';
  const isHead = method === 'HEAD';

  if (GET_ROUTES.has(pathname)) {
    if (!isGetOrHead) {
      return methodNotAllowed(['GET', 'HEAD', 'OPTIONS']);
    }

    switch (pathname) {
      case '/':
        return jsonResponse(
          200,
          {
            service: 'annodine-studio-tools',
            version: '1.0.0',
            studio: STUDIO_INFO.brand,
            website: STUDIO_INFO.website,
            mcp_live_endpoint: STUDIO_INFO.mcp_public_url,
            observatory_doi: '10.5281/zenodo.25611941',
            endpoints: {
              health: 'GET /health',
              mcp: 'POST /mcp',
              mcp_manifest: 'GET /.well-known/mcp/server.json',
              llms: 'GET /llms.txt',
              catalog: 'GET /api/catalog',
              quote: 'POST /api/quote',
              docs: 'POST /api/docs/generate',
              optics_lighting: 'POST /api/optics-lighting',
              photometrics: 'POST /api/photometrics',
              solar_daylight: 'POST /api/solar-daylight',
              lighting_diagram_svg: 'POST /api/lighting-diagram.svg',
              observatory_2027: 'GET /api/observatory-2027',
            },
          },
          { cacheControl: 'public, max-age=300', isHead }
        );

      case '/health':
        return jsonResponse(
          200,
          {
            status: 'ok',
            service: 'annodine-studio-tools',
            version: '1.0.0',
            studio: STUDIO_INFO.brand,
            equipment_count: CATALOG_METADATA.count,
            mcp_tools_count: MCP_TOOLS.length,
            timestamp: new Date().toISOString(),
          },
          { cacheControl: 'no-store', isHead }
        );

      case '/.well-known/mcp/server.json':
        return jsonResponse(200, getWellKnownMcpManifest(), {
          cacheControl: 'public, max-age=300',
          isHead,
        });

      case '/llms.txt':
        return textResponse(200, getLlmsTxt(), 'text/plain; charset=utf-8', {
          cacheControl: 'public, max-age=300',
          isHead,
        });

      case '/api/catalog': {
        const query = url.searchParams.get('q') ?? url.searchParams.get('query') ?? '';
        const category = url.searchParams.get('category') ?? '';
        const pricing = url.searchParams.get('pricing') ?? 'all';
        if (pricing !== 'all' && pricing !== 'free' && pricing !== 'paid') {
          return jsonResponse(
            400,
            { error: 'invalid_input', message: 'Query parameter "pricing" must be "all", "free", or "paid".' },
            { isHead }
          );
        }
        const filtered = searchEquipment({ query, category, pricing, limit: 66 });
        return jsonResponse(
          200,
          {
            studio: STUDIO_INFO,
            metadata: CATALOG_METADATA,
            spaces: SPACES,
            subscriptions: SUBSCRIPTIONS,
            retouching_tiers: RETOUCHING_TIERS,
            packs: EQUIPMENT_PACKS,
            categories: EQUIPMENT_CATEGORIES,
            equipment: filtered,
          },
          { cacheControl: 'public, max-age=300', isHead }
        );
      }

      case '/api/observatory-2027': {
        let observatoryData = {
          status: 'pending',
          source: 'annodine-observatory-2027',
          doi: '10.5281/zenodo.25611941',
          message: 'Global Studio Pricing Observatory 2027 dataset is available via Zenodo DOI 10.5281/zenodo.25611941.',
        };
        if (typeof deps.getObservatory2027 === 'function') {
          try {
            const loaded = await deps.getObservatory2027();
            if (loaded && typeof loaded === 'object') {
              observatoryData = loaded;
            }
          } catch {
            // Fall back cleanly to pending payload
          }
        }
        return jsonResponse(200, observatoryData, { cacheControl: 'no-store', isHead });
      }
    }
  }

  if (POST_ROUTES.has(pathname)) {
    if (method !== 'POST') {
      return methodNotAllowed(['POST', 'OPTIONS']);
    }

    if (pathname === '/mcp') {
      let parsed;
      try {
        parsed = await readBoundedJson(request);
      } catch (err) {
        const isParseErr = err instanceof ValidationError && err.code === 'PARSE_ERROR';
        const status = err.statusCode === 413 ? 413 : 400;
        return jsonResponse(status, {
          jsonrpc: '2.0',
          id: null,
          error: {
            code: isParseErr ? -32700 : -32600,
            message: isParseErr ? 'Parse error: invalid JSON.' : err.message,
          },
        });
      }

      const rpcResult = handleMcpJsonRpc(parsed);
      if (rpcResult.body === null) {
        return new Response(null, {
          status: rpcResult.httpStatus,
          headers: { ...BASE_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
        });
      }
      return jsonResponse(rpcResult.httpStatus, rpcResult.body, { cacheControl: 'no-store' });
    }

    let body;
    try {
      body = await readBoundedJson(request);
    } catch (err) {
      return jsonResponse(err.statusCode ?? 400, {
        error: err.code ?? 'invalid_input',
        message: err.message,
      });
    }

    try {
      switch (pathname) {
        case '/api/quote': {
          const { includeHtml, ...quoteInput } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new ValidationError('Quote payload must be a JSON object.');
          }
          const quote = calculateQuote(quoteInput);
          if (url.searchParams.get('format') === 'html') {
            return textResponse(200, renderQuotePrintHtml(quote), 'text/html; charset=utf-8', {
              cacheControl: 'no-store',
            });
          }
          return jsonResponse(200, includeHtml ? { ...quote, printHtml: renderQuotePrintHtml(quote) } : quote, {
            cacheControl: 'no-store',
          });
        }

        case '/api/docs/generate': {
          const doc = generateProductionDocument(body);
          const format = url.searchParams.get('format');
          if (format === 'html') {
            return textResponse(200, doc.printHtml, 'text/html; charset=utf-8', { cacheControl: 'no-store' });
          }
          if (format === 'markdown') {
            return textResponse(200, doc.markdown, 'text/markdown; charset=utf-8', { cacheControl: 'no-store' });
          }
          return jsonResponse(200, doc, { cacheControl: 'no-store' });
        }

        case '/api/optics-lighting': {
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new ValidationError('Optics/lighting payload must be a JSON object.');
          }
          const mode = body.mode ?? 'both';
          if (mode !== 'footprint' && mode !== 'lighting' && mode !== 'both') {
            throw new ValidationError('Field "mode" must be "footprint", "lighting", or "both".', 'mode');
          }
          const result = {};
          if (mode === 'footprint' || mode === 'both') {
            const fpInput = body.footprint && typeof body.footprint === 'object' ? body.footprint : body;
            result.footprint = calculateStudioFootprint(fpInput);
          }
          if (mode === 'lighting' || mode === 'both') {
            const ltInput = body.lighting && typeof body.lighting === 'object' ? body.lighting : body;
            result.lighting = compareLightingAndPower(ltInput);
          }
          return jsonResponse(200, result, { cacheControl: 'no-store' });
        }

        case '/api/photometrics': {
          const result = calculatePhotometricsAndExposure(body);
          return jsonResponse(200, result, { cacheControl: 'no-store' });
        }

        case '/api/solar-daylight': {
          const result = calculateParisSolarDaylight(body);
          return jsonResponse(200, result, { cacheControl: 'no-store' });
        }

        case '/api/lighting-diagram.svg': {
          const svg = renderLightingDiagramSvg(body);
          return textResponse(200, svg, 'image/svg+xml; charset=utf-8', { cacheControl: 'no-store' });
        }
      }
    } catch (err) {
      if (err instanceof ValidationError) {
        return jsonResponse(400, {
          error: 'invalid_input',
          field: err.field ?? null,
          message: err.message,
        });
      }
      return jsonResponse(500, {
        error: 'internal_error',
        message: 'Unexpected server error.',
      });
    }
  }

  return jsonResponse(404, { error: 'not_found', path: pathname }, { isHead });
}

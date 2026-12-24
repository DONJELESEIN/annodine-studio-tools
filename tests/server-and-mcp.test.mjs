import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAnnodineServer } from '../server/server.mjs';
import worker from '../cloudflare/worker.mjs';
import * as annodineIndex from '../index.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function withLiveServer(options, fn) {
  const server = createAnnodineServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Live HTTP server: all GET routes return 200, HEAD 200 empty body, 0 Set-Cookie, and security headers', async () => {
  await withLiveServer({ observatoryPath: '/nonexistent/observatory-2027.json' }, async (baseUrl) => {
    const getRoutes = [
      '/',
      '/health',
      '/.well-known/mcp/server.json',
      '/llms.txt',
      '/api/catalog',
      '/api/observatory-2027',
    ];

    for (const route of getRoutes) {
      const getRes = await fetch(`${baseUrl}${route}`);
      assert.equal(getRes.status, 200, `GET ${route} expected 200`);
      assert.equal(getRes.headers.get('set-cookie'), null, `GET ${route} must emit 0 Set-Cookie`);
      assert.equal(getRes.headers.get('x-content-type-options'), 'nosniff');
      assert.ok(getRes.headers.get('cache-control'), `GET ${route} must have Cache-Control`);
      const bodyText = await getRes.text();
      assert.ok(bodyText.length > 0, `GET ${route} must have body`);

      const headRes = await fetch(`${baseUrl}${route}`, { method: 'HEAD' });
      assert.equal(headRes.status, 200, `HEAD ${route} expected 200`);
      assert.equal(headRes.headers.get('set-cookie'), null, `HEAD ${route} must emit 0 Set-Cookie`);
      assert.equal(headRes.headers.get('x-content-type-options'), 'nosniff');
      const headBody = await headRes.text();
      assert.equal(headBody, '', `HEAD ${route} must return empty body`);
    }

    const health = await (await fetch(`${baseUrl}/health`)).json();
    assert.equal(health.status, 'ok');
    assert.equal(health.equipment_count, 66);
    assert.equal(health.mcp_tools_count, 8);

    const manifest = await (await fetch(`${baseUrl}/.well-known/mcp/server.json`)).json();
    assert.equal(manifest.name, 'annodine-studio-mcp');
    assert.equal(manifest.publisher.vat_number, 'FR78952404028');
    assert.equal(manifest.transport.endpoint, 'https://www.annodinestudio.fr/mcp');
    assert.equal(manifest.tools.length, 8);
    assert.equal(manifest.privacy.sets_cookies, false);

    const llms = await (await fetch(`${baseUrl}/llms.txt`)).text();
    assert.ok(llms.includes('Annodine Studio'));
    assert.ok(llms.includes('952 404 028'));
    assert.ok(llms.includes('FR78952404028'));
    assert.ok(llms.includes('48.906321'));
    assert.ok(llms.includes('2.344833'));
    assert.ok(llms.includes('66 verified items'));
    assert.doesNotMatch(llms, /100% ground-floor|plain-pied intégral/i);

    const catalog = await (await fetch(`${baseUrl}/api/catalog?pricing=free`)).json();
    assert.equal(catalog.equipment.matched_count, 29);

    const obsPending = await (await fetch(`${baseUrl}/api/observatory-2027`)).json();
    assert.equal(obsPending.status, 'pending');
    assert.equal(obsPending.doi, '10.5281/zenodo.25611941');
  });
});

test('Live HTTP server: /api/observatory-2027 serves bundled CC0 dataset by default and custom file when configured', async () => {
  await withLiveServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/observatory-2027`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.studios.length, 58);
  });

  const dir = await mkdtemp(path.join(tmpdir(), 'annodine-obs-'));
  const obsFile = path.join(dir, 'global-studio-pricing-2027.json');
  const fixture = { status: 'published', year: 2027, cities: ['Paris', 'London', 'New York'] };
  await writeFile(obsFile, JSON.stringify(fixture), 'utf8');

  try {
    await withLiveServer({ observatoryPath: obsFile }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/observatory-2027`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('set-cookie'), null);
      const data = await res.json();
      assert.deepEqual(data, fixture);
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Live HTTP server: POST API routes, SVG output, and strict 400 / 404 / 405 error handling', async () => {
  await withLiveServer({}, async (baseUrl) => {
    const quoteRes = await fetch(`${baseUrl}/api/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spaceId: 'studio-1', durationType: 'half_day', days: 1 }),
    });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.headers.get('set-cookie'), null);
    const quoteData = await quoteRes.json();
    assert.equal(quoteData.breakdown_cents_ht.total_ht_cents, 40000);
    assert.equal(quoteData.breakdown_cents_ht.total_ttc_cents, 48000);

    const htmlRes = await fetch(`${baseUrl}/api/quote?format=html`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spaceId: 'studio-1', clientName: '<script>x</script>' }),
    });
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.headers.get('content-type').includes('text/html'));
    const htmlBody = await htmlRes.text();
    assert.ok(!htmlBody.includes('<script>'));

    const docRes = await fetch(`${baseUrl}/api/docs/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'model_release', lang: 'en', modelName: 'Alex' }),
    });
    assert.equal(docRes.status, 200);
    const docData = await docRes.json();
    assert.equal(docData.document_type, 'model_release');
    assert.ok(docData.data.legal_disclaimer.includes('Informational template, not legal advice'));

    const optRes = await fetch(`${baseUrl}/api/optics-lighting`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sensorId: 'full_frame',
        focalLengthMm: 85,
        subjectType: 'full_body',
        fixtures: [{ id: 'aputure-600d-pro', qty: 6 }],
      }),
    });
    assert.equal(optRes.status, 200);
    const optData = await optRes.json();
    assert.ok(optData.footprint.distances_m.camera_to_subject_m > 0);
    assert.equal(optData.lighting.electrical.status, 'overload_16a');

    const svgRes = await fetch(`${baseUrl}/api/lighting-diagram.svg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spaceId: 'studio-1',
        photometrics: { fixtureId: 'aputure-600d-pro', distanceM: 2, iso: 400, shutterDenom: 50 },
        solar: { month: 6, hourLocal: 14, windowOrientationDeg: 180 },
      }),
    });
    assert.equal(svgRes.status, 200);
    assert.equal(svgRes.headers.get('set-cookie'), null);
    assert.ok(svgRes.headers.get('content-type').includes('image/svg+xml'));
    const svgText = await svgRes.text();
    assert.ok(svgText.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svgText.includes('PHOTOMETRICS · LUX / T-STOP'));
    assert.ok(svgText.includes('solar-azimuth-indicator'));

    const photoRes = await fetch(`${baseUrl}/api/photometrics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fixtureId: 'aputure-600d-pro',
        distanceM: 2,
        modifierLossStops: 0,
        iso: 400,
        shutterDenom: 50,
        fillFixtureId: 'aputure-600d-pro',
        fillDistanceM: 4,
        fillModifierLossStops: 0,
      }),
    });
    assert.equal(photoRes.status, 200);
    assert.equal(photoRes.headers.get('set-cookie'), null);
    const photoData = await photoRes.json();
    assert.equal(photoData.key.lux, 5537.5);
    assert.equal(photoData.key_to_fill.ratio_label, '4:1');

    const solarRes = await fetch(`${baseUrl}/api/solar-daylight`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month: 6, day: 21, hourLocal: 13.85, windowOrientationDeg: 180 }),
    });
    assert.equal(solarRes.status, 200);
    assert.equal(solarRes.headers.get('set-cookie'), null);
    const solarData = await solarRes.json();
    assert.equal(solarData.location.latitude_deg, 48.906321);
    assert.equal(solarData.location.longitude_deg, 2.344833);
    assert.equal(solarData.window_analysis.direct_sun_enters_window, true);

    const dualPayload = JSON.stringify({
      type: 'dual_stage_call_sheet',
      lang: 'fr',
      studio1: { schedule: [{ startTime: '10:00', endTime: '12:00', activity: 'Set 1', photographer: 'Alex' }] },
      studio2: { schedule: [{ startTime: '11:00', endTime: '13:00', activity: 'Set 2', photographer: 'Alex' }] },
    });
    const dualDocRes = await fetch(`${baseUrl}/api/docs/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: dualPayload,
    });
    assert.equal(dualDocRes.status, 200);
    assert.equal(dualDocRes.headers.get('set-cookie'), null);
    const dualDocData = await dualDocRes.json();
    assert.equal(dualDocData.document_type, 'dual_stage_call_sheet');
    assert.equal(dualDocData.data.conflict_summary.has_conflicts, true);

    const dualHtmlRes = await fetch(`${baseUrl}/api/docs/generate?format=html`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: dualPayload,
    });
    assert.equal(dualHtmlRes.status, 200);
    assert.ok(dualHtmlRes.headers.get('content-type').includes('text/html'));
    assert.ok((await dualHtmlRes.text()).includes('ALERTE CONFLITS'));

    const dualMdRes = await fetch(`${baseUrl}/api/docs/generate?format=markdown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: dualPayload,
    });
    assert.equal(dualMdRes.status, 200);
    assert.ok(dualMdRes.headers.get('content-type').includes('text/markdown'));
    assert.ok((await dualMdRes.text()).includes('CONFLIT ÉQUIPE'));

    for (const postOnly of ['/api/photometrics', '/api/solar-daylight', '/api/lighting-diagram.svg']) {
      const wrongRes = await fetch(`${baseUrl}${postOnly}`);
      assert.equal(wrongRes.status, 405, `GET ${postOnly} expected 405`);
      assert.ok(wrongRes.headers.get('allow').includes('POST'));
    }

    const badQuote = await fetch(`${baseUrl}/api/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spaceId: 'unknown-space' }),
    });
    assert.equal(badQuote.status, 400);

    const badJson = await fetch(`${baseUrl}/api/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-json',
    });
    assert.equal(badJson.status, 400);

    const notFound = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFound.status, 404);

    const wrongMethodMcp = await fetch(`${baseUrl}/mcp`);
    assert.equal(wrongMethodMcp.status, 405);
    assert.ok(wrongMethodMcp.headers.get('allow').includes('POST'));

    const wrongMethodCatalog = await fetch(`${baseUrl}/api/catalog`, { method: 'POST', body: '{}' });
    assert.equal(wrongMethodCatalog.status, 405);
    assert.ok(wrongMethodCatalog.headers.get('allow').includes('GET'));

    const preflight = await fetch(`${baseUrl}/mcp`, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
  });
});

test('Live HTTP server: Full MCP JSON-RPC 2.0 cycle (initialize -> tools/list -> 8 tools/call + -32602/-32601/-32700)', async () => {
  await withLiveServer({}, async (baseUrl) => {
    const rpc = async (body) => {
      const res = await fetch(`${baseUrl}/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      assert.equal(res.headers.get('set-cookie'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      const text = await res.text();
      return { status: res.status, json: text ? JSON.parse(text) : null };
    };

    const init = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', clientInfo: { name: 'test-client', version: '1.0' } },
    });
    assert.equal(init.status, 200);
    assert.equal(init.json.result.protocolVersion, '2025-03-26');
    assert.equal(init.json.result.serverInfo.name, 'annodine-studio-mcp');

    const notif = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
    assert.equal(notif.status, 202);
    assert.equal(notif.json, null);

    const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.equal(list.status, 200);
    const names = list.json.result.tools.map((t) => t.name);
    assert.deepEqual(names, [
      'estimate_paris_studio_quote',
      'search_annodine_equipment',
      'calculate_studio_footprint',
      'compare_studio_lighting_and_power',
      'generate_production_document',
      'get_studio_technical_rider',
      'calculate_lighting_photometrics_and_sun',
      'render_studio_lighting_diagram',
    ]);
    assert.ok(list.json.result.tools.every((t) => t.annotations.readOnlyHint === true));

    const validCalls = [
      { name: 'estimate_paris_studio_quote', arguments: { spaceId: 'studio-2', durationType: 'full_day', days: 2 } },
      { name: 'estimate_paris_studio_quote', arguments: { spaceId: 'studio-1', duration: 'two_hours', retouching_photos: 150 } },
      { name: 'search_annodine_equipment', arguments: { query: 'coloredge', pricing: 'paid' } },
      { name: 'calculate_studio_footprint', arguments: { sensorId: 'medium_format_gfx', focalLengthMm: 80, subjectType: 'half_body' } },
      { name: 'compare_studio_lighting_and_power', arguments: { fixtures: ['aputure-600d-pro', 'nanlite-forza-500b-ii'] } },
      { name: 'generate_production_document', arguments: { type: 'call_sheet', lang: 'fr', spaceId: 'studio-1' } },
      {
        name: 'generate_production_document',
        arguments: {
          type: 'dual_stage_call_sheet',
          lang: 'fr',
          studio1: { schedule: [{ startTime: '09:00', endTime: '11:00', activity: 'Look 1', model: 'Eva' }] },
          studio2: { schedule: [{ startTime: '10:00', endTime: '12:00', activity: 'Look 2', model: 'Eva' }] },
        },
      },
      { name: 'get_studio_technical_rider', arguments: { lang: 'en' } },
      {
        name: 'calculate_lighting_photometrics_and_sun',
        arguments: {
          fixtureId: 'aputure-600d-pro',
          distanceM: 2,
          iso: 400,
          shutterDenom: 50,
          fillFixtureId: 'aputure-amaran-300c',
          fillDistanceM: 2,
          month: 6,
          hourLocal: 14,
          windowOrientationDeg: 180,
        },
      },
      { name: 'render_studio_lighting_diagram', arguments: { spaceId: 'studio-1' } },
    ];

    for (let i = 0; i < validCalls.length; i += 1) {
      const res = await rpc({ jsonrpc: '2.0', id: 10 + i, method: 'tools/call', params: validCalls[i] });
      assert.equal(res.status, 200);
      assert.equal(res.json.error, undefined, `Tool ${validCalls[i].name} should not error`);
      assert.equal(res.json.result.isError, false);
      assert.ok(Array.isArray(res.json.result.content));
      assert.ok(res.json.result.structuredContent);
    }

    const invalidArgs = await rpc({
      jsonrpc: '2.0',
      id: 99,
      method: 'tools/call',
      params: { name: 'estimate_paris_studio_quote', arguments: { spaceId: 'mars-stage', days: 999 } },
    });
    assert.equal(invalidArgs.status, 200);
    assert.equal(invalidArgs.json.error.code, -32602);

    const unknownTool = await rpc({
      jsonrpc: '2.0',
      id: 100,
      method: 'tools/call',
      params: { name: 'delete_everything', arguments: {} },
    });
    assert.equal(unknownTool.status, 200);
    assert.equal(unknownTool.json.error.code, -32602);

    const unknownMethod = await rpc({ jsonrpc: '2.0', id: 101, method: 'resources/delete' });
    assert.equal(unknownMethod.status, 200);
    assert.equal(unknownMethod.json.error.code, -32601);

    const badJson = await rpc('{broken json');
    assert.equal(badJson.status, 400);
    assert.equal(badJson.json.error.code, -32700);
  });
});

test('Cloudflare Worker entrypoint has ZERO node:fs imports and serves HEAD 200, APIs & 8 MCP tools cleanly', async () => {
  const edgeRuntimeFiles = [
    'cloudflare/worker.mjs',
    'server/router.mjs',
    'mcp/annodine-mcp.mjs',
    'data/catalog.mjs',
    'utils/format.mjs',
    'engines/quote-engine.mjs',
    'engines/production-docs-engine.mjs',
    'engines/optics-lighting-engine.mjs',
    'engines/incident.mjs',
  ];
  for (const relPath of edgeRuntimeFiles) {
    const src = await readFile(path.join(REPO_ROOT, relPath), 'utf8');
    assert.ok(!/from\s+['"]node:/.test(src), `${relPath} must have zero node:* imports for Cloudflare Workers`);
    assert.ok(!/from\s+['"]fs['"]/.test(src), `${relPath} must have zero fs imports`);
  }

  const headReq = new Request('https://www.annodinestudio.fr/.well-known/mcp/server.json', { method: 'HEAD' });
  const headRes = await worker.fetch(headReq, {}, {});
  assert.equal(headRes.status, 200);
  assert.equal(headRes.headers.get('set-cookie'), null);
  assert.equal(await headRes.text(), '');

  const mcpReq = new Request('https://www.annodinestudio.fr/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 'cf-1',
      method: 'tools/call',
      params: { name: 'render_studio_lighting_diagram', arguments: { spaceId: 'studio-2' } },
    }),
  });
  const mcpRes = await worker.fetch(mcpReq, {}, {});
  assert.equal(mcpRes.status, 200);
  assert.equal(mcpRes.headers.get('set-cookie'), null);
  const mcpJson = await mcpRes.json();
  assert.match(mcpJson.result.structuredContent.svg, /<svg/);

  const photoWorkerReq = new Request('https://www.annodinestudio.fr/api/photometrics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fixtureId: 'aputure-600d-pro', distanceM: 2, iso: 100, shutterDenom: 50 }),
  });
  const photoWorkerRes = await worker.fetch(photoWorkerReq, {}, {});
  assert.equal(photoWorkerRes.status, 200);
  assert.equal((await photoWorkerRes.json()).key.lux, 5537.5);

  const obsReq = new Request('https://www.annodinestudio.fr/api/observatory-2027');
  const obsRes = await worker.fetch(
    obsReq,
    { OBSERVATORY_2027_JSON: JSON.stringify({ status: 'edge_ready', year: 2027 }) },
    {}
  );
  assert.equal(obsRes.status, 200);
  const obsJson = await obsRes.json();
  assert.equal(obsJson.status, 'edge_ready');
});

test('Edge cases, barrel exports, MCP manifests (server.json & smithery.yaml), and zero private/internal logic', async () => {
  assert.equal(typeof annodineIndex.calculateQuote, 'function');
  assert.equal(typeof annodineIndex.renderQuotePrintHtml, 'function');
  assert.equal(typeof annodineIndex.generateCallSheet, 'function');
  assert.equal(typeof annodineIndex.generateDualStageCallSheet, 'function');
  assert.equal(typeof annodineIndex.calculateStudioFootprint, 'function');
  assert.equal(typeof annodineIndex.calculatePhotometricsAndExposure, 'function');
  assert.equal(typeof annodineIndex.calculateParisSolarDaylight, 'function');
  assert.equal(typeof annodineIndex.renderLightingDiagramSvg, 'function');
  assert.equal(typeof annodineIndex.handleMcpJsonRpc, 'function');

  // Official MCP Registry server.json schema invariants
  const serverJson = JSON.parse(await readFile(path.join(REPO_ROOT, 'server.json'), 'utf8'));
  assert.equal(serverJson.name, 'io.github.DONJELESEIN/annodine-studio-tools');
  assert.ok(serverJson.description.length > 0 && serverJson.description.length <= 100);
  assert.ok(serverJson.title.length > 0 && serverJson.title.length <= 100);
  assert.equal(serverJson.remotes[0].type, 'streamable-http');
  assert.equal(serverJson.remotes[0].url, 'https://www.annodinestudio.fr/mcp');

  // Smithery manifest points to live HTTP endpoint
  const smitheryYaml = await readFile(path.join(REPO_ROOT, 'smithery.yaml'), 'utf8');
  assert.match(smitheryYaml, /type:\s*http/);
  assert.match(smitheryYaml, /https:\/\/www\.annodinestudio\.fr\/mcp/);

  await withLiveServer({}, async (baseUrl) => {
    const badPricing = await fetch(`${baseUrl}/api/catalog?pricing=vip`);
    assert.equal(badPricing.status, 400);

    const emptyPost = await fetch(`${baseUrl}/api/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(emptyPost.status, 400);

    const hugePost = await fetch(`${baseUrl}/api/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'A'.repeat(300_000) }),
    });
    assert.equal(hugePost.status, 413);

    const pingRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'p1', method: 'ping' }),
    });
    assert.equal(pingRes.status, 200);
    assert.deepEqual((await pingRes.json()).result, {});

    const invalidEnvelope = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hello: 'world' }),
    });
    assert.equal(invalidEnvelope.status, 400);
    assert.equal((await invalidEnvelope.json()).error.code, -32600);
  });
});

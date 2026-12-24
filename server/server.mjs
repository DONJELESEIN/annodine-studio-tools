/**
 * Annodine Studio Node.js HTTP & MCP Server (zero external npm dependencies).
 * Bridges Node http.IncomingMessage/ServerResponse to the shared Web Standards router
 * and serves the open CC0-1.0 2027 Global Studio Pricing Observatory JSON dataset.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { handleHttpRequest } from './router.mjs';

export const DEFAULT_OBSERVATORY_PATH = fileURLToPath(
  new URL('../data/observatory-2027/global-studio-pricing-2027.json', import.meta.url)
);

async function loadObservatoryFile(filePath) {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Create a Node.js HTTP server serving all public Annodine Studio API & MCP routes.
 * @param {{ observatoryPath?: string }} [options]
 */
export function createAnnodineServer(options = {}) {
  const observatoryPath = options.observatoryPath ?? process.env.ANNODINE_OBSERVATORY_PATH ?? DEFAULT_OBSERVATORY_PATH;

  return http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || '127.0.0.1';
      const url = `http://${host}${req.url || '/'}`;
      const method = (req.method || 'GET').toUpperCase();

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const v of value) headers.append(key, v);
        } else {
          headers.set(key, value);
        }
      }

      const init = { method, headers };
      if (method !== 'GET' && method !== 'HEAD') {
        init.body = Readable.toWeb(req);
        init.duplex = 'half';
      }

      const webReq = new Request(url, init);
      const webRes = await handleHttpRequest(webReq, {
        getObservatory2027: () => loadObservatoryFile(observatoryPath),
      });

      res.statusCode = webRes.status;
      for (const [key, value] of webRes.headers.entries()) {
        // Defense-in-depth: never emit Set-Cookie
        if (key.toLowerCase() === 'set-cookie') continue;
        res.setHeader(key, value);
      }

      if (method === 'HEAD' || !webRes.body) {
        res.end();
        return;
      }

      const arrayBuf = await webRes.arrayBuffer();
      res.end(Buffer.from(arrayBuf));
    } catch {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: 'internal_error', message: 'Server failed to handle request.' }));
    }
  });
}

// Allow running directly via `node server/server.mjs`
const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && process.argv[1] === currentFile) {
  const port = Number.parseInt(process.env.PORT ?? '8787', 10);
  const host = process.env.HOST ?? '127.0.0.1';
  const server = createAnnodineServer();
  server.listen(port, host, () => {
    const addr = server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : port;
    process.stdout.write(
      JSON.stringify({
        event: 'annodine_server_started',
        url: `http://${host}:${actualPort}`,
        mcp: `http://${host}:${actualPort}/mcp`,
      }) + '\n'
    );
  });
}

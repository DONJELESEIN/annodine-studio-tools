/**
 * Annodine Studio Cloudflare Workers Entrypoint (zero Node fs / zero external deps).
 * Serves https://www.annodinestudio.fr/mcp and all clean-room HTTP API routes at the edge.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

import { handleHttpRequest } from '../server/router.mjs';

export default {
  /**
   * @param {Request} request
   * @param {{ OBSERVATORY_2027_JSON?: string }} env
   * @param {ExecutionContext} _ctx
   * @returns {Promise<Response>}
   */
  async fetch(request, env, _ctx) {
    return handleHttpRequest(request, {
      async getObservatory2027() {
        if (env && typeof env.OBSERVATORY_2027_JSON === 'string' && env.OBSERVATORY_2027_JSON.trim()) {
          try {
            return JSON.parse(env.OBSERVATORY_2027_JSON);
          } catch {
            return null;
          }
        }
        return null;
      },
    });
  },
};

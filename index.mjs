/**
 * Annodine Studio Open-Source Production Tools — Public Barrel Export.
 * Zero external dependencies · MIT License · Copyright (c) 2026 Annodine Studio.
 */

export * from './data/catalog.mjs';
export * from './engines/quote-engine.mjs';
export * from './engines/production-docs-engine.mjs';
export * from './engines/optics-lighting-engine.mjs';
export * from './mcp/annodine-mcp.mjs';
export { handleHttpRequest } from './server/router.mjs';
export { ValidationError, escapeHtml, escapeXml, formatCurrencyCents, centsToDecimalString } from './utils/format.mjs';

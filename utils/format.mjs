/**
 * Clean-room formatting, escaping, integer-cents arithmetic, and validation utilities.
 * Copyright (c) 2026 Annodine Studio (MIT License)
 */

export class ValidationError extends Error {
  /**
   * @param {string} message
   * @param {string} [field]
   */
  constructor(message, field = undefined) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'INVALID_INPUT';
    this.statusCode = 400;
    if (field !== undefined) {
      this.field = field;
    }
  }
}

/**
 * Strict HTML escaping to prevent XSS in generated print HTML documents.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Strict XML escaping for SVG text and attribute values.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeXml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Multiply integer cents by a basis-points integer rate (10000 bps = 100%).
 * Rounds to nearest integer cent using half-away-from-zero semantics.
 * @param {number} cents
 * @param {number} bps
 * @returns {number}
 */
export function applyBps(cents, bps) {
  if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(bps)) {
    throw new ValidationError('Integer cents and basis points are required.');
  }
  const sign = cents * bps < 0 ? -1 : 1;
  return sign * Math.round((Math.abs(cents) * Math.abs(bps)) / 10000);
}

/**
 * Convert integer cents to a fixed 2-decimal string without floating-point drift.
 * @param {number} cents
 * @returns {string}
 */
export function centsToDecimalString(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new ValidationError('Amount must be a safe integer in cents.');
  }
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

/**
 * Format integer cents in a human-readable currency string.
 * @param {number} cents
 * @param {'EUR'|'USD'|'GBP'} [currency='EUR']
 * @param {'fr'|'en'} [lang='fr']
 * @returns {string}
 */
export function formatCurrencyCents(cents, currency = 'EUR', lang = 'fr') {
  if (!Number.isSafeInteger(cents)) {
    throw new ValidationError('Amount must be a safe integer in cents.');
  }
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const thousandsSep = lang === 'fr' ? '\u202f' : ',';
  const decimalSep = lang === 'fr' ? ',' : '.';
  const wholeFormatted = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
  const numberPart = `${negative ? '-' : ''}${wholeFormatted}${decimalSep}${frac}`;

  if (currency === 'EUR') {
    return lang === 'fr' ? `${numberPart}\u00a0€` : `€${numberPart}`;
  }
  if (currency === 'USD') {
    return lang === 'fr' ? `${numberPart}\u00a0$` : `$${numberPart}`;
  }
  if (currency === 'GBP') {
    return lang === 'fr' ? `${numberPart}\u00a0£` : `£${numberPart}`;
  }
  return `${numberPart} ${currency}`;
}

/**
 * Assert an integer within [min, max].
 * @param {unknown} value
 * @param {string} field
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function assertIntInRange(value, field, min, max) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ValidationError(`Field "${field}" must be an integer between ${min} and ${max}.`, field);
  }
  return value;
}

/**
 * Assert a finite number within [min, max].
 * @param {unknown} value
 * @param {string} field
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function assertNumberInRange(value, field, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new ValidationError(`Field "${field}" must be a number between ${min} and ${max}.`, field);
  }
  return value;
}

/**
 * Round a floating number to `decimals` places for display/geometry payloads.
 * @param {number} value
 * @param {number} [decimals=2]
 * @returns {number}
 */
export function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

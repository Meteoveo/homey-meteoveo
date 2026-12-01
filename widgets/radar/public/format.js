/* The radar widget's map format (ADR-0829, amendment 2026-12-01): the map's
 * height from its width and the `format` setting. A plain script for the
 * widget page (window.MV_RADAR_FORMAT) and a CommonJS module for the tests.
 *
 * `auto` - also a widget saved before the setting existed, or any unknown
 * value - is the 0.1.1 rule: square up to 400 px, 4:3 above. The bounds hold
 * for every format: the time pill and the legend need room under 140 px, and
 * every decoded frame is a canvas of the map size (14 of them, at up to 2x),
 * so the map stops at 640 px. Between 140 and 853 px of width the automatic
 * height is the 0.1.1 one to the pixel; only wider columns are capped. */
(function (global) {
  'use strict';
  const FORMATS = ['auto', 'square', 'landscape', 'wide', 'portrait'];
  // Height / width of the fixed shapes.
  const RATIOS = { square: 1, landscape: 3 / 4, wide: 9 / 16, portrait: 4 / 3 };
  const MIN_HEIGHT = 140;
  const MAX_HEIGHT = 640;

  /** The map's height in CSS px for a map `width` px wide in `format`. */
  function mapHeight(width, format) {
    const w = Number.isFinite(Number(width)) ? Number(width) : 0;
    const known = typeof format === 'string' && Object.prototype.hasOwnProperty.call(RATIOS, format);
    const h = known ? Math.round(w * RATIOS[format]) : (w <= 400 ? w : Math.round(w * 0.75));
    return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(h)));
  }

  const api = { FORMATS, MIN_HEIGHT, MAX_HEIGHT, mapHeight };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.MV_RADAR_FORMAT = api;
}(typeof window !== 'undefined' ? window : globalThis));

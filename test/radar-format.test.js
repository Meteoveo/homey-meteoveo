'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { FORMATS, MIN_HEIGHT, MAX_HEIGHT, mapHeight } = require('../widgets/radar/public/format');

// The map height before the format setting existed (widgets/radar/public/index.html up to 0.1.1).
const legacy = (w) => (w <= 400 ? w : Math.round(w * 0.75));

test('the known formats, automatic first', () => {
  assert.deepEqual(FORMATS, ['auto', 'square', 'landscape', 'wide', 'portrait']);
  assert.equal(MIN_HEIGHT, 140);
  assert.equal(MAX_HEIGHT, 640);
});

test('automatic is the height of 0.1.1, to the pixel, on every realistic dashboard width', () => {
  for (let w = 140; w <= 853; w++) assert.equal(mapHeight(w, 'auto'), legacy(w), `width ${w}`);
  assert.equal(mapHeight(360, 'auto'), 360);
  assert.equal(mapHeight(400, 'auto'), 400);
  assert.equal(mapHeight(401, 'auto'), 301);
  assert.equal(mapHeight(480, 'auto'), 360);
});

test('a widget saved before the setting (no value) or with an unknown one gets automatic', () => {
  for (const format of [undefined, null, '', 'banana', 'Square', '__proto__', 'toString', 42, {}]) {
    for (const w of [280, 300, 360, 480, 600, 800]) assert.equal(mapHeight(w, format), legacy(w), `${String(format)} @ ${w}`);
  }
});

test('the fixed shapes: 1:1, 4:3, 16:9 and 3:4 of the width, rounded', () => {
  assert.equal(mapHeight(300, 'square'), 300);
  assert.equal(mapHeight(480, 'square'), 480);
  assert.equal(mapHeight(300, 'landscape'), 225);
  assert.equal(mapHeight(480, 'landscape'), 360);
  assert.equal(mapHeight(300, 'wide'), 169); // 168.75
  assert.equal(mapHeight(480, 'wide'), 270);
  assert.equal(mapHeight(300, 'portrait'), 400);
  assert.equal(mapHeight(301, 'portrait'), 401); // 401.33
  assert.equal(mapHeight(450, 'portrait'), 600);
});

test('never lower than 140 px: the time pill and the legend need room', () => {
  assert.equal(mapHeight(240, 'wide'), 140); // 135
  assert.equal(mapHeight(200, 'landscape'), 150);
  assert.equal(mapHeight(160, 'landscape'), 140); // 120
  assert.equal(mapHeight(120, 'square'), 140);
  assert.equal(mapHeight(100, 'auto'), 140);
  for (const format of FORMATS) for (const w of [0, 1, 50, 139]) assert.ok(mapHeight(w, format) >= MIN_HEIGHT, `${format} @ ${w}`);
});

test('never higher than 640 px: every decoded frame is a canvas of the map size', () => {
  assert.equal(mapHeight(800, 'portrait'), 640);
  assert.equal(mapHeight(480, 'portrait'), 640);
  assert.equal(mapHeight(700, 'square'), 640);
  assert.equal(mapHeight(1000, 'wide'), 563);
  assert.equal(mapHeight(854, 'auto'), 640); // 640.5 - the first width where 0.1.1 would have gone over
  assert.equal(mapHeight(1200, 'auto'), 640);
  for (const format of FORMATS) for (const w of [600, 900, 2000, 5000]) assert.ok(mapHeight(w, format) <= MAX_HEIGHT, `${format} @ ${w}`);
});

test('a width that is not a number does not break the map', () => {
  for (const w of [undefined, null, NaN, 'x', -10]) {
    const h = mapHeight(w, 'landscape');
    assert.ok(Number.isInteger(h) && h >= MIN_HEIGHT && h <= MAX_HEIGHT, String(w));
  }
});

test('the widget page loads format.js and takes both the stage and the /radar query height from it', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'widgets', 'radar', 'public', 'index.html'), 'utf8');
  assert.match(page, /<script src="format\.js"><\/script>/);
  // The stage the page draws and the stage the app pre-loads the newest frame for must be the same size.
  assert.ok((page.match(/MV_RADAR_FORMAT\.mapHeight\(/g) || []).length >= 2, 'mapHeight() for render() and for the /radar query');
  assert.doesNotMatch(page, /\*\s*0\.75/, 'no second copy of the automatic rule');
  // The empty-state box keeps its fixed height.
  assert.match(page, /map\.style\.height = '120px'/);
});

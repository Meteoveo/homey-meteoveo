'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// Athom certification (ADR-0829, amendment 2026-10-26): the full Web API
// permission is only for apps whose core function needs it.
test('the app does not ask for full access to Homey', () => {
  for (const file of ['app.json', '.homeycompose/app.json']) {
    assert.equal((JSON.parse(read(file)).permissions || []).includes('homey:manager:api'), false, file);
  }
  assert.equal('homey-api' in (JSON.parse(read('package.json')).dependencies || {}), false);
});

// App Store guideline 1.3: one or two plain-text paragraphs, no URLs; the
// reviewer also asked what MeteoVeo Plus is, what it costs and where to get it.
test('the readme is short, plain text and explains MeteoVeo Plus', () => {
  const prices = { 'README.txt': ['€1.99', '€14.99'], 'README.es.txt': ['1,99 €', '14,99 €'] };
  for (const [file, [month, year]] of Object.entries(prices)) {
    const text = read(file).trim();
    const paragraphs = text.split(/\n\s*\n/);
    assert.ok(paragraphs.length <= 2, `${file}: ${paragraphs.length} paragraphs`);
    assert.doesNotMatch(text, /https?:|www\./, file);
    assert.doesNotMatch(text, /^\s*[-*#]/m, file);
    assert.match(text, /MeteoVeo Plus/, file);
    assert.ok(text.includes(month) && text.includes(year), `${file}: price`);
    assert.match(text, /Android/, file);
    assert.match(text, /iPhone/, file);
  }
});

// The radar widget's map format (ADR-0829, amendment 2026-12-01): a fixed list,
// the same one widgets/radar/public/format.js knows, automatic by default.
test('the radar widget has a map format setting, the same list as format.js', () => {
  const { FORMATS } = require('../widgets/radar/public/format');
  const compose = JSON.parse(read('widgets/radar/widget.compose.json'));
  const ids = compose.settings.map((s) => s.id);
  assert.deepEqual(ids, ['device', 'zoom', 'format', 'language']);
  const format = compose.settings.find((s) => s.id === 'format');
  assert.equal(format.type, 'dropdown');
  assert.equal(format.value, 'auto');
  assert.deepEqual(format.values.map((v) => v.id), FORMATS);
  assert.deepEqual(format.title, { en: 'Map format', es: 'Formato del mapa' });
  assert.deepEqual(format.hint, {
    en: 'The shape of the map. Automatic is square in narrow columns and 4:3 in wide ones.',
    es: 'La forma del mapa. Automático es cuadrado en columnas estrechas y 4:3 en las anchas.',
  });
  assert.deepEqual(Object.fromEntries(format.values.map((v) => [v.id, v.title])), {
    auto: { en: 'Automatic', es: 'Automático' },
    square: { en: 'Square (1:1)', es: 'Cuadrado (1:1)' },
    landscape: { en: 'Landscape (4:3)', es: 'Apaisado (4:3)' },
    wide: { en: 'Wide (16:9)', es: 'Panorámico (16:9)' },
    portrait: { en: 'Portrait (3:4)', es: 'Vertical (3:4)' },
  });
});

test('every radar widget setting has an English and a Spanish title, hint and value names', () => {
  const compose = JSON.parse(read('widgets/radar/widget.compose.json'));
  const both = (obj, where) => { for (const lang of ['en', 'es']) assert.ok(obj && String(obj[lang] || '').trim(), `${where}.${lang}`); };
  for (const s of compose.settings) {
    both(s.title, `${s.id}.title`);
    both(s.hint, `${s.id}.hint`);
    for (const v of s.values || []) both(v.title, `${s.id}.${v.id}`);
  }
});

test('the generated app.json carries the radar widget settings as composed', () => {
  const compose = JSON.parse(read('widgets/radar/widget.compose.json'));
  assert.deepEqual(JSON.parse(read('app.json')).widgets.radar.settings, compose.settings);
});

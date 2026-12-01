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

// The "Send … to MeteoVeo" cards and their runners (lib/reports.js) are one
// list: a card without a runner fails silently in the user's Flow, a runner
// without a card crashes the app at start.
const flowActions = () => JSON.parse(read('drivers/meteoveo/driver.flow.compose.json')).actions;

test('every report card has a runner and every runner a card, for a known measurement and unit', () => {
  const { REPORTS } = require('../lib/reports');
  const { MEASUREMENTS } = require('../lib/wu');
  const cards = flowActions().map((a) => a.id).filter((id) => id.startsWith('report_'));
  assert.deepEqual([...cards].sort(), Object.keys(REPORTS).sort());
  for (const [cardId, [measurement, unit]] of Object.entries(REPORTS)) {
    const m = MEASUREMENTS.find((x) => x.key === measurement);
    assert.ok(m, `${cardId}: ${measurement} is not in MEASUREMENTS`);
    assert.ok(unit in m.converters, `${cardId}: no converter for ${unit}`);
  }
});

// ADR-0829, amendment 2026-12-01 (2): the pressure type is a second Flow card.
test('the existing pressure card keeps its id and argument; only its wording changes', () => {
  const { REPORTS } = require('../lib/reports');
  const card = flowActions().find((a) => a.id === 'report_pressure');
  assert.ok(card, 'report_pressure');
  assert.deepEqual(card.args.map((a) => a.name), ['value']);
  assert.deepEqual(REPORTS.report_pressure, ['pressure', 'hPa']);
  assert.deepEqual(card.title, { en: 'Send absolute pressure to MeteoVeo', es: 'Enviar presión absoluta a MeteoVeo' });
  assert.deepEqual(card.titleFormatted, {
    en: 'Send absolute pressure [[value]] hPa to MeteoVeo',
    es: 'Enviar presión absoluta [[value]] hPa a MeteoVeo',
  });
  assert.deepEqual(card.hint, {
    en: "The pressure as the sensor measures it at your station's height (absolute or station pressure). If your station only gives sea-level pressure, use the other card. Not sure which one you have? Absolute pressure drops about 12 hPa for every 100 m of altitude; sea-level pressure always stays around 1013 hPa.",
    es: 'La presión tal como la mide el sensor a la altura de tu estación (presión absoluta o de estación). Si tu estación solo da la presión a nivel del mar, usa la otra tarjeta. ¿No sabes cuál tienes? La presión absoluta baja unos 12 hPa por cada 100 m de altitud; la del nivel del mar ronda siempre los 1013 hPa.',
  });
});

test('the sea-level pressure card follows the absolute one and sends baromin', () => {
  const { REPORTS } = require('../lib/reports');
  const { MEASUREMENTS } = require('../lib/wu');
  const actions = flowActions();
  const at = actions.findIndex((a) => a.id === 'report_pressure');
  const card = actions[at + 1];
  assert.equal(card && card.id, 'report_pressure_sea_level');
  assert.deepEqual(REPORTS.report_pressure_sea_level, ['pressure_sea_level', 'hPa']);
  assert.equal(MEASUREMENTS.find((m) => m.key === 'pressure_sea_level').field, 'baromin');
  assert.deepEqual(card.title, { en: 'Send sea-level pressure to MeteoVeo', es: 'Enviar presión a nivel del mar a MeteoVeo' });
  assert.deepEqual(card.titleFormatted, {
    en: 'Send sea-level pressure [[value]] hPa to MeteoVeo',
    es: 'Enviar presión a nivel del mar [[value]] hPa a MeteoVeo',
  });
  assert.deepEqual(card.hint, {
    en: 'The pressure already reduced to sea level (relative pressure), the one weather apps and many stations show. Use only one of the two pressure cards.',
    es: 'La presión ya corregida al nivel del mar (presión relativa), la que muestran las apps del tiempo y muchas estaciones. Usa solo una de las dos tarjetas de presión.',
  });
  assert.equal(card.args.length, 1);
  const [value] = card.args;
  assert.equal(value.name, 'value');
  assert.equal(value.type, 'number');
  assert.equal(value.min, 850);
  assert.equal(value.max, 1100);
  assert.equal(value.step, 0.1);
  assert.deepEqual(value.title, { en: 'Value', es: 'Valor' });
});

test('every report card has an English and a Spanish title, formatted title and hint', () => {
  for (const card of flowActions().filter((a) => a.id.startsWith('report_'))) {
    for (const field of ['title', 'titleFormatted', 'hint']) {
      for (const lang of ['en', 'es']) assert.ok(String((card[field] || {})[lang] || '').trim(), `${card.id}.${field}.${lang}`);
    }
  }
});

test('the generated app.json carries the two pressure cards as composed', () => {
  const ids = JSON.parse(read('app.json')).flow.actions.map((a) => a.id);
  const at = ids.indexOf('report_pressure');
  assert.ok(at >= 0);
  assert.equal(ids[at + 1], 'report_pressure_sea_level');
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { buildWuParams, freshReadings, recordReading } = require('../lib/wu');

test('every conversion has a reference point (same factors as ha-meteoveo)', () => {
  const params = buildWuParams({
    temperature: { value: 20, unit: '°C' },
    humidity: { value: 55, unit: '%' },
    pressure: { value: 1013.25, unit: 'hPa' },
    wind_speed: { value: 36, unit: 'km/h' },
    wind_gust: { value: 10, unit: 'm/s' },
    wind_direction: { value: 270, unit: '°' },
    daily_rain: { value: 25.4, unit: 'mm' },
    solar_radiation: { value: 800, unit: 'W/m²' },
  });
  assert.deepEqual(params, {
    tempf: 68,
    humidity: 55,
    absbaromin: 29.9213,
    windspeedmph: 22.37,
    windgustmph: 22.37,
    winddir: 270,
    dailyrainin: 1,
    solarradiation: 800,
  });
});

test('Homey default units: mbar is hPa, km/h for wind', () => {
  const params = buildWuParams({
    pressure: { value: 1000, unit: 'mbar' },
    wind_speed: { value: 10, unit: 'km/h' },
  });
  assert.equal(params.absbaromin, 29.53);
  assert.equal(params.windspeedmph, 6.21);
});

test('an unknown unit, a non-number or an out-of-range value is skipped, never guessed', () => {
  const params = buildWuParams({
    temperature: { value: 20, unit: 'K' },
    humidity: { value: 140, unit: '%' },
    wind_direction: { value: 'unknown', unit: '°' },
    wind_speed: { value: NaN, unit: 'km/h' },
    wind_gust: { value: null, unit: 'km/h' },
    pressure: { value: true, unit: 'hPa' },
  });
  assert.deepEqual(params, {});
});

test('zero is a valid reading', () => {
  assert.deepEqual(buildWuParams({ daily_rain: { value: 0, unit: 'mm' } }), { dailyrainin: 0 });
});

test('only fresh readings are uploaded', () => {
  const now = Date.parse('2026-10-23T12:00:00Z');
  const readings = {
    temperature: { value: 20, unit: '°C', at: now - 5 * 60_000 },
    humidity: { value: 50, unit: '%', at: now - 16 * 60_000 },
  };
  assert.deepEqual(Object.keys(freshReadings(readings, now, 15 * 60_000)), ['temperature']);
});

// ADR-0829, amendment 2026-12-01 (2): a second pressure card for stations that
// only give the sea-level value. It travels in baromin, which the server
// reads as sea level and raises to the station height itself.
test('sea-level pressure travels in baromin, with the same factor as the absolute one', () => {
  assert.deepEqual(buildWuParams({ pressure_sea_level: { value: 1013.25, unit: 'hPa' } }), { baromin: 29.9213 });
  assert.deepEqual(buildWuParams({ pressure_sea_level: { value: 1000, unit: 'mbar' } }), { baromin: 29.53 });
  assert.deepEqual(buildWuParams({ pressure_sea_level: { value: 29.92, unit: 'inHg' } }), { baromin: 29.92 });
});

test('one pressure slot: recording one kind of pressure removes the other, in both directions', () => {
  const absolute = { value: 990, unit: 'hPa', at: 1 };
  const seaLevel = { value: 1013, unit: 'hPa', at: 2 };

  const a = recordReading({ temperature: { value: 20, unit: '°C', at: 0 } }, 'pressure', absolute);
  assert.deepEqual(a, { temperature: { value: 20, unit: '°C', at: 0 }, pressure: absolute });

  const b = recordReading(a, 'pressure_sea_level', seaLevel);
  assert.deepEqual(Object.keys(b).sort(), ['pressure_sea_level', 'temperature']);
  assert.deepEqual(buildWuParams(b), { tempf: 68, baromin: 29.9139 });

  const c = recordReading(b, 'pressure', absolute);
  assert.deepEqual(Object.keys(c).sort(), ['pressure', 'temperature']);
  assert.deepEqual(buildWuParams(c), { tempf: 68, absbaromin: 29.2347 });
});

test('recordReading leaves the readings it was given untouched and keeps unrelated ones', () => {
  const before = { pressure: { value: 990, unit: 'hPa', at: 1 }, humidity: { value: 50, unit: '%', at: 1 } };
  const snapshot = JSON.parse(JSON.stringify(before));
  const after = recordReading(before, 'pressure_sea_level', { value: 1013, unit: 'hPa', at: 2 });
  assert.deepEqual(before, snapshot);
  assert.deepEqual(after.humidity, before.humidity);
  const wind = recordReading(after, 'wind_speed', { value: 10, unit: 'km/h', at: 3 });
  assert.ok('pressure_sea_level' in wind, 'a non-pressure reading does not touch the pressure slot');
});

test('safety net: if both pressures are present anyway, only the newer one is uploaded', () => {
  const both = (absoluteAt, seaLevelAt) => buildWuParams({
    pressure: { value: 990, unit: 'hPa', at: absoluteAt },
    pressure_sea_level: { value: 1013.25, unit: 'hPa', at: seaLevelAt },
  });
  assert.deepEqual(both(1, 2), { baromin: 29.9213 });
  assert.deepEqual(both(2, 1), { absbaromin: 29.2347 });
  // A tie (or no timestamps) keeps the absolute one - the server would prefer it too.
  assert.deepEqual(both(5, 5), { absbaromin: 29.2347 });
  assert.deepEqual(buildWuParams({
    pressure: { value: 990, unit: 'hPa' },
    pressure_sea_level: { value: 1013.25, unit: 'hPa' },
  }), { absbaromin: 29.2347 });
});

test('the safety net picks by time before validity: a newer unusable reading does not revive an older one', () => {
  assert.deepEqual(buildWuParams({
    pressure: { value: 990, unit: 'hPa', at: 1 },
    pressure_sea_level: { value: 1013, unit: 'K', at: 2 },
  }), {});
});

'use strict';

/**
 * The "Send … to MeteoVeo" Flow cards: card id -> [measurement key in
 * lib/wu.js, the unit the card's number is in]. app.js registers one runner
 * per entry; test/manifest.test.js checks this list against the cards.
 */
const REPORTS = Object.freeze({
  report_temperature: ['temperature', '°C'],
  report_humidity: ['humidity', '%'],
  report_pressure: ['pressure', 'hPa'],
  report_pressure_sea_level: ['pressure_sea_level', 'hPa'],
  report_wind_speed: ['wind_speed', 'km/h'],
  report_wind_gust: ['wind_gust', 'km/h'],
  report_wind_direction: ['wind_direction', '°'],
  report_daily_rain: ['daily_rain', 'mm'],
  report_solar_radiation: ['solar_radiation', 'W/m²'],
});

module.exports = { REPORTS };

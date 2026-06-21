import type { ScoreInfo, WeatherInfo, WeatherSnapshot } from '../types/fishing';

// ── Single source of truth for fishing scoring + condition labels, shared by the
// guide (selected day) and the lake modal (3-day) so they never disagree.
//
// Additive score (0–100): base + per-factor point deltas — transparent and
// hand-checkable. Calibrated so a genuinely good calm day lands in "კარგი" (~70s)
// and "იდეალური" (≥80) is reserved for when most factors line up near-perfectly —
// otherwise every calm day saturates at 100. Pressure is mean-sea-level (hPa); wind
// is km/h. Wind / storm limiters cap the ceiling on deal-breaker conditions.
const BASE = 42;

// Absolute pressure — closer to 1013 hPa is better.
function pressurePoints(hpa: number): number {
  const delta = Math.abs(hpa - 1013);
  if (delta <= 4) return 13;
  if (delta <= 9) return 8;
  if (delta <= 15) return 3;
  if (delta <= 22) return -5;
  if (delta <= 30) return -13;
  return -22;
}

// Pressure change vs the previous day (hPa). A gentle drop before a front fires up
// feeding; a sharp rise (strong post-front high) shuts it down.
function pressureTrendPoints(deltaHpa: number): number {
  if (deltaHpa >= -5 && deltaHpa <= -1) return 8; // gentle fall — best
  if (deltaHpa > -1 && deltaHpa <= 1) return 3; // stable
  if (deltaHpa >= -8 && deltaHpa < -5) return 4; // stronger fall
  if (deltaHpa > 1 && deltaHpa <= 4) return -2; // gentle rise
  if (deltaHpa < -8) return -7; // sharp fall (storm front)
  if (deltaHpa > 4 && deltaHpa <= 8) return -9; // moderate rise
  return -15; // sharp rise (strong high)
}

// Wind (km/h). A light breeze (~6–12) is the sweet spot; strong wind is bad.
function windPoints(kmh: number): number {
  if (kmh <= 6) return 7;
  if (kmh <= 12) return 11;
  if (kmh <= 18) return 3;
  if (kmh <= 25) return -8;
  if (kmh <= 32) return -17;
  return -26;
}

function weatherPoints(code: number): number {
  if (code >= 1 && code <= 3) return 11; // partly cloudy — best
  if (code === 0) return 5; // clear
  if (code >= 45 && code <= 48) return 0; // fog
  if (code >= 51 && code <= 57) return 5; // drizzle — light rain is fine
  if (code >= 61 && code <= 63) return -8; // rain
  if (code >= 65 && code <= 67) return -14; // heavy / freezing rain
  if (code >= 80 && code <= 82) return -12; // rain showers
  if (code >= 71 && code <= 77) return -18; // snow
  if (code >= 85 && code <= 86) return -20; // snow showers
  if (code >= 95) return -26; // thunderstorm
  return 0;
}

function temperaturePoints(avgC: number): number {
  if (avgC >= 16 && avgC <= 22) return 9; // ideal
  if (avgC >= 13 && avgC <= 25) return 4;
  if (avgC >= 9 && avgC <= 27) return -1;
  if (avgC >= 5 && avgC <= 30) return -7;
  return -14; // very cold or very hot
}

// Solunar: new (0) and full (4) moons peak; quarters (2, 6) are weakest.
function moonPoints(phaseIndex: number): number {
  const i = ((phaseIndex % 8) + 8) % 8;
  if (i === 0 || i === 4) return 4;
  if (i === 2 || i === 6) return -3;
  return 0;
}

export function calculateFishingScore(weather: WeatherSnapshot): number {
  const avgTemp = (weather.maxTemp + weather.minTemp) / 2;
  let total =
    BASE +
    pressurePoints(weather.pressure) +
    pressureTrendPoints(weather.pressureTrend) +
    windPoints(weather.windSpeed) +
    weatherPoints(weather.weatherCode) +
    temperaturePoints(avgTemp) +
    moonPoints(weather.moonPhaseIndex);

  // Limiters — deal-breakers cap the ceiling no matter how good the rest is.
  // (wind in km/h: 30 ≈ 8.3 m/s, 20 ≈ 5.6 m/s)
  if (weather.windSpeed > 30) total = Math.min(total, 48); // strong wind → ≤ "სუსტი"
  else if (weather.windSpeed > 20) total = Math.min(total, 62); // fresh breeze → ≤ "საშუალო"
  if (weather.weatherCode >= 95) total = Math.min(total, 30); // thunderstorm
  else if (weather.weatherCode >= 71 && weather.weatherCode <= 86) {
    total = Math.min(total, 42); // snow
  }

  return Math.max(0, Math.min(100, Math.round(total)));
}

// Time of day matters a lot hour-to-hour: dawn and dusk are prime feeding windows,
// midday is moderate, the dead of night is poor.
function timeOfDayPoints(hour24: number): number {
  if ((hour24 >= 5 && hour24 <= 8) || (hour24 >= 18 && hour24 <= 21)) return 16; // dawn / dusk
  if (hour24 >= 9 && hour24 <= 17) return 4; // daytime
  if (hour24 >= 22 || hour24 <= 3) return -10; // deep night
  return -2; // pre-dawn / late edges
}

// Precipitation probability (%). A little is fine; a downpour shuts feeding down.
function precipPoints(prob: number): number {
  if (prob <= 20) return 4;
  if (prob <= 50) return 1;
  if (prob <= 75) return -6;
  return -12;
}

export interface HourlyActivityInput {
  hour: string; // "14:00"
  temp: number; // °C
  windSpeed: number; // km/h
  pressure: number; // hPa
  precipProb: number; // %
}

// Fish-activity score (0–100) for a single hour, reusing the same per-factor
// scale as the daily score so the numbers feel consistent.
export function calculateHourlyFishActivity(hour: HourlyActivityInput): number {
  const hour24 = Number(hour.hour.slice(0, 2));
  const total =
    BASE +
    pressurePoints(hour.pressure) +
    windPoints(hour.windSpeed) +
    temperaturePoints(hour.temp) +
    timeOfDayPoints(Number.isFinite(hour24) ? hour24 : 12) +
    precipPoints(hour.precipProb);

  return Math.max(0, Math.min(100, Math.round(total)));
}

export function getScoreInfo(score: number): ScoreInfo {
  if (score >= 80) {
    return { label: 'იდეალური', emoji: '🎣', desc: 'სრულყოფილი პირობები', color: '#10b981' };
  }
  if (score >= 65) {
    return { label: 'კარგი', emoji: '👍', desc: 'ხელსაყრელი პირობები', color: '#22c55e' };
  }
  if (score >= 50) {
    return { label: 'საშუალო', emoji: '🤔', desc: 'გასაბედი ამინდია', color: '#f59e0b' };
  }
  if (score >= 35) {
    return { label: 'სუსტი', emoji: '⚠️', desc: 'არახელსაყრელი', color: '#f97316' };
  }
  return { label: 'ცუდი', emoji: '🌧️', desc: 'ცუდი პირობები', color: '#ef4444' };
}

export function getWeatherInfo(code: number): WeatherInfo {
  if (code === 0) return { emoji: '☀️', label: 'მზიანი' };
  if (code === 1) return { emoji: '🌤️', label: 'ძირითადად მზიანი' };
  if (code === 2) return { emoji: '⛅', label: 'ნაწილობრივ მოღრუბლული' };
  if (code === 3) return { emoji: '☁️', label: 'მოღრუბლული' };
  if (code === 45 || code === 48) return { emoji: '🌫️', label: 'ნისლი' };
  if (code === 51 || code === 53) return { emoji: '🌦️', label: 'წვიმიანი (სუსტი)' };
  if (code === 55) return { emoji: '🌧️', label: 'წვიმიანი' };
  if (code === 61 || code === 63) return { emoji: '🌧️', label: 'წვიმა' };
  if (code === 65) return { emoji: '🌧️', label: 'ძლიერი წვიმა' };
  if (code === 71 || code === 73) return { emoji: '❄️', label: 'თოვლი' };
  if (code === 75) return { emoji: '❄️', label: 'ძლიერი თოვლი' };
  if (code === 77) return { emoji: '🌨️', label: 'სეტყვა' };
  if (code === 80 || code === 81) return { emoji: '🌦️', label: 'ხანმოკლე წვიმა' };
  if (code === 82) return { emoji: '⛈️', label: 'ძლიერი ხანმოკლე წვიმა' };
  if (code === 85 || code === 86) return { emoji: '🌨️', label: 'თოვლის მონაკვეთები' };
  if (code === 95) return { emoji: '⛈️', label: 'ჭექა-ქუხილი' };
  if (code === 96 || code === 99) return { emoji: '⛈️', label: 'ჭექა-ქუხილი სეტყვით' };
  return { emoji: '🌡️', label: 'უცნობი' };
}

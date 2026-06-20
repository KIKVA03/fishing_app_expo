import type { DayForecast, HourForecast, MoonInfo, WeatherSnapshot } from '../types/fishing';
import { calculateFishingScore, getScoreInfo, getWeatherInfo } from './fishingScore';

// Pressure comes from Open-Meteo in hPa, but Georgians read it in mmHg
// (millimetres of mercury; normal ≈ 760). Convert only for display — the
// fishing score still works in hPa internally.
export const PRESSURE_UNIT_KA = 'მმ ვწყ.';

export function hpaToMmHg(hpa: number): number {
  return Math.round(hpa * 0.750062);
}

export const GEORGIAN_MONTHS = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

const GEORGIAN_MONTHS_SHORT = [
  'იან',
  'თებ',
  'მარ',
  'აპრ',
  'მაი',
  'ივნ',
  'ივლ',
  'აგვ',
  'სექ',
  'ოქტ',
  'ნოე',
  'დეკ',
];

const GEORGIAN_WEEKDAYS = [
  'კვირა',
  'ორშაბათი',
  'სამშაბათი',
  'ოთხშაბათი',
  'ხუთშაბათი',
  'პარასკევი',
  'შაბათი',
];

const COMPASS_DIRECTIONS = [
  'ჩრდ.',
  'ჩრდ-აღმ.',
  'აღმ.',
  'სამხ-აღმ.',
  'სამხ.',
  'სამხ-დას.',
  'დას.',
  'ჩრდ-დას.',
];

export function windDegreesToCompass(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_DIRECTIONS[Math.round(normalized / 45) % 8];
}

const SYNODIC_MONTH_DAYS = 29.53058867;
// Reference new moon: 2000-01-06 18:14 UTC.
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

const MOON_PHASES: MoonInfo[] = [
  { emoji: '🌑', name: 'მთვარის ამოსვლა' },
  { emoji: '🌒', name: 'მომატება' },
  { emoji: '🌓', name: 'მომატება' },
  { emoji: '🌔', name: 'მომატება' },
  { emoji: '🌕', name: 'სავსე მთვარე' },
  { emoji: '🌖', name: 'კლება' },
  { emoji: '🌗', name: 'კლება' },
  { emoji: '🌘', name: 'კლება' },
];

export function getMoonPhase(date: Date): MoonInfo & { phaseIndex: number } {
  const daysSinceNewMoon = (date.getTime() - KNOWN_NEW_MOON_MS) / 86400000;
  const age =
    ((daysSinceNewMoon % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const phaseIndex = Math.round(age / (SYNODIC_MONTH_DAYS / 8)) % 8;
  return { ...MOON_PHASES[phaseIndex], phaseIndex };
}

interface OpenMeteoResponse {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    wind_speed_10m_max: number[];
    wind_direction_10m_dominant: number[];
    pressure_msl_mean: number[];
  };
}

// Uses the same FAI scoring and msl-pressure source as the guide, so a lake's day
// here matches what the guide shows for that same day. past_days=1 supplies the
// previous day for the pressure trend: index 0 is yesterday, 1..3 are forecast days.
export async function getThreeDayForecast(
  latitude: number,
  longitude: number
): Promise<DayForecast[]> {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_direction_10m_dominant,pressure_msl_mean' +
    '&past_days=1&forecast_days=3&timezone=auto';

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('ამინდის სერვისი დროებით მიუწვდომელია');
  }
  const data = (await response.json()) as OpenMeteoResponse;
  const daily = data.daily;
  if (!daily) {
    throw new Error('ამინდის მონაცემები ვერ მოიძებნა');
  }

  const forecasts: DayForecast[] = [];
  for (let i = 1; i < daily.time.length; i += 1) {
    const [year, month, day] = daily.time[i].split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const moon = getMoonPhase(date);
    const snapshot: WeatherSnapshot = {
      maxTemp: Math.round(daily.temperature_2m_max[i]),
      minTemp: Math.round(daily.temperature_2m_min[i]),
      pressure: Math.round(daily.pressure_msl_mean[i]),
      windSpeed: Math.round(daily.wind_speed_10m_max[i]),
      weatherCode: daily.weather_code[i],
      pressureTrend: Math.round(
        daily.pressure_msl_mean[i] - daily.pressure_msl_mean[i - 1]
      ),
      moonPhaseIndex: moon.phaseIndex,
      moonEmoji: moon.emoji,
    };
    const score = calculateFishingScore(snapshot);
    const info = getScoreInfo(score);
    forecasts.push({
      dateISO: daily.time[i],
      dateShort: `${day} ${GEORGIAN_MONTHS_SHORT[month - 1]}`,
      dateFull: `${GEORGIAN_WEEKDAYS[date.getDay()]}, ${day} ${GEORGIAN_MONTHS[month - 1]}`,
      maxTemp: snapshot.maxTemp,
      minTemp: snapshot.minTemp,
      pressure: snapshot.pressure,
      windSpeed: snapshot.windSpeed,
      windCompass: windDegreesToCompass(daily.wind_direction_10m_dominant[i]),
      weather: getWeatherInfo(daily.weather_code[i]),
      moon: { emoji: moon.emoji, name: moon.name },
      fishingScore: { score, label: info.label, emoji: info.emoji, color: info.color },
    });
  }
  return forecasts;
}

interface HourlyMeteoResponse {
  hourly?: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    wind_speed_10m: number[];
    pressure_msl: number[];
    precipitation_probability: (number | null)[];
  };
}

// Hour-by-hour weather for a single lake on a single day (for the detail modal).
export async function getHourlyForecast(
  latitude: number,
  longitude: number,
  dateISO: string
): Promise<HourForecast[]> {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}` +
    '&hourly=temperature_2m,weather_code,wind_speed_10m,pressure_msl,precipitation_probability' +
    `&start_date=${dateISO}&end_date=${dateISO}&timezone=auto`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('ამინდის სერვისი დროებით მიუწვდომელია');
  }
  const data = (await response.json()) as HourlyMeteoResponse;
  const hourly = data.hourly;
  if (!hourly) {
    throw new Error('ამინდის მონაცემები ვერ მოიძებნა');
  }
  return hourly.time.map((iso, i) => ({
    hour: iso.slice(11, 16),
    temp: Math.round(hourly.temperature_2m[i]),
    weather: getWeatherInfo(hourly.weather_code[i]),
    windSpeed: Math.round(hourly.wind_speed_10m[i]),
    pressure: Math.round(hourly.pressure_msl[i]),
    precipProb: Math.round(hourly.precipitation_probability[i] ?? 0),
  }));
}

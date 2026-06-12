import { haversineDistanceKm, type GeoPoint } from '../hooks/useGeofencing';
import type {
  Lake,
  RecommendationItem,
  ScoreInfo,
  WeatherInfo,
  WeatherSnapshot,
} from '../types/fishing';
import { GEORGIAN_MONTHS } from './weather';

export const DEFAULT_LOCATION: GeoPoint = { latitude: 41.7151, longitude: 44.8271 }; // თბილისი
export const LOCATION_TIMEOUT_MS = 6000;
// Open-Meteo's free forecast endpoint serves today through today+15 (16-day window).
export const FORECAST_MAX_DAYS = 15;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return Math.round(
    haversineDistanceKm(
      { latitude: lat1, longitude: lon1 },
      { latitude: lat2, longitude: lon2 }
    )
  );
}

// ── Score (0–100), base 55. Pressure is mean-sea-level (hPa, ideal ≈ 1013) —
// surface pressure would punish high-altitude lakes permanently.
export function calculateFishingScore(weather: WeatherSnapshot): number {
  let score = 55;

  const pressureDelta = Math.abs(weather.pressure - 1013);
  if (pressureDelta <= 3) score += 30;
  else if (pressureDelta <= 8) score += 20;
  else if (pressureDelta <= 15) score += 10;
  else if (pressureDelta <= 25) score += 0;
  else score -= 20;

  const wind = weather.windSpeed;
  if (wind <= 5) score += 15;
  else if (wind <= 10) score += 20;
  else if (wind <= 20) score += 10;
  else if (wind <= 30) score -= 5;
  else score -= 20;

  score += weatherCodeDelta(weather.weatherCode);

  const avgTemp = (weather.maxTemp + weather.minTemp) / 2;
  if (avgTemp >= 15 && avgTemp <= 22) score += 10;
  else if (avgTemp >= 10 && avgTemp <= 28) score += 5;
  else if (avgTemp >= 5 && avgTemp <= 9) score += 0;
  else if (avgTemp >= 0 && avgTemp <= 4) score -= 5;
  else score -= 10;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function weatherCodeDelta(code: number): number {
  if (code === 0) return 10;
  if (code >= 1 && code <= 3) return 20;
  if (code >= 4 && code <= 48) return 5;
  if (code >= 51 && code <= 55) return 10;
  if (code >= 61 && code <= 67) return -5;
  if (code >= 71 && code <= 82) return -10;
  if (code >= 83 && code <= 86) return -15;
  if (code >= 95) return -20;
  return 0;
}

export function getScoreInfo(score: number): ScoreInfo {
  if (score >= 80) {
    return { label: 'იდეალური! 🎣', desc: 'სრულყოფილი პირობები', color: '#10b981' };
  }
  if (score >= 65) {
    return { label: 'კარგი 👍', desc: 'ხელსაყრელი პირობები', color: '#22c55e' };
  }
  if (score >= 50) {
    return { label: 'საშუალო 🤔', desc: 'გასაბედი ამინდია', color: '#f59e0b' };
  }
  if (score >= 35) {
    return { label: 'სუსტი ⚠️', desc: 'არახელსაყრელი', color: '#f97316' };
  }
  return { label: 'ცუდი 🌧️', desc: 'ცუდი პირობები', color: '#ef4444' };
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

// ── Dates (local time, not UTC — toISOString would shift the date before 4am in Georgia)
function toLocalISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isoToDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function dateToISO(date: Date): string {
  return toLocalISO(date);
}

export function todayISO(): string {
  return toLocalISO(new Date());
}

export function maxForecastISO(): string {
  const date = new Date();
  date.setDate(date.getDate() + FORECAST_MAX_DAYS);
  return toLocalISO(date);
}

const GEORGIAN_WEEKDAYS = [
  'კვირა',
  'ორშაბათი',
  'სამშაბათი',
  'ოთხშაბათი',
  'ხუთშაბათი',
  'პარასკევი',
  'შაბათი',
];

export function formatGuideDate(iso: string): string {
  const [, month, day] = iso.split('-').map(Number);
  return `${day} ${GEORGIAN_MONTHS[month - 1]}`;
}

// Long label for the calendar trigger, e.g. "ხუთშაბათი, 12 ივნისი" (or "დღეს, 12 ივნისი").
export function formatGuideDateLong(iso: string): string {
  const date = isoToDate(iso);
  const dayMonth = `${date.getDate()} ${GEORGIAN_MONTHS[date.getMonth()]}`;
  if (iso === todayISO()) return `დღეს, ${dayMonth}`;
  return `${GEORGIAN_WEEKDAYS[date.getDay()]}, ${dayMonth}`;
}

// ── Nearest city (offline lookup — no geocoder dependency)
interface GeorgianCity {
  name: string;
  latitude: number;
  longitude: number;
}

const GEORGIAN_CITIES: GeorgianCity[] = [
  { name: 'თბილისი', latitude: 41.7151, longitude: 44.8271 },
  { name: 'ქუთაისი', latitude: 42.2679, longitude: 42.6946 },
  { name: 'ბათუმი', latitude: 41.6168, longitude: 41.6367 },
  { name: 'რუსთავი', latitude: 41.5495, longitude: 45.0367 },
  { name: 'გორი', latitude: 41.9842, longitude: 44.1158 },
  { name: 'ზუგდიდი', latitude: 42.5088, longitude: 41.8709 },
  { name: 'ფოთი', latitude: 42.1462, longitude: 41.6716 },
  { name: 'თელავი', latitude: 41.9198, longitude: 45.4731 },
  { name: 'ახალციხე', latitude: 41.6394, longitude: 42.9826 },
  { name: 'ახალქალაქი', latitude: 41.4047, longitude: 43.4862 },
  { name: 'ამბროლაური', latitude: 42.5193, longitude: 43.1497 },
  { name: 'მცხეთა', latitude: 41.8412, longitude: 44.7209 },
  { name: 'დუშეთი', latitude: 42.0856, longitude: 44.6963 },
  { name: 'ოზურგეთი', latitude: 41.9244, longitude: 41.9911 },
];

export function nearestCity(point: GeoPoint): { name: string; distanceKm: number } {
  let best = GEORGIAN_CITIES[0];
  let bestDistance = haversineDistanceKm(point, best);
  for (const city of GEORGIAN_CITIES.slice(1)) {
    const distance = haversineDistanceKm(point, city);
    if (distance < bestDistance) {
      best = city;
      bestDistance = distance;
    }
  }
  return { name: best.name, distanceKm: Math.round(bestDistance) };
}

// ── Weather fetch (single lake, single day)
interface GuideMeteoResponse {
  daily?: {
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    pressure_msl_mean?: (number | null)[];
    wind_speed_10m_max?: (number | null)[];
    weather_code?: (number | null)[];
  };
}

export async function fetchLakeDayWeather(
  lake: Lake,
  dateISO: string,
  signal?: AbortSignal
): Promise<WeatherSnapshot | null> {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lake.coordinates.latitude}&longitude=${lake.coordinates.longitude}` +
    '&daily=temperature_2m_max,temperature_2m_min,pressure_msl_mean,wind_speed_10m_max,weather_code' +
    `&start_date=${dateISO}&end_date=${dateISO}&timezone=auto`;

  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const data = (await response.json()) as GuideMeteoResponse;
  const daily = data.daily;
  const maxTemp = daily?.temperature_2m_max?.[0];
  const minTemp = daily?.temperature_2m_min?.[0];
  const pressure = daily?.pressure_msl_mean?.[0];
  const windSpeed = daily?.wind_speed_10m_max?.[0];
  const weatherCode = daily?.weather_code?.[0];
  if (
    typeof maxTemp !== 'number' ||
    typeof minTemp !== 'number' ||
    typeof pressure !== 'number' ||
    typeof windSpeed !== 'number' ||
    typeof weatherCode !== 'number'
  ) {
    return null;
  }
  return {
    maxTemp: Math.round(maxTemp),
    minTemp: Math.round(minTemp),
    pressure: Math.round(pressure),
    windSpeed: Math.round(windSpeed),
    weatherCode,
  };
}

// ── Build + rank recommendations: 40% weather quality, 60% proximity.
export async function buildRecommendations(
  lakes: Lake[],
  origin: GeoPoint,
  dateISO: string,
  signal?: AbortSignal
): Promise<{ items: RecommendationItem[]; analyzed: number }> {
  const results = await Promise.allSettled(
    lakes.map((lake) => fetchLakeDayWeather(lake, dateISO, signal))
  );
  if (signal?.aborted) {
    throw new Error('aborted');
  }

  const items: RecommendationItem[] = lakes.map((lake, index) => {
    const result = results[index];
    const weather = result.status === 'fulfilled' ? result.value : null;
    return {
      lake,
      weather,
      score: weather ? calculateFishingScore(weather) : -1,
      distanceKm: haversineKm(
        origin.latitude,
        origin.longitude,
        lake.coordinates.latitude,
        lake.coordinates.longitude
      ),
    };
  });

  const analyzed = items.filter((item) => item.weather !== null).length;
  if (analyzed === 0) {
    throw new Error('მონაცემები ვერ ჩაიტვირთა');
  }

  const maxDistance = Math.max(1, ...items.map((item) => item.distanceKm));
  const composite = (item: RecommendationItem): number =>
    (item.score / 100) * 0.4 + (1 - item.distanceKm / maxDistance) * 0.6;

  const scored = items
    .filter((item) => item.score >= 0)
    .sort((a, b) => composite(b) - composite(a));
  const failed = items
    .filter((item) => item.score < 0)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return { items: [...scored, ...failed], analyzed };
}

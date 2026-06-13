import { haversineDistanceKm, type GeoPoint } from '../hooks/useGeofencing';
import type { Lake, RecommendationItem, WeatherSnapshot } from '../types/fishing';
import { calculateFishingScore } from './fishingScore';
import { GEORGIAN_MONTHS, getMoonPhase } from './weather';

// Scoring + condition labels are shared with the lake modal via ./fishingScore.
export { getScoreInfo, getWeatherInfo } from './fishingScore';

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

// ── Weather fetch: previous day + selected day, so we can read the pressure trend.
interface GuideMeteoResponse {
  daily?: {
    time?: string[];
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
  const prevISO = dateToISO(new Date(isoToDate(dateISO).getTime() - 86400000));
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lake.coordinates.latitude}&longitude=${lake.coordinates.longitude}` +
    '&daily=temperature_2m_max,temperature_2m_min,pressure_msl_mean,wind_speed_10m_max,weather_code' +
    `&start_date=${prevISO}&end_date=${dateISO}&timezone=auto`;

  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const data = (await response.json()) as GuideMeteoResponse;
  const daily = data.daily;

  // Selected day is the last entry; the one before it is the previous day.
  const last = (daily?.time?.length ?? 0) - 1;
  if (last < 0) return null;
  const maxTemp = daily?.temperature_2m_max?.[last];
  const minTemp = daily?.temperature_2m_min?.[last];
  const pressure = daily?.pressure_msl_mean?.[last];
  const windSpeed = daily?.wind_speed_10m_max?.[last];
  const weatherCode = daily?.weather_code?.[last];
  const prevPressure = daily?.pressure_msl_mean?.[last - 1];
  if (
    typeof maxTemp !== 'number' ||
    typeof minTemp !== 'number' ||
    typeof pressure !== 'number' ||
    typeof windSpeed !== 'number' ||
    typeof weatherCode !== 'number'
  ) {
    return null;
  }
  const pressureTrend =
    typeof prevPressure === 'number' ? Math.round(pressure - prevPressure) : 0;
  const moon = getMoonPhase(isoToDate(dateISO));
  return {
    maxTemp: Math.round(maxTemp),
    minTemp: Math.round(minTemp),
    pressure: Math.round(pressure),
    windSpeed: Math.round(windSpeed),
    weatherCode,
    pressureTrend,
    moonPhaseIndex: moon.phaseIndex,
    moonEmoji: moon.emoji,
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

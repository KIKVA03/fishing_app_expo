import type { DayForecast, MoonInfo, WeatherInfo } from '../types/fishing';
import { calculateFishingScore } from './fishing';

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

export function weatherFromWmoCode(code: number): WeatherInfo {
  if (code === 0) return { emoji: '☀️', label: 'მზიანი' };
  if (code >= 1 && code <= 3) return { emoji: '🌤️', label: 'ნაწილობრივ მოღრუბლული' };
  if (code === 45 || code === 48) return { emoji: '🌫️', label: 'ნისლიანი' };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', label: 'ჟინჟლავს' };
  if (code >= 61 && code <= 67) return { emoji: '🌧️', label: 'წვიმიანი' };
  if (code >= 71 && code <= 77) return { emoji: '❄️', label: 'თოვლიანი' };
  if (code >= 80 && code <= 82) return { emoji: '🌧️', label: 'თქეშიანი წვიმა' };
  if (code === 85 || code === 86) return { emoji: '🌨️', label: 'თოვლის თქეში' };
  if (code >= 95) return { emoji: '⛈️', label: 'ჭექა-ქუხილი' };
  return { emoji: '🌥️', label: 'მოღრუბლული' };
}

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

export const HPA_TO_MMHG = 0.750062;

interface OpenMeteoResponse {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    wind_speed_10m_max: number[];
    wind_direction_10m_dominant: number[];
  };
  hourly?: {
    time: string[];
    surface_pressure: number[];
  };
}

export async function getThreeDayForecast(
  latitude: number,
  longitude: number
): Promise<DayForecast[]> {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_direction_10m_dominant' +
    '&hourly=surface_pressure&forecast_days=3&timezone=auto';

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('ამინდის სერვისი დროებით მიუწვდომელია');
  }
  const data = (await response.json()) as OpenMeteoResponse;
  const daily = data.daily;
  const hourly = data.hourly;
  if (!daily || !hourly) {
    throw new Error('ამინდის მონაცემები ვერ მოიძებნა');
  }

  const pressureByDay = new Map<string, number[]>();
  hourly.time.forEach((hourIso, index) => {
    const value = hourly.surface_pressure[index];
    if (typeof value !== 'number') return;
    const day = hourIso.slice(0, 10);
    const values = pressureByDay.get(day) ?? [];
    values.push(value);
    pressureByDay.set(day, values);
  });

  const averagePressureMmHg = (day: string): number => {
    const values = pressureByDay.get(day);
    if (!values || values.length === 0) return 760;
    const meanHpa = values.reduce((sum, v) => sum + v, 0) / values.length;
    return Math.round(meanHpa * HPA_TO_MMHG);
  };

  return daily.time.map((dayIso, i) => {
    const [year, month, day] = dayIso.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const moon = getMoonPhase(date);
    const pressure = averagePressureMmHg(dayIso);
    const fishingScore = calculateFishingScore({
      pressureMmHg: pressure,
      windSpeedKmh: daily.wind_speed_10m_max[i],
      temperatureC: (daily.temperature_2m_max[i] + daily.temperature_2m_min[i]) / 2,
      weatherCode: daily.weather_code[i],
      moonPhaseIndex: moon.phaseIndex,
    });

    return {
      dateShort: `${day} ${GEORGIAN_MONTHS_SHORT[month - 1]}`,
      dateFull: `${GEORGIAN_WEEKDAYS[date.getDay()]}, ${day} ${GEORGIAN_MONTHS[month - 1]}`,
      maxTemp: Math.round(daily.temperature_2m_max[i]),
      minTemp: Math.round(daily.temperature_2m_min[i]),
      pressure,
      windSpeed: Math.round(daily.wind_speed_10m_max[i]),
      windCompass: windDegreesToCompass(daily.wind_direction_10m_dominant[i]),
      weather: weatherFromWmoCode(daily.weather_code[i]),
      moon: { emoji: moon.emoji, name: moon.name },
      fishingScore,
    };
  });
}

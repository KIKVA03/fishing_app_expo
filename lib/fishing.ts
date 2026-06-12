import type { FishingScore, RankTier } from '../types/fishing';

export interface FishingConditions {
  pressureMmHg: number;
  windSpeedKmh: number;
  temperatureC: number;
  weatherCode: number;
  moonPhaseIndex: number;
}

// Ideal conditions: pressure 760–770 mmHg, wind < 15 km/h, temperature 15–22°C.
const PRESSURE_IDEAL_MIN = 760;
const PRESSURE_IDEAL_MAX = 770;
const WIND_IDEAL_MAX_KMH = 15;
const TEMP_IDEAL_MIN = 15;
const TEMP_IDEAL_MAX = 22;

function scorePressure(pressureMmHg: number): number {
  if (pressureMmHg >= PRESSURE_IDEAL_MIN && pressureMmHg <= PRESSURE_IDEAL_MAX) {
    return 30;
  }
  const deviation =
    pressureMmHg < PRESSURE_IDEAL_MIN
      ? PRESSURE_IDEAL_MIN - pressureMmHg
      : pressureMmHg - PRESSURE_IDEAL_MAX;
  return Math.max(0, 30 - deviation * 2.5);
}

function scoreWind(windSpeedKmh: number): number {
  if (windSpeedKmh <= WIND_IDEAL_MAX_KMH) {
    return 25;
  }
  return Math.max(0, 25 - (windSpeedKmh - WIND_IDEAL_MAX_KMH) * 1.5);
}

function scoreTemperature(temperatureC: number): number {
  if (temperatureC >= TEMP_IDEAL_MIN && temperatureC <= TEMP_IDEAL_MAX) {
    return 25;
  }
  const deviation =
    temperatureC < TEMP_IDEAL_MIN
      ? TEMP_IDEAL_MIN - temperatureC
      : temperatureC - TEMP_IDEAL_MAX;
  return Math.max(0, 25 - deviation * 2);
}

function scoreWeatherCode(code: number): number {
  if (code >= 1 && code <= 3) return 10; // ნაწილობრივ მოღრუბლული — საუკეთესო თევზაობისთვის
  if (code === 0) return 8;
  if (code === 45 || code === 48) return 7;
  if (code >= 51 && code <= 57) return 6;
  if (code >= 61 && code <= 67) return 4;
  if (code >= 80 && code <= 82) return 3;
  if (code >= 71 && code <= 86) return 2;
  if (code >= 95) return 0;
  return 5;
}

const MOON_SCORES = [10, 7, 5, 7, 10, 7, 5, 7];

function scoreMoon(phaseIndex: number): number {
  const index = ((phaseIndex % 8) + 8) % 8;
  return MOON_SCORES[index];
}

export function calculateFishingScore(conditions: FishingConditions): FishingScore {
  const total = Math.round(
    scorePressure(conditions.pressureMmHg) +
      scoreWind(conditions.windSpeedKmh) +
      scoreTemperature(conditions.temperatureC) +
      scoreWeatherCode(conditions.weatherCode) +
      scoreMoon(conditions.moonPhaseIndex)
  );
  const score = Math.max(0, Math.min(100, total));

  if (score >= 75) {
    return { score, label: 'შესანიშნავი', emoji: '🔥', color: '#10b981' };
  }
  if (score >= 55) {
    return { score, label: 'კარგი', emoji: '✅', color: '#0ea5e9' };
  }
  if (score >= 35) {
    return { score, label: 'საშუალო', emoji: '🌤️', color: '#f59e0b' };
  }
  return { score, label: 'ცუდი', emoji: '❌', color: '#ef4444' };
}

export const RANK_TIERS: RankTier[] = [
  { min: 0, max: 99, emoji: '🥉', name: 'დამწყები მეთევზე', color: '#94a3b8' },
  { min: 100, max: 349, emoji: '🎣', name: 'მეთევზე', color: '#0ea5e9' },
  { min: 350, max: 799, emoji: '🌟', name: 'გამოცდილი მეთევზე', color: '#f59e0b' },
  { min: 800, max: 1499, emoji: '🏆', name: 'ოსტატი მეთევზე', color: '#10b981' },
  { min: 1500, max: Number.POSITIVE_INFINITY, emoji: '👑', name: 'ლეგენდარული მეთევზე', color: '#a855f7' },
];

export function calculateUserScore(
  totalCatches: number,
  accountAgeDays: number,
  photoCount: number
): number {
  return totalCatches * 10 + Math.floor(accountAgeDays / 30) * 5 + photoCount * 15;
}

export function getRankTier(score: number): RankTier {
  const tier = RANK_TIERS.find((t) => score >= t.min && score <= t.max);
  return tier ?? RANK_TIERS[0];
}

export function getNextRankTier(score: number): RankTier | null {
  const currentIndex = RANK_TIERS.indexOf(getRankTier(score));
  return RANK_TIERS[currentIndex + 1] ?? null;
}

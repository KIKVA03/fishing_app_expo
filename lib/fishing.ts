import type { RankTier } from '../types/fishing';

// Day/weather fishing scoring now lives in ./fishingScore (shared by guide + modal).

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

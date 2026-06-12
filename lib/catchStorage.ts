import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CatchPhoto } from '../types/fishing';

const KEY_PREFIX = 'lake_catches_';

const keyForLake = (lakeId: number): string => `${KEY_PREFIX}${lakeId}`;

function parsePhotos(raw: string | null): CatchPhoto[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CatchPhoto[]) : [];
  } catch {
    return [];
  }
}

export async function loadLakePhotos(lakeId: number): Promise<CatchPhoto[]> {
  try {
    const raw = await AsyncStorage.getItem(keyForLake(lakeId));
    return parsePhotos(raw).sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export async function saveLakePhotos(lakeId: number, photos: CatchPhoto[]): Promise<void> {
  await AsyncStorage.setItem(keyForLake(lakeId), JSON.stringify(photos));
}

export async function addLakePhoto(photo: CatchPhoto): Promise<CatchPhoto[]> {
  const existing = await loadLakePhotos(photo.lakeId);
  const updated = [photo, ...existing];
  await saveLakePhotos(photo.lakeId, updated);
  return updated;
}

export async function loadAllUserPhotos(username: string): Promise<CatchPhoto[]> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const lakeKeys = keys.filter((key) => key.startsWith(KEY_PREFIX));
    if (lakeKeys.length === 0) return [];
    const entries = await AsyncStorage.multiGet(lakeKeys);
    const all: CatchPhoto[] = [];
    for (const [, raw] of entries) {
      all.push(...parsePhotos(raw));
    }
    return all
      .filter((photo) => photo.username === username)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export async function deletePhoto(lakeId: number, photoId: string): Promise<CatchPhoto[]> {
  const existing = await loadLakePhotos(lakeId);
  const updated = existing.filter((photo) => photo.id !== photoId);
  await saveLakePhotos(lakeId, updated);
  return updated;
}

export function formatTimeAgo(timestamp: number): string {
  const elapsedMs = Date.now() - timestamp;
  const minutes = Math.floor(elapsedMs / 60000);
  if (minutes < 1) return 'ახლახან';
  if (minutes < 60) return `${minutes} წუთის წინ`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} საათის წინ`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} დღის წინ`;
  return formatShortDate(timestamp);
}

export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

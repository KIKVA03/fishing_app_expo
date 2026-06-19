import type { CatchPhoto } from '../types/fishing';
import {
  apiCreateCatch,
  apiDeleteCatch,
  apiGetLakeCatches,
  apiGetMyCatches,
} from './api';

// Catch photos now live on the backend. These helpers wrap the API so the
// screens keep using the same names. The backend already sorts newest-first.

export async function loadLakePhotos(lakeId: number): Promise<CatchPhoto[]> {
  try {
    return await apiGetLakeCatches(lakeId);
  } catch {
    return [];
  }
}

// Adds a catch for the signed-in user by uploading the picked/compressed image.
// Returns the freshly created CatchPhoto from the server.
export async function addLakePhoto(lakeId: number, imageUri: string): Promise<CatchPhoto> {
  return apiCreateCatch(lakeId, imageUri);
}

// `username` is unused now — the backend derives the user from the auth token.
export async function loadAllUserPhotos(_username?: string): Promise<CatchPhoto[]> {
  try {
    return await apiGetMyCatches();
  } catch {
    return [];
  }
}

export async function deletePhoto(photoId: string): Promise<void> {
  await apiDeleteCatch(photoId);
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

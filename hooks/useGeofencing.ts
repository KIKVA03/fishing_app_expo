import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GeofenceResult {
  allowed: boolean;
  distanceKm: number | null;
  error: string | null;
}

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function useGeofencing(radiusKm: number = 1) {
  const [checking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState<GeofenceResult | null>(null);

  const verifyProximity = useCallback(
    async (target: GeoPoint): Promise<GeofenceResult> => {
      setChecking(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          const result: GeofenceResult = {
            allowed: false,
            distanceKm: null,
            error: 'მდებარეობაზე წვდომა აუცილებელია ფოტოს დასამატებლად. ჩართეთ ნებართვა პარამეტრებში.',
          };
          setLastResult(result);
          return result;
        }
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const distanceKm = haversineDistanceKm(
          { latitude: position.coords.latitude, longitude: position.coords.longitude },
          target
        );
        const result: GeofenceResult = {
          allowed: distanceKm <= radiusKm,
          distanceKm,
          error: null,
        };
        setLastResult(result);
        return result;
      } catch {
        const result: GeofenceResult = {
          allowed: false,
          distanceKm: null,
          error: 'მდებარეობის დადგენა ვერ მოხერხდა. სცადეთ ხელახლა.',
        };
        setLastResult(result);
        return result;
      } finally {
        setChecking(false);
      }
    },
    [radiusKm]
  );

  return { checking, lastResult, verifyProximity };
}

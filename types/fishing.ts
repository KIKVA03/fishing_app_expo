export interface FishSpecies {
  name_ka: string;
  name_en?: string;
  preferred_depth_meters: number;
}

export interface Lake {
  id: number;
  name_ka: string;
  name_en: string;
  region: string;
  type: 'lake' | 'reservoir' | 'river';
  coordinates: { latitude: number; longitude: number };
  area_km2?: number;
  max_depth_meters?: number;
  description?: string;
  fish_species: FishSpecies[];
}

export interface CatchPhoto {
  id: string;
  lakeId: number;
  lakeName: string;
  username: string;
  avatar: string;
  imageUri: string;
  timestamp: number;
}

export interface LakeComment {
  id: string;
  lakeId: number;
  userId: string;
  username: string;
  avatar: string;
  text: string;
  timestamp: number;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  avatar: string; // Emoji string e.g., "🎣"
  total_catches: number;
  createdAt: string;
}

export interface WeatherInfo {
  emoji: string;
  label: string;
}

export interface MoonInfo {
  emoji: string;
  name: string;
}

export interface FishingScore {
  score: number;
  label: string;
  emoji: string;
  color: string;
}

export interface DayForecast {
  dateISO: string;
  dateShort: string;
  dateFull: string;
  maxTemp: number;
  minTemp: number;
  pressure: number;
  windSpeed: number;
  windCompass: string;
  weather: WeatherInfo;
  moon: MoonInfo;
  fishingScore: FishingScore;
}

export interface HourForecast {
  hour: string; // "14:00"
  temp: number; // °C
  weather: WeatherInfo;
  windSpeed: number; // km/h
  pressure: number; // hPa (msl)
  precipProb: number; // %
}

export interface RankTier {
  min: number;
  max: number;
  emoji: string;
  name: string;
  color: string;
}

export interface WeatherSnapshot {
  maxTemp: number;
  minTemp: number;
  pressure: number;
  windSpeed: number;
  weatherCode: number;
  pressureTrend: number; // selected day − previous day (hPa)
  moonPhaseIndex: number; // 0–7
  moonEmoji: string;
}

export interface ScoreInfo {
  label: string;
  emoji: string;
  desc: string;
  color: string;
}

export interface RecommendationItem {
  lake: Lake;
  distanceKm: number;
  score: number;
  weather: WeatherSnapshot | null;
}

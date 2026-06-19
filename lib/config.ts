// ─────────────────────────────────────────────────────────────
//  Backend API location.
//
//  HOW TO SET THIS:
//  • iOS Simulator / web on the same machine as the backend:
//      'http://localhost:4000/api' works.
//  • Android emulator: use 'http://10.0.2.2:4000/api'.
//  • A REAL PHONE (Expo Go) on the same Wi-Fi: use your computer's
//      LAN IP, e.g. 'http://192.168.1.10:4000/api'.
//      Find it with `ipconfig` (Windows) → "IPv4 Address".
//
//  Best practice: set EXPO_PUBLIC_API_URL in a .env file at the project
//  root (Expo loads EXPO_PUBLIC_* automatically) instead of editing the
//  fallback below. Example .env line:
//      EXPO_PUBLIC_API_URL=http://192.168.1.10:4000/api
// ─────────────────────────────────────────────────────────────

const FALLBACK_API_URL = 'http://localhost:4000/api'; // <-- edit for a real device

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? FALLBACK_API_URL
).replace(/\/+$/, '');

import { supabase } from './supabase';

export type SystemSettings = {
  id: string;
  coverage_name: string;
  hq_name: string;
  center_lat: number;
  center_lng: number;
  radius_km: number;
};

export const DEFAULT_SETTINGS: SystemSettings = {
  id: 'default',
  coverage_name: 'North Cotabato',
  hq_name: "MDRRMO M'lang",
  center_lat: 6.948,
  center_lng: 124.8819,
  radius_km: 70,
};

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function coverageCheck(
  lat: number | null,
  lng: number | null,
  settings: SystemSettings,
) {
  if (lat == null || lng == null) {
    return {
      ok: false,
      km: null as number | null,
      message: `Turn on location to confirm you are inside ${settings.coverage_name}.`,
    };
  }

  const km = distanceKm(lat, lng, settings.center_lat, settings.center_lng);
  if (km > Number(settings.radius_km)) {
    return {
      ok: false,
      km,
      message: `GORESQ covers ${settings.coverage_name} only (${settings.radius_km} km from ${settings.hq_name}). You are about ${km.toFixed(1)} km away.`,
    };
  }

  return { ok: true, km, message: null as string | null };
}

export async function fetchSystemSettings() {
  const { data, error } = await supabase
    .from('system_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  if (error || !data) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    radius_km: Number(data.radius_km),
    center_lat: Number(data.center_lat),
    center_lng: Number(data.center_lng),
  } as SystemSettings;
}

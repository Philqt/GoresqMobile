import { supabase } from './supabase';

type IncidentPayload = {
  incident_type: string;
  description: string;
  lat: number | null;
  lng: number | null;
  photo_url?: string | null;
  reported_by: string;
};

export async function submitIncident(payload: IncidentPayload) {
  const base = {
    incident_type: payload.incident_type,
    description: payload.description,
    reported_by: payload.reported_by,
    photo_url: payload.photo_url ?? null,
    status: 'pending',
  };

  const withSchema = {
    ...base,
    location_lat: payload.lat,
    location_lng: payload.lng,
  };

  let { data, error } = await supabase
    .from('incidents')
    .insert(withSchema)
    .select('id, status')
    .single();

  if (error && /location_lat|location_lng/i.test(error.message)) {
    ({ data, error } = await supabase
      .from('incidents')
      .insert({
        ...base,
        latitude: payload.lat,
        longitude: payload.lng,
      })
      .select('id, status')
      .single());
  }

  return { data, error };
}

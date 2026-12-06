import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

export async function uploadIncidentPhoto(userId: string, base64: string) {
  const filePath = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from('incident_photos')
    .upload(filePath, decode(base64), { contentType: 'image/jpeg' });

  if (error) throw error;

  const { data } = supabase.storage.from('incident_photos').getPublicUrl(filePath);
  return data.publicUrl;
}

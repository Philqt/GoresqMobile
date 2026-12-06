import { supabase } from './supabase';

export type Responder = {
  id: string;
  full_name: string;
  phone_number: string;
  unit: string;
  quick_info: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export function toTelUrl(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits}`;
}

export async function fetchActiveResponders() {
  const { data, error } = await supabase
    .from('responders')
    .select('*')
    .eq('is_active', true)
    .order('unit', { ascending: true })
    .order('full_name', { ascending: true });

  return { data: (data as Responder[]) ?? [], error };
}

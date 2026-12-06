import { supabase } from './supabase';

export type CaseNote = {
  id: string;
  incident_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
};

export async function fetchCaseNotes(incidentId: string) {
  const { data } = await supabase
    .from('case_notes')
    .select('*')
    .eq('incident_id', incidentId)
    .order('created_at', { ascending: true });
  return (data as CaseNote[]) ?? [];
}

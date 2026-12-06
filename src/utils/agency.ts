import { supabase } from './supabase';

export const AGENCIES = ['MDRRMO', 'BFP', 'PNP'] as const;
export type Agency = (typeof AGENCIES)[number];

export const AGENCY_META: Record<
  Agency,
  { name: string; short: string; color: string; deep: string; soft: string; ink: string }
> = {
  MDRRMO: {
    name: 'MDRRMO M\'lang',
    short: 'Rescue · Medical · Disaster',
    color: '#257de0',
    deep: '#0b3b8c',
    soft: '#eaf3fd',
    ink: '#1b4f94',
  },
  BFP: {
    name: 'Bureau of Fire Protection',
    short: 'Fire suppression · Rescue',
    color: '#f47230',
    deep: '#9a3412',
    soft: '#fef0e8',
    ink: '#9a3d0d',
  },
  PNP: {
    name: 'Philippine National Police',
    short: 'Peace & order · Traffic',
    color: '#00b894',
    deep: '#065f46',
    soft: '#e3f8f3',
    ink: '#05634f',
  },
};

export function agencyMeta(value?: string | null) {
  return value && (AGENCIES as readonly string[]).includes(value) ? AGENCY_META[value as Agency] : null;
}

export const RESPONDER_STEPS = [
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'en_route', label: 'En route' },
  { key: 'on_scene', label: 'On scene' },
  { key: 'resolved', label: 'Resolved' },
] as const;

export function stepIndex(responderStatus?: string | null, status?: string | null) {
  if (status === 'resolved') return RESPONDER_STEPS.length - 1;
  return RESPONDER_STEPS.findIndex((step) => step.key === responderStatus);
}

export function responderStatusLabel(value?: string | null, status?: string | null) {
  if (status === 'resolved') return 'Resolved';
  return RESPONDER_STEPS.find((step) => step.key === value)?.label ?? 'Awaiting dispatch';
}

/** What the responder's main button does next. */
export function nextResponderAction(responderStatus?: string | null, status?: string | null) {
  if (status === 'resolved') return null;
  switch (responderStatus) {
    case 'dispatched':
    case null:
    case undefined:
      return { key: 'accepted', label: 'Accept dispatch', status: 'verified' as const };
    case 'accepted':
      return { key: 'en_route', label: 'Start — En route', status: 'responding' as const };
    case 'en_route':
      return { key: 'on_scene', label: 'Arrived on scene', status: 'responding' as const };
    case 'on_scene':
      return { key: 'resolved', label: 'Mark as resolved', status: 'resolved' as const };
    default:
      return null;
  }
}

const RESIDENT_MESSAGES: Record<string, (agency: string, type: string) => [string, string]> = {
  accepted: (agency, type) => [`${agency} accepted your report`, `${type}: a unit has been assigned.`],
  en_route: (agency, type) => [`${agency} is on the way`, `${type}: responders are en route to your location.`],
  on_scene: (agency, type) => [`${agency} has arrived`, `${type}: responders are now on scene.`],
  resolved: (agency, type) => ['Report resolved', `${type} was resolved by ${agency}.`],
};

export function residentMessage(step: string, agency: string, type: string) {
  return RESIDENT_MESSAGES[step]?.(agency, type) ?? null;
}

export async function sendExpoPush(tokens: string[], title: string, body: string, data: Record<string, string> = {}) {
  const messages = tokens
    .filter((token) => token.startsWith('ExponentPushToken'))
    .map((to) => ({ to, sound: 'default', title, body, data, channelId: 'goresq-alerts' }));
  if (messages.length === 0) return;
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  }).catch(() => null);
}

/** Responder advances the case; notifies the resident who reported it. */
export async function advanceResponderStatus(incident: any, authorId: string | undefined) {
  const action = nextResponderAction(incident.responder_status, incident.status);
  if (!action) return { error: 'This case is already closed.' };

  const stamp = new Date().toISOString();
  const update: Record<string, unknown> =
    action.key === 'resolved'
      ? { status: 'resolved', updated_at: stamp }
      : { responder_status: action.key, status: action.status, updated_at: stamp };

  const { error } = await supabase.from('incidents').update(update).eq('id', incident.id);
  if (error) {
    return {
      error: /row-level|policy/i.test(error.message)
        ? 'No permission. Ask admin to run multi_agency_dss.sql and check your agency.'
        : error.message,
    };
  }

  const agency = incident.assigned_agency || 'MDRRMO';
  const label = RESPONDER_STEPS.find((step) => step.key === action.key)?.label ?? action.key;
  await supabase.from('case_notes').insert({
    incident_id: incident.id,
    author_id: authorId ?? null,
    note: `${agency} responder: ${label}.`,
  });

  if (incident.reported_by) {
    const { data } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', incident.reported_by)
      .maybeSingle();
    const message = residentMessage(action.key, agency, incident.incident_type || 'Emergency');
    if (data?.push_token && message) {
      await sendExpoPush([data.push_token], message[0], message[1], { incidentId: incident.id });
    }
  }

  return { error: null, next: { ...incident, ...update } };
}

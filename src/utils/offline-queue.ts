import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { submitIncident } from './incidents';
import { uploadIncidentPhoto } from './incident-photo';

const QUEUE_KEY = 'goresq.offline.incidents';

export type QueuedIncident = {
  localId: string;
  incident_type: string;
  description: string;
  lat: number | null;
  lng: number | null;
  reported_by: string;
  photoBase64?: string | null;
  createdAt: string;
};

function isNetworkError(message?: string | null) {
  const text = (message || '').toLowerCase();
  return (
    text.includes('network') ||
    text.includes('fetch') ||
    text.includes('timeout') ||
    text.includes('offline') ||
    text.includes('failed to fetch') ||
    text.includes('internet')
  );
}

export async function getQueuedIncidents() {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [] as QueuedIncident[];
  try {
    return JSON.parse(raw) as QueuedIncident[];
  } catch {
    return [];
  }
}

async function saveQueue(items: QueuedIncident[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export async function enqueueIncident(item: Omit<QueuedIncident, 'localId' | 'createdAt'>) {
  const queue = await getQueuedIncidents();
  queue.push({
    ...item,
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  });
  await saveQueue(queue);
}

export async function flushQueuedIncidents() {
  const queue = await getQueuedIncidents();
  if (queue.length === 0) return { sent: 0, remaining: 0 };

  const remaining: QueuedIncident[] = [];
  let sent = 0;

  for (const item of queue) {
    try {
      let photoUrl: string | null = null;
      if (item.photoBase64) {
        try {
          photoUrl = await uploadIncidentPhoto(item.reported_by, item.photoBase64);
        } catch {
          photoUrl = null;
        }
      }
      const { error } = await submitIncident({
        incident_type: item.incident_type,
        description: `${item.description} (sent after offline save ${item.createdAt})`,
        lat: item.lat,
        lng: item.lng,
        photo_url: photoUrl,
        reported_by: item.reported_by,
      });
      if (error) {
        remaining.push(item);
      } else {
        sent += 1;
      }
    } catch {
      remaining.push(item);
    }
  }

  await saveQueue(remaining);
  return { sent, remaining: remaining.length };
}

export async function submitIncidentWithQueue(
  payload: {
    incident_type: string;
    description: string;
    lat: number | null;
    lng: number | null;
    reported_by: string;
    photo_url?: string | null;
    photoBase64?: string | null;
  },
) {
  const net = await NetInfo.fetch();
  const offline = net.isConnected === false;

  if (offline) {
    await enqueueIncident({
      incident_type: payload.incident_type,
      description: payload.description,
      lat: payload.lat,
      lng: payload.lng,
      reported_by: payload.reported_by,
      photoBase64: payload.photoBase64 ?? null,
    });
    return { queued: true as const, data: null, error: null };
  }

  const { data, error } = await submitIncident({
    incident_type: payload.incident_type,
    description: payload.description,
    lat: payload.lat,
    lng: payload.lng,
    photo_url: payload.photo_url ?? null,
    reported_by: payload.reported_by,
  });

  if (error && isNetworkError(error.message)) {
    await enqueueIncident({
      incident_type: payload.incident_type,
      description: payload.description,
      lat: payload.lat,
      lng: payload.lng,
      reported_by: payload.reported_by,
      photoBase64: payload.photoBase64 ?? null,
    });
    return { queued: true as const, data: null, error: null };
  }

  return { queued: false as const, data, error };
}

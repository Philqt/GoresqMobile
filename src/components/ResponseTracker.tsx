import { StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { RESPONDER_STEPS, agencyMeta, stepIndex } from '@/utils/agency';

type Props = {
  incident: any;
  isDarkMode?: boolean;
  compact?: boolean;
};

function stampFor(incident: any, key: string): string | null {
  switch (key) {
    case 'dispatched':
      return incident.dispatched_at;
    case 'accepted':
      return incident.accepted_at;
    case 'en_route':
      return incident.en_route_at;
    case 'on_scene':
      return incident.on_scene_at;
    default:
      return incident.resolved_at;
  }
}

/** Five-step response progress: Dispatched → Accepted → En route → On scene → Resolved. */
export default function ResponseTracker({ incident, isDarkMode = false, compact = false }: Props) {
  const current = stepIndex(incident.responder_status, incident.status);
  const meta = agencyMeta(incident.assigned_agency);
  const accent = meta?.color ?? '#0b3b8c';
  const muted = isDarkMode ? '#475569' : '#cbd5e1';
  const text = isDarkMode ? '#f8fafc' : '#0f172a';
  const sub = isDarkMode ? '#94a3b8' : '#64748b';

  return (
    <View style={styles.row}>
      {RESPONDER_STEPS.map((step, index) => {
        const done = current >= index;
        const isCurrent = current === index;
        const stamp = stampFor(incident, step.key);
        return (
          <View key={step.key} style={styles.step}>
            <View style={styles.trackRow}>
              <View style={[styles.line, { backgroundColor: index === 0 ? 'transparent' : current >= index ? accent : muted }]} />
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: done ? accent : isDarkMode ? '#1e293b' : '#ffffff',
                    borderColor: done ? accent : muted,
                  },
                  isCurrent && { transform: [{ scale: 1.15 }], shadowColor: accent, shadowOpacity: 0.5, shadowRadius: 6, elevation: 4 },
                ]}
              >
                {done ? <Check size={12} color="#ffffff" strokeWidth={3} /> : null}
              </View>
              <View
                style={[
                  styles.line,
                  { backgroundColor: index === RESPONDER_STEPS.length - 1 ? 'transparent' : current > index ? accent : muted },
                ]}
              />
            </View>
            <Text style={[styles.label, { color: done ? text : sub }, isCurrent && { fontWeight: '800' }]} numberOfLines={1}>
              {step.label}
            </Text>
            {!compact ? (
              <Text style={[styles.time, { color: sub }]} numberOfLines={1}>
                {stamp ? new Date(stamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ' '}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center' },
  trackRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  line: { flex: 1, height: 3, borderRadius: 2 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 6, fontSize: 10.5, fontWeight: '600', textAlign: 'center' },
  time: { fontSize: 10, marginTop: 1 },
});

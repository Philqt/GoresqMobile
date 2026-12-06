import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, ClipboardList } from 'lucide-react-native';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { supabase } from '@/utils/supabase';
import { agencyMeta, responderStatusLabel } from '@/utils/agency';
import ResponseTracker from '@/components/ResponseTracker';
import { PriorityChip, timeAgo } from '@/components/ResponderDashboard';

const FILTERS = [
  { key: 'active', label: 'Active' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' },
] as const;

export default function ResponderTasks() {
  const { userProfile } = useAuth();
  const { isDarkMode } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const agency = userProfile?.agency ?? null;
  const meta = agencyMeta(agency);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('active');
  const [incidents, setIncidents] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const theme = {
    bg: isDarkMode ? '#0b1220' : '#f4f6fa',
    card: isDarkMode ? '#152033' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    sub: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#24324a' : '#e5e9f0',
  };

  const load = useCallback(async () => {
    if (!agency) return;
    let query = supabase.from('incidents').select('*').eq('assigned_agency', agency).order('created_at', { ascending: false });
    if (filter === 'active') query = query.neq('status', 'resolved');
    if (filter === 'resolved') query = query.eq('status', 'resolved');
    const { data } = await query.limit(200);
    setIncidents(data ?? []);
  }, [agency, filter]);

  useEffect(() => {
    load();
    if (!agency) return;
    const channel = supabase
      .channel(`responder-tasks-${agency}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents', filter: `assigned_agency=eq.${agency}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [agency, load]);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 16, backgroundColor: meta?.deep ?? '#0b3b8c' }]}>
        <Text style={styles.title}>{agency ?? 'Agency'} assignments</Text>
        <Text style={styles.subtitle}>Every case command dispatched to your agency</Text>
        <View style={styles.filters}>
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[styles.chip, active && { backgroundColor: '#ffffff' }]}
              >
                <Text style={[styles.chipText, { color: active ? meta?.deep ?? '#0b3b8c' : '#ffffff' }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {incidents.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <ClipboardList size={36} color={theme.sub} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nothing here</Text>
            <Text style={{ color: theme.sub, textAlign: 'center' }}>No {filter === 'all' ? '' : filter} assignments for {agency}.</Text>
          </View>
        ) : (
          incidents.map((incident) => (
            <TouchableOpacity
              key={incident.id}
              activeOpacity={0.85}
              style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => router.push(`/incident/${incident.id}` as Href)}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>{incident.incident_type}</Text>
                  <Text style={{ color: theme.sub, fontSize: 12, marginTop: 2 }}>
                    {responderStatusLabel(incident.responder_status, incident.status)} · {timeAgo(incident.created_at)}
                  </Text>
                </View>
                {incident.priority_level && incident.status !== 'resolved' ? <PriorityChip level={incident.priority_level} /> : null}
                <ChevronRight size={18} color={theme.sub} />
              </View>
              <Text style={{ color: theme.sub, fontSize: 14, marginVertical: 10, lineHeight: 20 }} numberOfLines={2}>
                {incident.description}
              </Text>
              <ResponseTracker incident={incident} isDarkMode={isDarkMode} compact />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  filters: { flexDirection: 'row', gap: 8, marginTop: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.15)' },
  chipText: { fontWeight: '800', fontSize: 13 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#091e42',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  empty: { borderRadius: 20, borderWidth: 1, padding: 32, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '800' },
});

import { StyleSheet, Text, View, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Clock, CheckCircle, Activity, ChevronRight, Siren } from 'lucide-react-native';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { supabase } from '@/utils/supabase';

export default function HistoryScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { isDarkMode } = useTheme();
  const [incidents, setIncidents] = useState<any[]>([]);
  const pad = Math.max(16, Math.min(24, Math.round(width * 0.05)));

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
  };

  useEffect(() => {
    if (!user) return;

    async function load() {
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .eq('reported_by', user!.id)
        .order('created_at', { ascending: false });
      setIncidents(data ?? []);
    }

    load();
    const channel = supabase
      .channel('resident-history')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
        filter: `reported_by=eq.${user.id}`,
      }, () => load())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const colorFor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'resolved': return '#10b981';
      case 'responding': return '#f59e0b';
      case 'verified': return '#3b82f6';
      default: return '#ef4444';
    }
  };

  const iconFor = (status: string, color: string) => {
    switch (status?.toLowerCase()) {
      case 'resolved': return <CheckCircle size={15} color={color} />;
      case 'responding': return <Siren size={15} color={color} />;
      case 'verified': return <Activity size={15} color={color} />;
      default: return <Clock size={15} color={color} />;
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.headerBg, paddingTop: insets.top + 12 }]}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#ffffff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>SOS history</Text>
          <Text style={styles.sub}>{incidents.length} reports</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: pad, paddingBottom: 40 }}>
        {incidents.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: theme.cardBg }]}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No reports yet</Text>
            <Text style={{ color: theme.subText, textAlign: 'center' }}>
              Your SOS and incident reports will appear here.
            </Text>
          </View>
        ) : (
          incidents.map((incident) => {
            const color = colorFor(incident.status);
            return (
              <TouchableOpacity
                key={incident.id}
                style={[styles.card, { backgroundColor: theme.cardBg }]}
                onPress={() => router.push(`/incident/${incident.id}`)}
                activeOpacity={0.85}
              >
                <View style={styles.row}>
                  <Text style={[styles.type, { color: theme.text }]}>{incident.incident_type}</Text>
                  <View style={[styles.badge, { backgroundColor: `${color}18` }]}>
                    {iconFor(incident.status, color)}
                    <Text style={[styles.badgeText, { color }]}>{incident.status?.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={{ color: theme.subText, marginTop: 8 }} numberOfLines={2}>
                  {incident.description}
                </Text>
                <View style={styles.footer}>
                  <Text style={styles.date}>
                    {new Date(incident.created_at).toLocaleString()}
                  </Text>
                  <ChevronRight size={16} color="#94a3b8" />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingBottom: 18,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  sub: { color: 'rgba(255,255,255,0.75)', marginTop: 2, fontSize: 13 },
  empty: { borderRadius: 20, padding: 28, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginBottom: 8 },
  card: { borderRadius: 18, padding: 16, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  type: { flex: 1, fontSize: 16, fontWeight: '800' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  date: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
});

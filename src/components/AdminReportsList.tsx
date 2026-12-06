import { StyleSheet, Text, View, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/utils/supabase';
import { MapPin, Clock, CheckCircle, Search, Filter, AlertTriangle, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { useRouter, Href } from 'expo-router';

export default function AdminReportsList() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // all, pending, responding, resolved
  const { isDarkMode } = useTheme();
  const router = useRouter();

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#4c1d95' : '#5b21b6', // Purple for admin
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  const fetchIncidents = async () => {
    let query = supabase
      .from('incidents')
      .select('*')
      .order('created_at', { ascending: false });
      
    if (filter !== 'all') {
      if (filter === 'pending') {
        query = query.in('status', ['pending', 'verified']);
      } else {
        query = query.eq('status', filter);
      }
    }

    const { data } = await query;
    if (data) setIncidents(data);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchIncidents();
    setRefreshing(false);
  }, [filter]);

  useEffect(() => {
    fetchIncidents();

    // Realtime: refresh list when any incident changes
    const channel = supabase
      .channel('admin-reports-list')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
      }, () => {
        fetchIncidents();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [filter]);

  const getStatusColor = (status: string) => {
    switch(status.toLowerCase()) {
      case 'resolved': return '#10b981';
      case 'responding': return '#f59e0b';
      case 'verified': return '#3b82f6';
      default: return '#ef4444';
    }
  };

  const getStatusIcon = (status: string, color: string) => {
    switch(status.toLowerCase()) {
      case 'resolved': return <CheckCircle size={16} color={color} />;
      case 'responding': return <Clock size={16} color={color} />;
      case 'verified': return <CheckCircle size={16} color={color} />;
      default: return <AlertTriangle size={16} color={color} />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.headerBg }]}>
        <Text style={styles.headerTitle}>Incident Reports</Text>
        <Text style={styles.headerSub}>Manage and monitor all incoming reports</Text>
      </View>

      <View style={styles.filterScrollWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContainer}>
          {['all', 'pending', 'responding', 'resolved'].map((f) => (
            <TouchableOpacity 
              key={f}
              style={[
                styles.filterTab, 
                filter === f && styles.filterTabActive,
                { borderColor: theme.border, backgroundColor: filter === f ? '#5b21b6' : theme.cardBg }
              ]}
              onPress={() => setFilter(f)}
            >
              <Text style={[
                styles.filterText, 
                { color: filter === f ? '#ffffff' : theme.text }
              ]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView 
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5b21b6" />}
      >
        {incidents.length === 0 ? (
          <View style={styles.emptyState}>
            <CheckCircle size={48} color="#cbd5e1" />
            <Text style={[styles.emptyStateTitle, { color: theme.text }]}>No Reports Found</Text>
            <Text style={styles.emptyStateSub}>There are no {filter !== 'all' ? filter : ''} incidents at the moment.</Text>
          </View>
        ) : (
          incidents.map((incident) => {
            const color = getStatusColor(incident.status);
            return (
              <TouchableOpacity 
                key={incident.id} 
                style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                activeOpacity={0.7}
                onPress={() => router.push(`/incident/${incident.id}` as Href)}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.typeWrapper}>
                    <AlertTriangle size={16} color={color} style={{ marginRight: 6 }} />
                    <Text style={[styles.incidentType, { color: theme.text }]}>
                      {incident.incident_type}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: color + '15' }]}>
                    <Text style={[styles.statusText, { color }]}>
                      {incident.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                
                <Text style={[styles.description, { color: theme.subText }]} numberOfLines={2}>
                  {incident.description || 'No additional details provided.'}
                </Text>
                
                <View style={styles.cardFooter}>
                  <View style={styles.footerItem}>
                    <Clock size={14} color={theme.subText} />
                    <Text style={[styles.footerText, { color: theme.subText }]}>
                      {new Date(incident.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <View style={styles.footerItem}>
                    <MapPin size={14} color={theme.subText} />
                    <Text style={[styles.footerText, { color: theme.subText }]}>
                      Location attached
                    </Text>
                  </View>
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
  container: { flex: 1 },
  header: { paddingTop: 60, paddingBottom: 24, paddingHorizontal: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  headerSub: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  filterScrollWrapper: { marginTop: -15, zIndex: 10 },
  filterContainer: { paddingHorizontal: 20, gap: 8, paddingBottom: 10 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2 },
  filterTabActive: { borderColor: '#5b21b6' },
  filterText: { fontSize: 14, fontWeight: '600' },
  listContent: { padding: 20, gap: 16 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, shadowColor: '#091e42', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  typeWrapper: { flexDirection: 'row', alignItems: 'center' },
  incidentType: { fontSize: 16, fontWeight: '700' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 12, marginTop: 4 },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerText: { fontSize: 12, fontWeight: '500' },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 40 },
  emptyStateTitle: { fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  emptyStateSub: { fontSize: 14, textAlign: 'center' },
});

import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useEffect, useState } from 'react';
import { supabase } from '@/utils/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { AlertTriangle, Clock, CheckCircle, ChevronRight, Users, MapPin, Activity } from 'lucide-react-native';
import { useRouter, Href } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';

export default function AdminDashboard() {
  const { userProfile } = useAuth();
  const [stats, setStats] = useState({ pending: 0, responding: 0, resolved: 0, total: 0 });
  const [recentIncidents, setRecentIncidents] = useState<any[]>([]);
  const router = useRouter();
  const { isDarkMode } = useTheme();

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#4c1d95' : '#5b21b6', // Purple for admin
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    iconBg: isDarkMode ? '#334155' : '#f5f3ff',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  useEffect(() => {
    async function fetchAdminData() {
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .order('created_at', { ascending: false });

      if (data) {
        setRecentIncidents(data.slice(0, 5));
        setStats({
          pending: data.filter(i => i.status === 'pending' || i.status === 'verified').length,
          responding: data.filter(i => i.status === 'responding').length,
          resolved: data.filter(i => i.status === 'resolved').length,
          total: data.length
        });
      }
    }
    
    fetchAdminData();

    // Realtime: listen for any change on incidents table
    const channel = supabase
      .channel('admin-incidents')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
      }, () => {
        fetchAdminData();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const getStatusColor = (status: string) => {
    switch(status.toLowerCase()) {
      case 'resolved': return '#10b981'; // Emerald
      case 'responding': return '#f59e0b'; // Amber
      default: return '#ef4444'; // Red
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.headerBackground, { backgroundColor: theme.headerBg }]}>
        <View style={styles.headerDecorativeCircle1} />
        <View style={styles.headerDecorativeCircle2} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerContent}>
          <Text style={[styles.greeting, { color: '#ffffff' }]}>Command Center</Text>
          <Text style={styles.subtitle}>Welcome back, {userProfile?.full_name}</Text>
        </View>

        <View style={styles.statsContainer}>
          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#450a0a' : '#fef2f2' }]}>
              <AlertTriangle size={24} color="#ef4444" />
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statNumber, { color: theme.text }]}>{stats.pending}</Text>
              <Text style={styles.statLabel}>Pending Reports</Text>
            </View>
          </View>
          
          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#422006' : '#fffbeb' }]}>
              <Activity size={24} color="#f59e0b" />
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statNumber, { color: theme.text }]}>{stats.responding}</Text>
              <Text style={styles.statLabel}>Responding</Text>
            </View>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#064e3b' : '#ecfdf5' }]}>
              <CheckCircle size={24} color="#10b981" />
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statNumber, { color: theme.text }]}>{stats.resolved}</Text>
              <Text style={styles.statLabel}>Resolved Cases</Text>
            </View>
          </View>
          
          <TouchableOpacity 
            style={[styles.statCard, { backgroundColor: theme.cardBg }]}
            activeOpacity={0.7}
            onPress={() => router.push('/users')}
          >
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#1e3a8a' : '#eff6ff' }]}>
              <Users size={24} color="#3b82f6" />
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statNumber, { color: theme.text }]}>View</Text>
              <Text style={styles.statLabel}>Total Residents</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent Incidents</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/report')}>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>

        {recentIncidents.length === 0 ? (
          <View style={[styles.emptyStateCard, { backgroundColor: theme.cardBg }]}>
            <CheckCircle size={48} color="#cbd5e1" />
            <Text style={[styles.emptyStateTitle, { color: theme.text }]}>All Clear</Text>
            <Text style={styles.emptyStateDesc}>No incidents reported recently.</Text>
          </View>
        ) : (
          <View style={styles.recentList}>
            {recentIncidents.map((incident) => (
              <TouchableOpacity 
                key={incident.id} 
                style={[styles.incidentCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                activeOpacity={0.7}
                onPress={() => router.push(`/incident/${incident.id}` as Href)}
              >
                <View style={styles.incidentIconContainer}>
                  <MapPin size={20} color={getStatusColor(incident.status)} />
                </View>
                <View style={styles.incidentDetails}>
                  <Text style={[styles.incidentType, { color: theme.text }]} numberOfLines={1}>
                    {incident.incident_type || 'General Incident'}
                  </Text>
                  <Text style={styles.incidentDesc} numberOfLines={1}>
                    {incident.description || 'No description provided'}
                  </Text>
                  <Text style={styles.incidentTime}>
                    {new Date(incident.created_at).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.incidentRight}>
                  <View style={[
                    styles.statusBadge, 
                    { backgroundColor: getStatusColor(incident.status) + '15' }
                  ]}>
                    <Text style={[styles.statusText, { color: getStatusColor(incident.status) }]}>
                      {incident.status.toUpperCase()}
                    </Text>
                  </View>
                  <ChevronRight size={18} color="#cbd5e1" style={{ marginTop: 8 }} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBackground: { position: 'absolute', top: 0, left: 0, right: 0, height: 260, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
  headerDecorativeCircle1: { position: 'absolute', top: -50, right: -20, width: 200, height: 200, borderRadius: 100, backgroundColor: '#ffffff', opacity: 0.1 },
  headerDecorativeCircle2: { position: 'absolute', top: 80, left: -60, width: 150, height: 150, borderRadius: 75, backgroundColor: '#ffffff', opacity: 0.05 },
  scrollContent: { paddingTop: 60, paddingBottom: 40 },
  headerContent: { paddingHorizontal: 28, marginBottom: 24 },
  greeting: { fontSize: 28, fontWeight: '800', letterSpacing: 0.5 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  statsContainer: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, justifyContent: 'space-between' },
  statCard: { width: '48%', maxWidth: 360, borderRadius: 20, padding: 16, marginBottom: 16, shadowColor: '#091e42', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 4 },
  iconWrapper: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  statInfo: { gap: 4 },
  statNumber: { fontSize: 28, fontWeight: '800' },
  statLabel: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 28, marginTop: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  seeAllText: { fontSize: 14, fontWeight: '600', color: '#5b21b6' },
  recentList: { paddingHorizontal: 20, gap: 12 },
  incidentCard: { flexDirection: 'row', borderRadius: 16, padding: 16, borderWidth: 1, shadowColor: '#091e42', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 2 },
  incidentIconContainer: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  incidentDetails: { flex: 1, justifyContent: 'center' },
  incidentType: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  incidentDesc: { fontSize: 13, color: '#64748b', marginBottom: 6 },
  incidentTime: { fontSize: 11, color: '#94a3b8', fontWeight: '500' },
  incidentRight: { alignItems: 'flex-end', justifyContent: 'space-between' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '800' },
  emptyStateCard: { marginHorizontal: 20, borderRadius: 24, padding: 40, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderWidth: 2, borderColor: '#e2e8f0' },
  emptyStateTitle: { fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  emptyStateDesc: { fontSize: 14, color: '#94a3b8', textAlign: 'center' },
});

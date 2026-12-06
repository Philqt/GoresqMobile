import { StyleSheet, Text, View, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/AuthProvider';
import { supabase } from '@/utils/supabase';
import { AlertTriangle, Clock, CheckCircle, ChevronRight, Activity, Phone, Siren } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';
import ResponderHotlines from '@/components/ResponderHotlines';
import { fetchActiveResponders, type Responder } from '@/utils/responders';
import { agencyMeta, responderStatusLabel } from '@/utils/agency';

export default function DashboardScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ pending: 0, responding: 0, resolved: 0 });
  const [recentIncidents, setRecentIncidents] = useState<any[]>([]);
  const [responders, setResponders] = useState<Responder[]>([]);
  const router = useRouter();
  const { isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const pagePad = Math.max(16, Math.min(24, Math.round(windowWidth * 0.05)));
  const greetSize = windowWidth < 360 ? 22 : 26;

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    iconBg: isDarkMode ? '#334155' : '#eff6ff',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  useEffect(() => {
    if (!user) return;

    async function fetchDashboardData() {
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .eq('reported_by', user!.id)
        .order('created_at', { ascending: false });

      if (data) {
        setRecentIncidents(data.slice(0, 5));
        setStats({
          pending: data.filter(i => i.status === 'pending' || i.status === 'verified').length,
          responding: data.filter(i => i.status === 'responding').length,
          resolved: data.filter(i => i.status === 'resolved').length,
        });
      }
    }

    fetchDashboardData();
    fetchActiveResponders().then(({ data }) => setResponders(data));

    const channel = supabase
      .channel('resident-live')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
        filter: `reported_by=eq.${user.id}`,
      }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'responders',
      }, () => {
        fetchActiveResponders().then(({ data }) => setResponders(data));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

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
      case 'responding': return <Siren size={16} color={color} />;
      case 'verified': return <Activity size={16} color={color} />;
      default: return <Clock size={16} color={color} />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.headerBackground, { backgroundColor: theme.headerBg }]}>
        <View style={styles.headerDecorativeCircle1} />
        <View style={styles.headerDecorativeCircle2} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.headerContent, { paddingTop: insets.top + 20, paddingHorizontal: pagePad }]}>
          <Text style={[styles.greeting, { fontSize: greetSize }]} numberOfLines={1}>
            Hello, {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Resident'}
          </Text>
          <Text style={styles.subtitle}>Welcome to MDRRMO M'lang</Text>
        </View>

        {stats.responding > 0 ? (
          <View style={[styles.liveBanner, { marginHorizontal: pagePad }]}>
            <Siren size={18} color="#ffffff" />
            <Text style={styles.liveBannerText}>
              {(() => {
                const live = recentIncidents.find((item) => item.status === 'responding');
                const agency = live?.assigned_agency || 'MDRRMO';
                return live?.responder_status === 'on_scene'
                  ? `${agency} is on scene. Tap your report to see the progress.`
                  : `${agency} is on the way. Tap your report to track the response.`;
              })()}
            </Text>
          </View>
        ) : null}

        <View style={[styles.statsContainer, { paddingHorizontal: pagePad }]}>
          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
              <AlertTriangle size={16} color="#3b82f6" />
            </View>
            <Text style={[styles.statNumber, { color: theme.text }]}>{stats.pending}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>Active</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#78350f' : '#fffbeb' }]}>
              <Siren size={16} color="#f59e0b" />
            </View>
            <Text style={[styles.statNumber, { color: theme.text }]}>{stats.responding}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>Live</Text>
          </View>
          
          <View style={[styles.statCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#064e3b' : '#ecfdf5' }]}>
              <CheckCircle size={16} color="#10b981" />
            </View>
            <Text style={[styles.statNumber, { color: theme.text }]}>{stats.resolved}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>Done</Text>
          </View>
        </View>

        <View style={styles.quickActionsContainer}>
          <Text style={[styles.sectionTitle, { color: theme.subText, fontSize: 13, marginBottom: 12, paddingHorizontal: pagePad }]}>Quick Actions</Text>
          <View style={[styles.quickActionsGrid, { paddingHorizontal: pagePad }]}>
            <TouchableOpacity 
              style={[styles.actionCard, styles.actionCardPrimary, { backgroundColor: isDarkMode ? '#7f1d1d' : '#ef4444', shadowColor: isDarkMode ? '#000' : '#ef4444' }]} 
              onPress={() => router.push('/(tabs)/report')}
              activeOpacity={0.8}
            >
              <View style={styles.actionIconContainer}>
                <AlertTriangle size={24} color="#ffffff" />
              </View>
              <Text style={styles.actionTitlePrimary}>Emergency</Text>
              <Text style={styles.actionSubtitlePrimary}>Report Now</Text>
            </TouchableOpacity>

            <View style={styles.secondaryActionsContainer}>
              <TouchableOpacity
                style={[styles.actionCardSecondary, { backgroundColor: theme.cardBg }]}
                activeOpacity={0.7}
                onPress={() => router.push('/(tabs)/profile')}
              >
                <View style={[styles.actionIconSmall, { backgroundColor: isDarkMode ? '#1e3a8a' : '#eff6ff' }]}>
                  <CheckCircle size={18} color="#3b82f6" />
                </View>
                <Text style={[styles.actionTitleSecondary, { color: theme.text }]}>Profile</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.actionCardSecondary, { backgroundColor: theme.cardBg }]}
                activeOpacity={0.7}
                onPress={() => router.push('/(tabs)/report')}
              >
                <View style={[styles.actionIconSmall, { backgroundColor: isDarkMode ? '#064e3b' : '#ecfdf5' }]}>
                  <Phone size={18} color="#10b981" />
                </View>
                <Text style={[styles.actionTitleSecondary, { color: theme.text }]}>SOS</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={[styles.section, { paddingHorizontal: pagePad }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Responder hotlines</Text>
          </View>
          <ResponderHotlines
            responders={responders}
            cardBg={theme.cardBg}
            text={theme.text}
            muted={theme.subText}
            border={theme.border}
          />
        </View>

        <View style={[styles.section, { paddingHorizontal: pagePad }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent Reports</Text>
            <TouchableOpacity onPress={() => router.push('/history')}>
              <Text style={{ color: '#0b3b8c', fontWeight: '800', fontSize: 13 }}>See all</Text>
            </TouchableOpacity>
          </View>
          
          {recentIncidents.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: theme.cardBg }]}>
              <View style={[styles.emptyIconContainer, { backgroundColor: theme.iconBg }]}>
                <CheckCircle size={40} color="#94a3b8" />
              </View>
              <Text style={[styles.emptyStateTitle, { color: theme.text }]}>All Clear!</Text>
              <Text style={[styles.emptyStateText, { color: theme.subText }]}>You have no reported incidents.</Text>
            </View>
          ) : (
            recentIncidents.map((incident) => {
              const statusColor = getStatusColor(incident.status);
              return (
                <TouchableOpacity
                  key={incident.id}
                  style={[styles.incidentCard, { backgroundColor: theme.cardBg }]}
                  activeOpacity={0.85}
                  onPress={() => router.push(`/incident/${incident.id}`)}
                >
                  <View style={styles.incidentHeader}>
                    <Text style={[styles.incidentType, { color: theme.text }]}>{incident.incident_type}</Text>
                    <View style={[styles.incidentStatusBadge, { backgroundColor: `${statusColor}15` }]}>
                      {getStatusIcon(incident.status, statusColor)}
                      <Text style={[styles.incidentStatusText, { color: statusColor }]}>
                        {incident.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.incidentDescription, { color: theme.subText }]} numberOfLines={2}>
                    {incident.description}
                  </Text>
                  {agencyMeta(incident.assigned_agency) ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: agencyMeta(incident.assigned_agency)!.soft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: agencyMeta(incident.assigned_agency)!.color }} />
                        <Text style={{ color: agencyMeta(incident.assigned_agency)!.ink, fontWeight: '800', fontSize: 11 }}>{incident.assigned_agency}</Text>
                      </View>
                      <Text style={{ color: theme.subText, fontSize: 12, fontWeight: '700' }}>
                        {responderStatusLabel(incident.responder_status, incident.status)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.incidentFooter}>
                    <Text style={styles.incidentDate}>
                      {new Date(incident.created_at).toLocaleDateString(undefined, {
                        month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </Text>
                    <ChevronRight size={16} color="#94a3b8" />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
    backgroundColor: '#0b3b8c', // Matches login screen
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    overflow: 'hidden',
  },
  headerDecorativeCircle1: {
    position: 'absolute',
    top: -50,
    right: -20,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#ffffff',
    opacity: 0.1,
  },
  headerDecorativeCircle2: {
    position: 'absolute',
    top: 120,
    left: -80,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#ffffff',
    opacity: 0.05,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  headerContent: {
    paddingBottom: 20,
  },
  greeting: {
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 16,
    color: '#e2e8f0',
    marginTop: 6,
    fontWeight: '500',
    opacity: 0.9,
  },
  liveBanner: {
    marginBottom: 14,
    backgroundColor: '#f59e0b',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveBannerText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: '#091e42',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  statLabel: {
    marginTop: 2,
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700',
    textAlign: 'center',
  },
  quickActionsContainer: {
    marginTop: 24,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  actionCardPrimary: {
    backgroundColor: '#ef4444',
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitlePrimary: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  actionSubtitlePrimary: {
    color: '#ffffff',
    fontSize: 12,
    opacity: 0.9,
  },
  secondaryActionsContainer: {
    flex: 1,
    gap: 12,
  },
  actionCardSecondary: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  actionIconSmall: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  actionTitleSecondary: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  section: {
    marginTop: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyState: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 8,
  },
  emptyStateText: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
  },
  incidentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  firstIncidentCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#0b3b8c',
  },
  incidentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  incidentType: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#0f172a',
    flex: 1,
  },
  incidentStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  incidentStatusText: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  incidentDescription: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 16,
  },
  incidentFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12,
    gap: 6,
  },
  incidentDate: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
  }
});

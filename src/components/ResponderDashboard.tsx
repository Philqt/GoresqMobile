import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellRing, CheckCircle2, ChevronRight, Navigation, Phone, Radio, ShieldAlert, Siren } from 'lucide-react-native';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { supabase } from '@/utils/supabase';
import OsmMap from '@/components/OsmMap';
import ResponseTracker from '@/components/ResponseTracker';
import { advanceResponderStatus, agencyMeta, nextResponderAction, responderStatusLabel } from '@/utils/agency';
import { googleMapsNavigateUrl } from '@/utils/navigate';

const STATUS_RANK: Record<string, number> = { on_scene: 0, en_route: 1, accepted: 2, dispatched: 3 };

export default function ResponderDashboard() {
  const { userProfile, user } = useAuth();
  const { isDarkMode } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const agency = userProfile?.agency ?? null;
  const meta = agencyMeta(agency);

  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const theme = {
    bg: isDarkMode ? '#0b1220' : '#f4f6fa',
    card: isDarkMode ? '#152033' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    sub: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#24324a' : '#e5e9f0',
  };

  const load = useCallback(async () => {
    if (!agency) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('incidents')
      .select('*')
      .eq('assigned_agency', agency)
      .order('created_at', { ascending: false })
      .limit(100);
    setIncidents(data ?? []);
    setLoading(false);
  }, [agency]);

  useEffect(() => {
    load();
    if (!agency) return;
    const channel = supabase
      .channel(`responder-${agency}-${user?.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents', filter: `assigned_agency=eq.${agency}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [agency, load, user?.id]);

  const active = useMemo(
    () =>
      incidents
        .filter((item) => item.status !== 'resolved')
        .sort((a, b) => (STATUS_RANK[a.responder_status] ?? 4) - (STATUS_RANK[b.responder_status] ?? 4)),
    [incidents],
  );
  const mission = active.find((item) => item.responder_status && item.responder_status !== 'dispatched') ?? null;
  const incoming = active.filter((item) => !item.responder_status || item.responder_status === 'dispatched');
  const others = active.filter((item) => item !== mission && !incoming.includes(item));
  const resolvedToday = incidents.filter(
    (item) => item.status === 'resolved' && item.resolved_at && new Date(item.resolved_at).toDateString() === new Date().toDateString(),
  ).length;

  async function advance(incident: any) {
    const action = nextResponderAction(incident.responder_status, incident.status);
    if (!action) return;
    const go = async () => {
      setBusyId(incident.id);
      const result = await advanceResponderStatus(incident, user?.id);
      setBusyId(null);
      if (result.error) Alert.alert('Update failed', result.error);
      else load();
    };
    if (action.key === 'resolved') {
      Alert.alert('Close this case?', 'The resident and command center will see it as resolved.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Resolve', style: 'destructive', onPress: go },
      ]);
    } else {
      go();
    }
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const headerColor = meta?.deep ?? '#0b3b8c';

  if (!agency || !meta) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <ShieldAlert size={48} color="#f59e0b" />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>No agency on your account</Text>
        <Text style={[styles.emptyText, { color: theme.sub }]}>
          Ask the MDRRMO admin to set your agency (BFP, PNP or MDRRMO) so you can receive dispatches.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.hero, { backgroundColor: headerColor, height: 250 + insets.top }]}>
        <View style={[styles.glow, { backgroundColor: meta.color, top: -80, right: -60 }]} />
        <View style={[styles.glow, { backgroundColor: '#ffffff', opacity: 0.06, top: 120, left: -90 }]} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#ffffff" />}
      >
        <View style={styles.pad}>
          <View style={styles.heroTop}>
            <View style={styles.agencyPill}>
              <View style={[styles.agencyDot, { backgroundColor: meta.color }]} />
              <Text style={styles.agencyPillText}>{agency} RESPONDER</Text>
            </View>
            <View style={styles.dutyPill}>
              <View style={styles.dutyDot} />
              <Text style={styles.dutyText}>On duty</Text>
            </View>
          </View>
          <Text style={styles.heroName} numberOfLines={1}>
            {userProfile?.full_name || 'Responder'}
          </Text>
          <Text style={styles.heroSub}>{meta.name}</Text>

          <View style={styles.statsRow}>
            <Stat value={incoming.length} label="New dispatch" tone="#fde68a" />
            <Stat value={active.length} label="Active" tone="#bfdbfe" />
            <Stat value={resolvedToday} label="Resolved today" tone="#a7f3d0" />
          </View>
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={meta.color} />
        ) : (
          <View style={[styles.pad, { gap: 16, marginTop: 18 }]}>
            {incoming.length > 0 ? (
              <View style={{ gap: 12 }}>
                <SectionTitle icon={<BellRing size={16} color="#dc2626" />} title={`Incoming dispatch (${incoming.length})`} color={theme.text} />
                {incoming.map((incident) => (
                  <View key={incident.id} style={[styles.incomingCard, { backgroundColor: theme.card, borderColor: '#fca5a5' }]}>
                    <View style={styles.incomingStripe} />
                    <TouchableOpacity onPress={() => router.push(`/incident/${incident.id}` as Href)} activeOpacity={0.8}>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.cardTitle, { color: theme.text }]}>{incident.incident_type}</Text>
                        {incident.priority_level ? <PriorityChip level={incident.priority_level} /> : null}
                      </View>
                      <Text style={[styles.cardDesc, { color: theme.sub }]} numberOfLines={2}>
                        {incident.description}
                      </Text>
                      <Text style={[styles.cardTime, { color: theme.sub }]}>
                        Dispatched {timeAgo(incident.dispatched_at || incident.created_at)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: '#dc2626' }]}
                      onPress={() => advance(incident)}
                      disabled={busyId === incident.id}
                      activeOpacity={0.85}
                    >
                      {busyId === incident.id ? <ActivityIndicator color="#fff" /> : <Siren size={18} color="#fff" />}
                      <Text style={styles.primaryBtnText}>Accept dispatch</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            {mission ? (
              <View style={{ gap: 12 }}>
                <SectionTitle icon={<Radio size={16} color={meta.color} />} title="Current mission" color={theme.text} />
                <View style={[styles.missionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <TouchableOpacity onPress={() => router.push(`/incident/${mission.id}` as Href)} activeOpacity={0.85}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.missionType, { color: theme.text }]}>{mission.incident_type}</Text>
                        <Text style={{ color: meta.ink, fontWeight: '800', fontSize: 12, marginTop: 2 }}>
                          {responderStatusLabel(mission.responder_status, mission.status).toUpperCase()}
                        </Text>
                      </View>
                      {mission.priority_level ? <PriorityChip level={mission.priority_level} /> : null}
                    </View>
                    <Text style={[styles.cardDesc, { color: theme.sub, marginTop: 8 }]} numberOfLines={3}>
                      {mission.description}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ marginVertical: 14 }}>
                    <ResponseTracker incident={mission} isDarkMode={isDarkMode} />
                  </View>

                  {lat(mission) != null && lng(mission) != null ? (
                    <OsmMap latitude={Number(lat(mission))} longitude={Number(lng(mission))} isDarkMode={isDarkMode} />
                  ) : null}

                  <View style={styles.actionRow}>
                    {lat(mission) != null && lng(mission) != null ? (
                      <TouchableOpacity
                        style={[styles.ghostBtn, { borderColor: meta.color }]}
                        onPress={() => Linking.openURL(googleMapsNavigateUrl(Number(lat(mission)), Number(lng(mission))))}
                      >
                        <Navigation size={16} color={meta.color} />
                        <Text style={[styles.ghostBtnText, { color: meta.ink }]}>Navigate</Text>
                      </TouchableOpacity>
                    ) : null}
                    {mission.contact_number ? (
                      <TouchableOpacity
                        style={[styles.ghostBtn, { borderColor: meta.color }]}
                        onPress={() => Linking.openURL(`tel:${String(mission.contact_number).replace(/[^\d+]/g, '')}`)}
                      >
                        <Phone size={16} color={meta.color} />
                        <Text style={[styles.ghostBtnText, { color: meta.ink }]}>Call reporter</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {(() => {
                    const action = nextResponderAction(mission.responder_status, mission.status);
                    if (!action) return null;
                    return (
                      <TouchableOpacity
                        style={[styles.primaryBtn, { backgroundColor: action.key === 'resolved' ? '#059669' : meta.color }]}
                        onPress={() => advance(mission)}
                        disabled={busyId === mission.id}
                        activeOpacity={0.85}
                      >
                        {busyId === mission.id ? (
                          <ActivityIndicator color="#fff" />
                        ) : action.key === 'resolved' ? (
                          <CheckCircle2 size={18} color="#fff" />
                        ) : (
                          <Siren size={18} color="#fff" />
                        )}
                        <Text style={styles.primaryBtnText}>{action.label}</Text>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
              </View>
            ) : incoming.length === 0 ? (
              <View style={[styles.allClear, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={[styles.allClearIcon, { backgroundColor: meta.soft }]}>
                  <CheckCircle2 size={34} color={meta.color} />
                </View>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>Standing by</Text>
                <Text style={[styles.emptyText, { color: theme.sub }]}>
                  No active dispatch for {agency}. You will get a notification when command assigns one.
                </Text>
              </View>
            ) : null}

            {others.length > 0 ? (
              <View style={{ gap: 10 }}>
                <SectionTitle title={`Other active ${agency} cases`} color={theme.text} />
                {others.map((incident) => (
                  <TouchableOpacity
                    key={incident.id}
                    style={[styles.listRow, { backgroundColor: theme.card, borderColor: theme.border }]}
                    onPress={() => router.push(`/incident/${incident.id}` as Href)}
                  >
                    <View style={[styles.listDot, { backgroundColor: meta.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listTitle, { color: theme.text }]}>{incident.incident_type}</Text>
                      <Text style={{ color: theme.sub, fontSize: 12 }}>
                        {responderStatusLabel(incident.responder_status, incident.status)} · {timeAgo(incident.created_at)}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={theme.sub} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function lat(item: any) {
  return item.latitude ?? item.location_lat ?? null;
}
function lng(item: any) {
  return item.longitude ?? item.location_lng ?? null;
}

export function timeAgo(stamp?: string | null) {
  if (!stamp) return '';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(stamp).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(stamp).toLocaleDateString();
}

function Stat({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

function SectionTitle({ title, color, icon }: { title: string; color: string; icon?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {icon}
      <Text style={{ color, fontSize: 17, fontWeight: '800' }}>{title}</Text>
    </View>
  );
}

export function PriorityChip({ level }: { level: string }) {
  const tone =
    level === 'Critical'
      ? { bg: '#fde8e8', ink: '#b42318' }
      : level === 'High'
        ? { bg: '#fff1e6', ink: '#b54708' }
        : level === 'Moderate'
          ? { bg: '#fef7d6', ink: '#8a6100' }
          : { bg: '#eef2f6', ink: '#475467' };
  return (
    <View style={{ backgroundColor: tone.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}>
      <Text style={{ color: tone.ink, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 }}>{level.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  hero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  glow: { position: 'absolute', width: 260, height: 260, borderRadius: 130, opacity: 0.35 },
  pad: { paddingHorizontal: 20 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  agencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  agencyDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: '#fff' },
  agencyPillText: { color: '#fff', fontWeight: '800', fontSize: 11, letterSpacing: 1 },
  dutyPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ecfdf5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  dutyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10b981' },
  dutyText: { color: '#047857', fontWeight: '800', fontSize: 11 },
  heroName: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 14 },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 14, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  stat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  statValue: { color: '#fff', fontSize: 24, fontWeight: '800' },
  statLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  incomingCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    paddingLeft: 20,
    overflow: 'hidden',
    shadowColor: '#dc2626',
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  incomingStripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: '#dc2626' },
  cardTitle: { fontSize: 17, fontWeight: '800', flex: 1 },
  cardDesc: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  cardTime: { fontSize: 12, marginTop: 8, fontWeight: '600' },
  primaryBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  missionCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#091e42',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  missionType: { fontSize: 20, fontWeight: '800' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ghostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 11,
  },
  ghostBtnText: { fontWeight: '800', fontSize: 14 },
  allClear: { borderRadius: 22, borderWidth: 1, padding: 28, alignItems: 'center' },
  allClearIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 14 },
  emptyText: { fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  listDot: { width: 10, height: 10, borderRadius: 5 },
  listTitle: { fontSize: 15, fontWeight: '700' },
});

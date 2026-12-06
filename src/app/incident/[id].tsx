import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Image, Linking, Alert, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import * as ExpoLinking from 'expo-linking';
import { supabase } from '@/utils/supabase';
import { ArrowLeft, Clock, CheckCircle, Activity, Camera, Phone, Navigation, Siren, Send } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import OsmMap from '@/components/OsmMap';
import { useAuth } from '@/providers/AuthProvider';
import ResponderHotlines from '@/components/ResponderHotlines';
import { fetchActiveResponders, toTelUrl, type Responder } from '@/utils/responders';
import { fetchCaseNotes, type CaseNote } from '@/utils/case-notes';
import { googleMapsNavigateUrl, wazeNavigateUrl } from '@/utils/navigate';
import ResponseTracker from '@/components/ResponseTracker';
import { advanceResponderStatus, agencyMeta, nextResponderAction, responderStatusLabel } from '@/utils/agency';

export default function IncidentDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { isDarkMode } = useTheme();
  const { userProfile, user } = useAuth();
  const [fieldNote, setFieldNote] = useState('');
  
  const [incident, setIncident] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [responders, setResponders] = useState<Responder[]>([]);
  const [notes, setNotes] = useState<CaseNote[]>([]);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  useEffect(() => {
    async function fetchIncident() {
      const { data } = await supabase
        .from('incidents')
        .select('*')
        .eq('id', id)
        .single();
      
      if (data) setIncident(data);
      setLoading(false);
    }
    if (id) {
      fetchIncident();
      fetchCaseNotes(String(id)).then(setNotes);
    }
    fetchActiveResponders().then(({ data }) => setResponders(data));

    if (!id) return;
    const channel = supabase
      .channel(`incident-${id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
        filter: `id=eq.${id}`,
      }, (payload) => {
        if (payload.new) setIncident(payload.new);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'responders',
      }, () => {
        fetchActiveResponders().then(({ data }) => setResponders(data));
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'case_notes',
        filter: `incident_id=eq.${id}`,
      }, () => {
        fetchCaseNotes(String(id)).then(setNotes);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  const updateStatus = async (newStatus: string) => {
    setUpdating(true);
    const { error } = await supabase
      .from('incidents')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', id);
      
    if (!error) {
      setIncident({ ...incident, status: newStatus });
    }
    setUpdating(false);
  };

  const getStatusColor = (status: string) => {
    switch(status?.toLowerCase()) {
      case 'resolved': return '#10b981';
      case 'responding': return '#f59e0b';
      case 'verified': return '#3b82f6';
      default: return '#ef4444';
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color="#5b21b6" />
      </View>
    );
  }

  if (!incident) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.text }}>Incident not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
          <Text style={{ color: '#5b21b6', fontWeight: 'bold' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusColor = getStatusColor(incident.status);
  const latitude = incident.latitude ?? incident.location_lat;
  const longitude = incident.longitude ?? incident.location_lng;
  const canNavigate = latitude != null && longitude != null;
  const isHotline =
    incident.source === 'hotline' || incident.remarks === 'Incoming hotline call';

  const agencyInfo = agencyMeta(incident.assigned_agency);
  const isMyAgencyCase =
    userProfile?.role === 'responder' &&
    !!userProfile.agency &&
    incident.assigned_agency === userProfile.agency;
  const responderAction = isMyAgencyCase
    ? nextResponderAction(incident.responder_status, incident.status)
    : null;

  async function onAdvance() {
    const run = async () => {
      setUpdating(true);
      const result = await advanceResponderStatus(incident, user?.id);
      setUpdating(false);
      if (result.error) Alert.alert('Update failed', result.error);
      else if (result.next) setIncident(result.next);
    };
    if (responderAction?.key === 'resolved') {
      Alert.alert('Close this case?', 'The resident and command center will see it as resolved.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Resolve', style: 'destructive', onPress: run },
      ]);
    } else {
      run();
    }
  }

  async function postFieldNote() {
    const text = fieldNote.trim();
    if (!text) return;
    const { error } = await supabase.from('case_notes').insert({
      incident_id: incident.id,
      author_id: user?.id ?? null,
      note: `${userProfile?.agency ?? 'Responder'} field update: ${text}`,
    });
    if (error) {
      Alert.alert('Could not post', error.message);
      return;
    }
    setFieldNote('');
    fetchCaseNotes(String(incident.id)).then(setNotes);
  }

  async function openNav(url: string) {
    try {
      await ExpoLinking.openURL(url);
    } catch {
      Linking.openURL(url).catch(() => {});
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.headerBg }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={24} color="#ffffff" />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Incident Details</Text>
          <Text style={styles.headerSub}>ID: {incident.id.split('-')[0].toUpperCase()}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Status Card */}
        <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <View style={styles.statusRow}>
            <View>
              <Text style={[styles.typeText, { color: theme.text }]}>{incident.incident_type || 'General Emergency'}</Text>
              {isHotline ? (
                <Text style={{ color: '#0b3b8c', fontSize: 11, fontWeight: '800', marginBottom: 4 }}>HOTLINE CALL</Text>
              ) : null}
              <View style={styles.timeRow}>
                <Clock size={14} color={theme.subText} />
                <Text style={[styles.timeText, { color: theme.subText }]}>
                  {new Date(incident.created_at).toLocaleString()}
                </Text>
              </View>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>{incident.status.toUpperCase()}</Text>
            </View>
          </View>

          <Text style={[styles.description, { color: theme.text }]}>
            {incident.description || 'No description provided.'}
          </Text>
        </View>

        {/* Location Map */}
        {agencyInfo ? (
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: agencyInfo.color, borderWidth: 1.5, overflow: 'hidden' }]}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: agencyInfo.color }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.subText, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>RESPONDING AGENCY</Text>
                <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800', marginTop: 2 }}>{incident.assigned_agency}</Text>
                <Text style={{ color: theme.subText, fontSize: 12 }}>{agencyInfo.name}</Text>
              </View>
              <View style={{ backgroundColor: agencyInfo.soft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}>
                <Text style={{ color: agencyInfo.ink, fontWeight: '800', fontSize: 12 }}>
                  {responderStatusLabel(incident.responder_status, incident.status)}
                </Text>
              </View>
            </View>
            <ResponseTracker incident={incident} isDarkMode={isDarkMode} />
            {userProfile?.role === 'resident' && incident.status !== 'resolved' ? (
              <Text style={{ color: theme.subText, fontSize: 13, marginTop: 12, lineHeight: 18 }}>
                This updates live as the {incident.assigned_agency} team moves. Stay where you reported if it is safe.
              </Text>
            ) : null}
          </View>
        ) : incident.status === 'responding' ? (
          <View style={[styles.card, { backgroundColor: '#fffbeb', borderColor: '#fde68a' }]}>
            <Text style={[styles.sectionTitle, { color: '#92400e' }]}>Responders are on the way</Text>
            <Text style={{ color: '#92400e', fontSize: 14, lineHeight: 20 }}>
              Status updated live from the MDRRMO command center. Tap a hotline to call.
            </Text>
          </View>
        ) : null}

        {isMyAgencyCase && responderAction ? (
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Responder action</Text>
            <TouchableOpacity
              style={[styles.actionBtn, { marginBottom: 0, backgroundColor: responderAction.key === 'resolved' ? '#059669' : agencyInfo?.color ?? '#0b3b8c', opacity: updating ? 0.7 : 1 }]}
              onPress={onAdvance}
              disabled={updating}
            >
              {responderAction.key === 'resolved' ? <CheckCircle size={20} color="#ffffff" /> : <Siren size={20} color="#ffffff" />}
              <Text style={styles.actionBtnText}>{updating ? 'Updating...' : responderAction.label}</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TextInput
                value={fieldNote}
                onChangeText={setFieldNote}
                placeholder="Field update, e.g. 2 patients, need backup"
                placeholderTextColor={theme.subText}
                style={{ flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: theme.text, backgroundColor: theme.bg }}
              />
              <TouchableOpacity
                onPress={postFieldNote}
                style={{ backgroundColor: '#0b3b8c', borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' }}
              >
                <Send size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {(() => {
          const assigned = responders.find((item) => item.id === incident.assigned_responder_id);
          if (!assigned) return null;
          return (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
              onPress={() => Linking.openURL(toTelUrl(assigned.phone_number))}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Assigned unit</Text>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>{assigned.full_name}</Text>
              <Text style={{ color: '#0b3b8c', fontWeight: '700', marginTop: 4 }}>{assigned.unit}</Text>
              {assigned.quick_info ? (
                <Text style={{ color: theme.subText, marginTop: 6 }}>{assigned.quick_info}</Text>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
                <Phone size={16} color="#0b3b8c" />
                <Text style={{ color: '#0b3b8c', fontWeight: '800' }}>{assigned.phone_number}</Text>
              </View>
            </TouchableOpacity>
          );
        })()}

        <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Case notes</Text>
          {notes.length === 0 ? (
            <Text style={{ color: theme.subText }}>No updates from command center yet.</Text>
          ) : (
            notes.map((item) => (
              <View key={item.id} style={{ marginBottom: 12 }}>
                <Text style={{ color: theme.text, lineHeight: 20 }}>{item.note}</Text>
                <Text style={{ color: theme.subText, fontSize: 12, marginTop: 4 }}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
            ))
          )}
        </View>

        {(incident.latitude || incident.location_lat) && (incident.longitude || incident.location_lng) ? (
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Location</Text>
            <OsmMap
              latitude={incident.latitude ?? incident.location_lat}
              longitude={incident.longitude ?? incident.location_lng}
              isDarkMode={isDarkMode}
            />
            {canNavigate ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                <TouchableOpacity
                  style={styles.navBtn}
                  onPress={() => openNav(googleMapsNavigateUrl(Number(latitude), Number(longitude)))}
                >
                  <Navigation size={16} color="#ffffff" />
                  <Text style={styles.navBtnText}>Google Maps</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.navBtnAlt}
                  onPress={() => openNav(wazeNavigateUrl(Number(latitude), Number(longitude)))}
                >
                  <Text style={styles.navBtnAltText}>Waze</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Responder hotlines</Text>
          <ResponderHotlines
            responders={responders}
            cardBg={theme.bg}
            text={theme.text}
            muted={theme.subText}
            border={theme.border}
          />
        </View>

        {/* Attached Photo */}
        {incident.photo_url || incident.image_url ? (
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Attached Photo</Text>
            <Image 
              source={{ uri: incident.photo_url || incident.image_url }} 
              style={styles.attachedImage} 
              resizeMode="cover" 
            />
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, alignItems: 'center', paddingVertical: 30 }]}>
             <Camera size={32} color={theme.subText} style={{ opacity: 0.5, marginBottom: 10 }} />
             <Text style={{ color: theme.subText, fontSize: 14 }}>No photo attached</Text>
          </View>
        )}

        {/* Admin Actions */}
        {userProfile?.role === 'admin' && (
          <View style={styles.actionsContainer}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>Admin Actions</Text>
            
            <TouchableOpacity 
              style={[styles.actionBtn, { backgroundColor: '#f59e0b', opacity: updating ? 0.7 : 1 }]}
              onPress={() => updateStatus('responding')}
              disabled={updating || incident.status === 'responding'}
            >
              <Activity size={20} color="#ffffff" />
              <Text style={styles.actionBtnText}>Mark as Responding</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionBtn, { backgroundColor: '#10b981', opacity: updating ? 0.7 : 1 }]}
              onPress={() => updateStatus('resolved')}
              disabled={updating || incident.status === 'resolved'}
            >
              <CheckCircle size={20} color="#ffffff" />
              <Text style={styles.actionBtnText}>Mark as Resolved</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: 60, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  headerTextWrap: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2, fontFamily: 'monospace' },
  scrollContent: { padding: 20, gap: 16, paddingBottom: 40 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, shadowColor: '#091e42', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  typeText: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 12, fontWeight: '500' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  description: { fontSize: 15, lineHeight: 22 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  attachedImage: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#e2e8f0' },
  actionsContainer: { marginTop: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 12, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 3, gap: 10 },
  actionBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0b3b8c', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  navBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  navBtnAlt: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#0b3b8c' },
  navBtnAltText: { color: '#0b3b8c', fontSize: 14, fontWeight: '800' },
});

import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  Vibration,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Ambulance, Camera, Flame, ImagePlus, MapPin, Phone, Shield, Waves } from 'lucide-react-native';
import { submitIncidentWithQueue } from '@/utils/offline-queue';
import { uploadIncidentPhoto } from '@/utils/incident-photo';
import { fetchActiveResponders, type Responder } from '@/utils/responders';
import { coverageCheck, fetchSystemSettings, type SystemSettings } from '@/utils/settings';
import { supabase } from '@/utils/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import OsmMap from '@/components/OsmMap';
import ResponderHotlines from '@/components/ResponderHotlines';

const HOLD_MS = 2000;
const RING_STROKE = 8;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const CATEGORIES = [
  { id: 'Medical', title: 'Medical', subtitle: 'Ambulance', Icon: Ambulance, color: '#E53E3E' },
  { id: 'Fire', title: 'Fire', subtitle: 'Emergency', Icon: Flame, color: '#DD6B20' },
  { id: 'Police', title: 'Police', subtitle: 'Security', Icon: Shield, color: '#0b3b8c' },
  { id: 'Rescue', title: 'Rescue', subtitle: 'Disaster', Icon: Waves, color: '#2B6CB0' },
] as const;

type CategoryId = (typeof CATEGORIES)[number]['id'];

export default function SosEmergencyScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const ringSize = Math.min(196, Math.max(148, Math.round(windowWidth * 0.44)));
  const ringRadius = (ringSize - RING_STROKE) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const buttonSize = ringSize - 20;
  const { user, userProfile } = useAuth();
  const { isDarkMode } = useTheme();
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [placeLabel, setPlaceLabel] = useState('Detecting nearest landmark...');
  const [holding, setHolding] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [sent, setSent] = useState(false);
  const [incidentId, setIncidentId] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [responders, setResponders] = useState<Responder[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [gpsReady, setGpsReady] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapticTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const progress = useSharedValue(0);
  const pulse = useSharedValue(1);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    card: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    muted: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#e2e8f0',
    chip: isDarkMode ? '#334155' : '#f1f5f9',
  };

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1.06, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    detectLocation();
    fetchActiveResponders().then(({ data }) => setResponders(data));
    fetchSystemSettings().then(setSettings);

    const settingsChannel = supabase
      .channel('resident-settings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'system_settings',
      }, () => {
        fetchSystemSettings().then(setSettings);
      })
      .subscribe();

    return () => { supabase.removeChannel(settingsChannel); };
  }, []);

  function resetSos() {
    setSent(false);
    setIncidentId(null);
    setLiveStatus(null);
    setCategory(null);
    setPhoto(null);
    setPhotoBase64(null);
    setError(null);
    setDispatching(false);
    progress.value = 0;
  }

  useEffect(() => {
    if (!incidentId) return;

    const channel = supabase
      .channel(`sos-${incidentId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'incidents',
        filter: `id=eq.${incidentId}`,
      }, (payload) => {
        const status = (payload.new as { status?: string } | null)?.status;
        if (!status) return;
        setLiveStatus(status);
        if (status === 'resolved') {
          resetSos();
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [incidentId]);

  async function pickPhoto(fromCamera: boolean) {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(fromCamera ? 'Camera permission needed' : 'Photo library permission needed');
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, base64: true })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.7,
          base64: true,
        });

    if (!result.canceled) {
      setPhoto(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 || null);
      setError(null);
    }
  }

  async function detectLocation() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPlaceLabel('Location permission needed');
        setGpsReady(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(loc);
      setGpsReady(true);
      const places = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      const place = places[0];
      if (place) {
        const line = [place.street || place.name, place.district, place.city || place.subregion]
          .filter(Boolean)
          .join(', ');
        setPlaceLabel(line || 'M\'lang, North Cotabato');
      } else {
        setPlaceLabel('M\'lang, North Cotabato');
      }
    } catch {
      setGpsReady(false);
      setPlaceLabel('Location unavailable');
    }
  }

  function clearHold() {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (hapticTimer.current) clearInterval(hapticTimer.current);
    holdTimer.current = null;
    hapticTimer.current = null;
    setHolding(false);
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 160 });
  }

  function startHold() {
    if (!category || dispatching || sent) return;
    if (settings) {
      const check = coverageCheck(
        gpsReady ? location?.coords.latitude ?? null : null,
        gpsReady ? location?.coords.longitude ?? null : null,
        settings,
      );
      if (!check.ok) {
        setError(check.message);
        return;
      }
    }
    setError(null);
    setHolding(true);
    Vibration.vibrate(30);
    hapticTimer.current = setInterval(() => Vibration.vibrate(18), 220);
    progress.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(dispatchSos)();
    });
  }

  async function dispatchSos() {
    clearHold();
    if (!user || !category) return;
    setDispatching(true);
    Vibration.vibrate([0, 80, 40, 80]);

    const lat = gpsReady ? location?.coords.latitude ?? null : null;
    const lng = gpsReady ? location?.coords.longitude ?? null : null;
    if (settings) {
      const check = coverageCheck(lat, lng, settings);
      if (!check.ok) {
        setDispatching(false);
        setError(check.message);
        return;
      }
    }
    const description = `SOS ${category} alert. Auto-location: ${placeLabel}. Coords: ${lat ?? 'n/a'}, ${lng ?? 'n/a'}.`;

    let photoUrl: string | null = null;
    if (photoBase64) {
      try {
        photoUrl = await uploadIncidentPhoto(user.id, photoBase64);
      } catch {
        photoUrl = null;
      }
    }

    const { data, error: submitError, queued } = await submitIncidentWithQueue({
      incident_type: category,
      description,
      lat,
      lng,
      photo_url: photoUrl,
      photoBase64,
      reported_by: user.id,
    });

    if (queued) {
      setLiveStatus('queued');
      setDispatching(false);
      setSent(true);
      return;
    }

    if (submitError) {
      setDispatching(false);
      setError(submitError.message);
      const smsBody = encodeURIComponent(
        `GORESQ SOS ${category}\n${placeLabel}\n${lat},${lng}\nUser: ${user.id}`,
      );
      Linking.openURL(`sms:?body=${smsBody}`).catch(() => {});
      return;
    }

    setIncidentId(data?.id ?? null);
    setLiveStatus(data?.status ?? 'pending');
    setDispatching(false);
    setSent(true);
  }

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: ringCircumference * (1 - progress.value),
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  if (sent) {
    const responding = liveStatus === 'responding';
    const queued = liveStatus === 'queued';
    return (
      <View style={[styles.root, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <View style={styles.mapFill}>
          {location ? (
            <OsmMap
              latitude={location.coords.latitude}
              longitude={location.coords.longitude}
              isDarkMode={isDarkMode}
            />
          ) : null}
        </View>
        <ScrollView
          style={[
            styles.etaCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              maxHeight: Math.round(windowWidth > 400 ? 420 : 360),
            },
          ]}
          contentContainerStyle={{ paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.dispatchBadge, responding && { color: '#f59e0b' }, queued && { color: '#3b82f6' }]}>
            {queued ? 'SAVED OFFLINE' : responding ? 'RESPONDING NOW' : 'HELP DISPATCHED'}
          </Text>
          <Text style={[styles.etaTitle, { color: theme.text }]}>
            {queued
              ? 'SOS stored on this phone'
              : responding
                ? 'Responders are on the way'
                : 'Command center notified'}
          </Text>
          <Text style={[styles.etaSub, { color: theme.muted }]}>
            {category} SOS sent from {placeLabel}
          </Text>
          <Text style={[styles.etaSub, { color: theme.muted, marginTop: 8 }]}>
            Stay safe. Keep your phone on. When this case is resolved, you can send a new SOS automatically.
          </Text>
          <View style={{ marginTop: 16 }}>
            <ResponderHotlines
              responders={responders}
              cardBg={theme.bg}
              text={theme.text}
              muted={theme.muted}
              border={theme.border}
            />
          </View>
          {responders.length === 0 ? (
            <Pressable style={styles.callBtn} onPress={() => Linking.openURL('tel:911')}>
              <Phone size={18} color="#ffffff" />
              <Text style={styles.callBtnText}>Call Emergency Hotline</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.newSosBtn} onPress={resetSos}>
            <Text style={styles.newSosBtnText}>Send another SOS</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.bg }]}
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingBottom: 24,
        paddingHorizontal: Math.max(16, Math.min(28, windowWidth * 0.05)),
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.kicker, { color: '#E53E3E' }]}>EMERGENCY</Text>
      <Text style={[styles.title, { color: theme.text }]}>Hold to send SOS</Text>
      <Text style={[styles.subtitle, { color: theme.muted }]}>
        Choose a category, then press and hold for 2 seconds. Coverage is {settings?.coverage_name || 'North Cotabato'} only.
      </Text>

      <View style={[styles.locationChip, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <MapPin size={16} color="#0b3b8c" />
        <Text style={[styles.locationText, { color: theme.text }]} numberOfLines={2}>
          {placeLabel}
        </Text>
      </View>
      {settings ? (
        <Text style={[styles.helper, { color: theme.muted, marginTop: 6 }]}>
          Radius {settings.radius_km} km from {settings.hq_name}
        </Text>
      ) : null}

      <View style={[styles.sosWrap, { height: ringSize + 28 }]}>
        <Animated.View
          style={[
            styles.pulseHalo,
            pulseStyle,
            { width: ringSize + 14, height: ringSize + 14, borderRadius: (ringSize + 14) / 2 },
          ]}
        />
        <Pressable
          onPressIn={startHold}
          onPressOut={clearHold}
          disabled={!category || dispatching}
          style={[
            styles.sosCore,
            { width: buttonSize, height: buttonSize, borderRadius: buttonSize / 2 },
            (!category || dispatching) && styles.sosDisabled,
          ]}
        >
          <Svg width={ringSize} height={ringSize} style={styles.ring}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              stroke={isDarkMode ? '#334155' : '#fecaca'}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <AnimatedCircle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              stroke="#ffffff"
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${ringCircumference} ${ringCircumference}`}
              strokeLinecap="round"
              rotation="-90"
              origin={`${ringSize / 2}, ${ringSize / 2}`}
              animatedProps={animatedProps}
            />
          </Svg>
          {dispatching ? (
            <ActivityIndicator color="#ffffff" size="large" />
          ) : (
            <>
              <Text style={styles.sosLabel}>{holding ? 'SENDING' : 'SOS'}</Text>
              <Text style={styles.sosHint}>{holding ? 'Keep holding' : 'Hold 2 seconds'}</Text>
            </>
          )}
        </Pressable>
      </View>

      <View style={styles.grid}>
        {CATEGORIES.map((item) => {
          const selected = category === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setCategory(item.id)}
              style={[
                styles.category,
                { backgroundColor: theme.card, borderColor: selected ? item.color : theme.border },
                selected && { backgroundColor: `${item.color}12` },
              ]}
            >
              <View style={[styles.categoryIcon, { backgroundColor: `${item.color}18` }]}>
                <item.Icon size={22} color={item.color} />
              </View>
              <Text style={[styles.categoryTitle, { color: theme.text }]}>{item.title}</Text>
              <Text style={[styles.categorySub, { color: theme.muted }]}>{item.subtitle}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.infoTitle, { color: theme.text }]}>Attach photo (optional)</Text>
        <Text style={[styles.infoLine, { color: theme.muted }]}>
          Scene photo helps MDRRMO respond faster.
        </Text>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photoPreview} />
        ) : null}
        <View style={styles.photoRow}>
          <Pressable style={styles.photoBtn} onPress={() => pickPhoto(true)}>
            <Camera size={16} color="#ffffff" />
            <Text style={styles.photoBtnText}>Camera</Text>
          </Pressable>
          <Pressable
            style={[styles.photoBtn, { backgroundColor: '#0b3b8c' }]}
            onPress={() => pickPhoto(false)}
          >
            <ImagePlus size={16} color="#ffffff" />
            <Text style={styles.photoBtnText}>Gallery</Text>
          </Pressable>
          {photo ? (
            <Pressable
              style={[styles.photoBtn, { backgroundColor: theme.chip }]}
              onPress={() => {
                setPhoto(null);
                setPhotoBase64(null);
              }}
            >
              <Text style={[styles.photoBtnText, { color: theme.text }]}>Remove</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.infoTitle, { color: theme.text }]}>Your info on this SOS</Text>
        <Text style={[styles.infoLine, { color: theme.muted }]}>
          {userProfile?.full_name || 'Resident'} · {userProfile?.phone_number || 'No phone on file'}
        </Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!category ? (
        <Text style={[styles.helper, { color: theme.muted }]}>Select a category to unlock SOS</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.6, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  locationChip: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locationText: { flex: 1, fontSize: 13, fontWeight: '600' },
  sosWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 16 },
  pulseHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(229,62,62,0.14)',
  },
  sosCore: {
    backgroundColor: '#E53E3E',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E53E3E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  sosDisabled: { opacity: 0.45 },
  ring: { position: 'absolute' },
  sosLabel: { color: '#ffffff', fontSize: 36, fontWeight: '900', letterSpacing: 2 },
  sosHint: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700', marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  category: {
    width: '47%',
    flexGrow: 1,
    minHeight: 88,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
  },
  categoryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  categoryTitle: { fontSize: 15, fontWeight: '800' },
  categorySub: { fontSize: 12, marginTop: 2 },
  infoCard: { marginTop: 14, borderRadius: 16, borderWidth: 1, padding: 14 },
  infoTitle: { fontSize: 13, fontWeight: '800' },
  infoLine: { fontSize: 13, marginTop: 4 },
  photoPreview: { width: '100%', height: 160, borderRadius: 12, marginTop: 12, backgroundColor: '#e2e8f0' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  photoBtn: {
    backgroundColor: '#E53E3E',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  helper: { textAlign: 'center', marginTop: 10, fontSize: 12, fontWeight: '600' },
  error: { color: '#E53E3E', textAlign: 'center', marginTop: 10, fontSize: 13 },
  mapFill: { flex: 1 },
  etaCard: {
    margin: 16,
    marginBottom: 24,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  dispatchBadge: {
    color: '#10b981',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  etaTitle: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  etaSub: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  callBtn: {
    marginTop: 16,
    backgroundColor: '#0b3b8c',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  callBtnText: { color: '#ffffff', fontWeight: '800' },
  newSosBtn: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#0b3b8c',
    paddingVertical: 14,
    alignItems: 'center',
  },
  newSosBtnText: { color: '#0b3b8c', fontWeight: '800' },
});

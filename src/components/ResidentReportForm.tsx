import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { supabase } from '@/utils/supabase';
import { submitIncidentWithQueue } from '@/utils/offline-queue';
import { coverageCheck, fetchSystemSettings, type SystemSettings } from '@/utils/settings';
import { decode } from 'base64-arraybuffer';
import { useTheme } from '@/providers/ThemeProvider';
import { MapPin } from 'lucide-react-native';
import OsmMap from '@/components/OsmMap';

export default function ReportScreen() {
  const [incidentType, setIncidentType] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  
  const { isDarkMode } = useTheme();

  useEffect(() => {
    fetchSystemSettings().then(setSettings);
  }, []);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#e2e8f0',
    inputBg: isDarkMode ? '#0f172a' : '#f8fafc',
    pillBg: isDarkMode ? '#334155' : '#f1f5f9',
    pillText: isDarkMode ? '#cbd5e1' : '#475569',
  };

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
      base64: true,
    });

    if (!result.canceled) {
      setPhoto(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 || null);
    }
  };

  const getLocation = async () => {
    setLocationLoading(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Permission to access location was denied');
        setLocationLoading(false);
        return;
      }

      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Location request timed out')), 5000)
      );

      const locationPromise = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest });
      
      let loc = await Promise.race([locationPromise, timeoutPromise]) as Location.LocationObject;
      setLocation(loc);
    } catch (error) {
      console.log('Location error:', error);
      Alert.alert('Location needed', 'Turn on GPS to confirm you are in North Cotabato.');
    } finally {
      setLocationLoading(false);
    }
  };

  const submitReport = async () => {
    if (!incidentType || !description) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    const lat = location?.coords.latitude ?? null;
    const lng = location?.coords.longitude ?? null;
    if (settings) {
      const check = coverageCheck(lat, lng, settings);
      if (!check.ok) {
        Alert.alert('Outside coverage', check.message);
        return;
      }
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        Alert.alert('Error', 'You must be logged in to report an incident');
        return;
      }

      let photoUrl = null;
      if (photoBase64) {
        const fileName = `${Date.now()}.jpg`;
        const filePath = `${user.id}/${fileName}`;
        
        const { error: uploadError } = await supabase.storage
          .from('incident_photos')
          .upload(filePath, decode(photoBase64), {
            contentType: 'image/jpeg',
          });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from('incident_photos')
          .getPublicUrl(filePath);

        photoUrl = publicUrlData.publicUrl;
      }

      const { error, queued } = await submitIncidentWithQueue({
        incident_type: incidentType.trim(),
        description,
        lat: location?.coords.latitude ?? null,
        lng: location?.coords.longitude ?? null,
        photo_url: photoUrl,
        photoBase64,
        reported_by: user.id,
      });

      if (error) throw error;

      Alert.alert(
        queued ? 'Saved offline' : 'Success',
        queued
          ? 'No signal. This report will send automatically when you are back online.'
          : 'Incident reported successfully',
      );
      setIncidentType('');
      setDescription('');
      setPhoto(null);
      setPhotoBase64(null);
      setLocation(null);
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]} keyboardShouldPersistTaps="handled">
      <View style={[styles.headerBackground, { backgroundColor: theme.headerBg }]}>
        <View style={styles.headerDecorativeCircle1} />
        <View style={styles.headerDecorativeCircle2} />
      </View>
      
      <View style={{ padding: 24 }}>
        <Text style={[styles.title, { color: theme.text }]}>Report an Incident</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Provide details to notify MDRRMO M'lang responders immediately.</Text>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Incident Type *</Text>
          <View style={styles.chipContainer}>
            {['Fire', 'Medical', 'Flood', 'Accident', 'Crime', 'Others'].map((type) => (
              <TouchableOpacity 
                key={type}
                style={[
                  styles.chip, 
                  { backgroundColor: theme.pillBg, borderColor: theme.border },
                  incidentType === type || (type === 'Others' && !['Fire', 'Medical', 'Flood', 'Accident', 'Crime', ''].includes(incidentType)) 
                    ? styles.chipSelected 
                    : null
                ]}
                onPress={() => setIncidentType(type === 'Others' ? ' ' : type)}
              >
                <Text style={[
                  styles.chipText,
                  { color: theme.pillText },
                  incidentType === type || (type === 'Others' && !['Fire', 'Medical', 'Flood', 'Accident', 'Crime', ''].includes(incidentType)) 
                    ? styles.chipTextSelected 
                    : null
                ]}>{type}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {!['Fire', 'Medical', 'Flood', 'Accident', 'Crime', ''].includes(incidentType) && (
            <TextInput 
              style={[styles.input, { marginTop: 12, backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]} 
              placeholder="Please specify incident type..."
              placeholderTextColor={theme.subText}
              value={incidentType.trim() === '' ? '' : incidentType}
              onChangeText={setIncidentType}
              autoFocus
            />
          )}
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Description *</Text>
          <TextInput 
            style={[styles.input, styles.textArea, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]} 
            placeholder="Describe what happened..."
            placeholderTextColor={theme.subText}
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Location</Text>
          <TouchableOpacity 
            style={[styles.secondaryButton, { backgroundColor: theme.inputBg, borderColor: theme.border }, locationLoading && styles.disabledButton]} 
            onPress={getLocation}
            disabled={locationLoading}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
              {locationLoading ? 'Fetching Location...' : (location ? 'Update Location' : 'Get Current Location')}
            </Text>
          </TouchableOpacity>
          {location && (
            <View style={{ marginTop: 12 }}>
              <View style={[styles.locationCard, { backgroundColor: theme.cardBg, borderColor: theme.border, marginBottom: 8 }]}>
                <MapPin size={16} color="#3b82f6" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.locationCardTitle, { color: theme.text }]}>Location Acquired ✓</Text>
                  <Text style={[styles.locationCardCoords, { color: theme.subText }]}>
                    {location.coords.latitude.toFixed(5)}, {location.coords.longitude.toFixed(5)}
                  </Text>
                </View>
              </View>
              <OsmMap
                latitude={location.coords.latitude}
                longitude={location.coords.longitude}
                isDarkMode={isDarkMode}
              />
            </View>
          )}
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Attach Photo (Optional)</Text>
          {photo ? (
            <Image source={{ uri: photo }} style={[styles.imagePreview, { borderColor: theme.border }]} />
          ) : (
            <TouchableOpacity style={[styles.secondaryButton, { backgroundColor: theme.inputBg, borderColor: theme.border }]} onPress={pickImage}>
              <Text style={[styles.secondaryButtonText, { color: theme.text }]}>Pick an Image</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity 
          style={[styles.primaryButton, loading && styles.disabledButton]} 
          onPress={submitReport}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.primaryButtonText}>Submit Report</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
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
    top: 80,
    left: -80,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#ffffff',
    opacity: 0.05,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    marginTop: 20,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  primaryButton: {
    backgroundColor: '#0b3b8c',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  disabledButton: {
    backgroundColor: '#93c5fd',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontWeight: '500',
  },
  locationCard: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  locationCardCoords: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipSelected: {
    backgroundColor: '#0b3b8c',
    borderColor: '#0b3b8c',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  }
});

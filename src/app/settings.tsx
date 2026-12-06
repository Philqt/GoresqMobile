import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { useRouter } from 'expo-router';
import { ArrowLeft, Fingerprint, MapPin, Moon } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

export default function SettingsScreen() {
  const router = useRouter();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const { isBiometricEnabled, isBiometricAvailable, enableBiometric, disableBiometric, user } = useAuth();
  const [locationEnabled, setLocationEnabled] = useState(true);

  const handleBiometricToggle = async (value: boolean) => {
    if (value) {
      if (!isBiometricAvailable) {
        Alert.alert(
          '⚙️ Setup Required',
          'Your device has no fingerprints or Face ID enrolled yet.\n\nTo enable this feature:\n1. Go to your phone\'s Settings\n2. Open "Security" or "Biometrics"\n3. Enroll your fingerprint or Face ID\n4. Come back here to enable this toggle!',
          [{ text: 'Got It', style: 'default' }]
        );
        return;
      }
      // Credentials were already saved when user last logged in
      await enableBiometric(user?.email ?? '', '');
      Alert.alert(
        '✅ Biometric Login Enabled',
        'Next time you open the app, just use your fingerprint or Face ID to log in instantly!'
      );
    } else {
      await disableBiometric();
      Alert.alert('Disabled', 'Biometric login has been turned off.');
    }
  };

  // Dynamic Theme Colors
  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    iconBg: isDarkMode ? '#334155' : '#f3f4f6',
    border: isDarkMode ? '#334155' : '#f1f5f9',
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.headerBackground, { backgroundColor: theme.headerBg }]}>
        <View style={styles.headerDecorativeCircle1} />
        <View style={styles.headerDecorativeCircle2} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
            <ArrowLeft size={22} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <Text style={[styles.sectionTitle, { color: theme.subText }]}>App Preferences</Text>
          <View style={[styles.settingCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.settingRow}>
              <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
                <Moon size={20} color={isDarkMode ? '#60a5fa' : "#4b5563"} />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Dark Mode</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>Toggle dark theme</Text>
              </View>
              <Switch
                value={isDarkMode}
                onValueChange={toggleDarkMode}
                trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
                thumbColor="#ffffff"
              />
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 24, color: theme.subText }]}>Privacy & Security</Text>
          <View style={[styles.settingCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.settingRow}>
              <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#1e3a8a' : '#eff6ff' }]}>
                <MapPin size={20} color="#3b82f6" />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Location Services</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>Required for accurate reporting</Text>
              </View>
              <Switch
                value={locationEnabled}
                onValueChange={setLocationEnabled}
                trackColor={{ false: '#cbd5e1', true: '#0b3b8c' }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: theme.border }]}>
              <View style={[styles.iconWrapper, { backgroundColor: isDarkMode ? '#4a044e' : '#fdf4ff' }]}>
                <Fingerprint size={20} color="#c026d3" />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Biometric Login</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>
                  {isBiometricAvailable ? 'Use Fingerprint or Face ID' : 'Tap to setup in device settings'}
                </Text>
              </View>
              <Switch
                value={isBiometricEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ false: '#cbd5e1', true: '#9333ea' }}
                thumbColor="#ffffff"
              />
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 24, color: theme.subText }]}>About</Text>
          <View style={[styles.settingCard, { backgroundColor: theme.cardBg }]}>
          </View>

          <Text style={styles.versionText}>GORESQ M'LANG v1.0.0</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerBackground: { position: 'absolute', top: 0, left: 0, right: 0, height: 180, backgroundColor: '#0b3b8c', borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
  headerDecorativeCircle1: { position: 'absolute', top: -50, right: -20, width: 200, height: 200, borderRadius: 100, backgroundColor: '#ffffff', opacity: 0.1 },
  headerDecorativeCircle2: { position: 'absolute', top: 80, left: -60, width: 150, height: 150, borderRadius: 75, backgroundColor: '#ffffff', opacity: 0.05 },
  scrollContent: { paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  content: { paddingHorizontal: 20, marginTop: 40 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#64748b', marginBottom: 10, marginLeft: 8, textTransform: 'uppercase', letterSpacing: 1.2 },
  settingCard: { backgroundColor: '#ffffff', borderRadius: 20, shadowColor: '#091e42', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  settingRow: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  borderTop: { borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  iconWrapper: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  settingTextContent: { flex: 1, paddingRight: 12 },
  settingTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  settingDescription: { fontSize: 13, color: '#64748b' },
  versionText: { textAlign: 'center', color: '#94a3b8', fontSize: 12, marginTop: 32, fontWeight: '600', letterSpacing: 1 },
});

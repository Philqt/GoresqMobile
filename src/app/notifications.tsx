import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ArrowLeft, BellRing, MessageSquare, AlertTriangle } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';

export default function NotificationsScreen() {
  const router = useRouter();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const { isDarkMode } = useTheme();

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#f1f5f9',
    iconBg: isDarkMode ? '#334155' : '#eff6ff',
    iconColor: isDarkMode ? '#60a5fa' : '#0b3b8c',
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
          <Text style={styles.headerTitle}>Notifications</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <Text style={[styles.sectionTitle, { color: theme.subText }]}>Alert Preferences</Text>
          
          <View style={[styles.settingCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.settingRow}>
              <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
                <BellRing size={20} color={theme.iconColor} />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Push Notifications</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>Receive alerts on your device</Text>
              </View>
              <Switch 
                value={pushEnabled} 
                onValueChange={setPushEnabled}
                trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: theme.border }]}>
              <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
                <MessageSquare size={20} color={theme.iconColor} />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>SMS Alerts</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>Get text messages for emergencies</Text>
              </View>
              <Switch 
                value={smsEnabled} 
                onValueChange={setSmsEnabled}
                trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: theme.border }]}>
              <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
                <AlertTriangle size={20} color={theme.iconColor} />
              </View>
              <View style={styles.settingTextContent}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Emergency Broadcasts</Text>
                <Text style={[styles.settingDescription, { color: theme.subText }]}>Critical alerts cannot be turned off</Text>
              </View>
              <Switch value={true} disabled={true} trackColor={{ true: '#cbd5e1' }} thumbColor="#f1f5f9" />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerBackground: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 180,
    backgroundColor: '#0b3b8c', borderBottomLeftRadius: 40, borderBottomRightRadius: 40,
  },
  headerDecorativeCircle1: { position: 'absolute', top: -50, right: -20, width: 200, height: 200, borderRadius: 100, backgroundColor: '#ffffff', opacity: 0.1 },
  headerDecorativeCircle2: { position: 'absolute', top: 80, left: -60, width: 150, height: 150, borderRadius: 75, backgroundColor: '#ffffff', opacity: 0.05 },
  scrollContent: { paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  content: { paddingHorizontal: 20, marginTop: 40 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#64748b', marginBottom: 12, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 1 },
  settingCard: { backgroundColor: '#ffffff', borderRadius: 20, shadowColor: '#091e42', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  settingRow: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  borderTop: { borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  iconWrapper: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  settingTextContent: { flex: 1, paddingRight: 12 },
  settingTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  settingDescription: { fontSize: 13, color: '#64748b' },
});

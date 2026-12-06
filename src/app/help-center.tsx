import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, PhoneCall, Mail, MessageCircleQuestion, ExternalLink } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';

export default function HelpCenterScreen() {
  const router = useRouter();

  const faqs = [
    { q: "How do I report an incident?", a: "Go to the 'Report Incident' tab, select the incident type, add a description, and tap submit. Your location is automatically attached." },
    { q: "Will responders know my exact location?", a: "Yes, if you allow location permissions, the app sends your GPS coordinates directly to the MDRRMO command center." },
    { q: "What should I do if the app fails?", a: "If you cannot submit a report through the app, please call the emergency hotline immediately using the button below." }
  ];

  const handleCallHotline = () => {
    Linking.openURL('tel:911');
  };

  const { isDarkMode } = useTheme();

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    iconBg: isDarkMode ? '#1e3a8a' : '#eff6ff',
    iconColor: isDarkMode ? '#60a5fa' : '#3b82f6',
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
          <Text style={styles.headerTitle}>Help Center</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          
          <View style={[styles.contactCard, { backgroundColor: isDarkMode ? '#7f1d1d' : '#ffffff', borderColor: isDarkMode ? '#991b1b' : '#fecaca' }]}>
            <Text style={[styles.contactTitle, { color: isDarkMode ? '#ffffff' : '#ef4444' }]}>Emergency Hotline</Text>
            <Text style={[styles.contactDesc, { color: isDarkMode ? '#fecaca' : '#64748b' }]}>For immediate life-threatening emergencies, do not wait. Call the hotline directly.</Text>
            <TouchableOpacity style={[styles.callButton, { backgroundColor: isDarkMode ? '#ef4444' : '#ef4444' }]} onPress={handleCallHotline} activeOpacity={0.8}>
              <PhoneCall size={20} color="#ffffff" />
              <Text style={styles.callButtonText}>Call MDRRMO Hotline</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: theme.subText }]}>Frequently Asked Questions</Text>
          
          {faqs.map((faq, index) => (
            <View key={index} style={[styles.faqCard, { backgroundColor: theme.cardBg }]}>
              <View style={styles.faqHeader}>
                <MessageCircleQuestion size={20} color={isDarkMode ? '#60a5fa' : "#0b3b8c"} />
                <Text style={[styles.faqQuestion, { color: theme.text }]}>{faq.q}</Text>
              </View>
              <Text style={[styles.faqAnswer, { color: theme.subText }]}>{faq.a}</Text>
            </View>
          ))}

          <Text style={[styles.sectionTitle, { marginTop: 24, color: theme.subText }]}>Other Support</Text>
          
          <View style={[styles.supportOptionsCard, { backgroundColor: theme.cardBg }]}>
            <TouchableOpacity style={styles.supportRow} activeOpacity={0.7}>
              <View style={[styles.iconWrapper, { backgroundColor: theme.iconBg }]}>
                <Mail size={20} color={theme.iconColor} />
              </View>
              <View style={styles.supportTextContent}>
                <Text style={[styles.supportTitle, { color: theme.text }]}>Email Support</Text>
                <Text style={[styles.supportDescription, { color: theme.subText }]}>mdrrmo.mlang@gmail.com</Text>
              </View>
              <ExternalLink size={18} color={theme.subText} />
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerBackground: { position: 'absolute', top: 0, left: 0, right: 0, height: 200, backgroundColor: '#0b3b8c', borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
  headerDecorativeCircle1: { position: 'absolute', top: -50, right: -20, width: 200, height: 200, borderRadius: 100, backgroundColor: '#ffffff', opacity: 0.1 },
  headerDecorativeCircle2: { position: 'absolute', top: 80, left: -60, width: 150, height: 150, borderRadius: 75, backgroundColor: '#ffffff', opacity: 0.05 },
  scrollContent: { paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  content: { paddingHorizontal: 20, marginTop: 24 },
  
  contactCard: { backgroundColor: '#ffffff', borderRadius: 24, padding: 24, shadowColor: '#ef4444', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 20, elevation: 6, marginBottom: 32, borderWidth: 1, borderColor: '#fecaca' },
  contactTitle: { fontSize: 18, fontWeight: '800', color: '#ef4444', marginBottom: 8 },
  contactDesc: { fontSize: 14, color: '#64748b', marginBottom: 20, lineHeight: 20 },
  callButton: { backgroundColor: '#ef4444', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  callButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },

  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#64748b', marginBottom: 12, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 1 },
  
  faqCard: { backgroundColor: '#ffffff', borderRadius: 16, padding: 20, marginBottom: 12, shadowColor: '#091e42', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  faqHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  faqQuestion: { fontSize: 15, fontWeight: '700', color: '#0f172a', flex: 1 },
  faqAnswer: { fontSize: 14, color: '#64748b', lineHeight: 22, paddingLeft: 30 },

  supportOptionsCard: { backgroundColor: '#ffffff', borderRadius: 20, shadowColor: '#091e42', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  supportRow: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  iconWrapper: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  supportTextContent: { flex: 1, paddingRight: 12 },
  supportTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  supportDescription: { fontSize: 14, color: '#64748b' },
});

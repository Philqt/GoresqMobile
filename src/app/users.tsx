import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/utils/supabase';
import { ArrowLeft, User, Phone, Mail, ShieldAlert } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';

export default function UsersScreen() {
  const router = useRouter();
  const { isDarkMode } = useTheme();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#4c1d95' : '#5b21b6',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  useEffect(() => {
    async function fetchUsers() {
      // Note: Admin needs access to read public.profiles
      // Make sure your RLS policies on 'profiles' allow this.
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (data) setUsers(data);
      setLoading(false);
    }
    fetchUsers();
  }, []);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color="#5b21b6" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.headerBg }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={24} color="#ffffff" />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Registered Residents</Text>
          <Text style={styles.headerSub}>Total Users: {users.length}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {users.length === 0 ? (
          <View style={[styles.center, { marginTop: 100 }]}>
            <Text style={{ color: theme.subText }}>No users found.</Text>
          </View>
        ) : (
          users.map((u) => (
            <View key={u.id} style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
              <View style={styles.cardHeader}>
                {u.avatar_url ? (
                  <Image source={{ uri: u.avatar_url }} style={styles.avatarImage} />
                ) : (
                  <View style={styles.avatar}>
                    <User size={24} color="#5b21b6" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: theme.text }]}>{u.full_name || 'Unnamed User'}</Text>
                  <View style={[
                    styles.roleBadge, 
                    { backgroundColor: u.role === 'admin' ? '#f59e0b15' : '#5b21b615' }
                  ]}>
                    {u.role === 'admin' && <ShieldAlert size={10} color="#f59e0b" style={{ marginRight: 4 }} />}
                    <Text style={[
                      styles.roleText, 
                      { color: u.role === 'admin' ? '#f59e0b' : '#5b21b6' }
                    ]}>
                      {u.role.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.contactRow}>
                <Phone size={14} color={theme.subText} />
                <Text style={[styles.contactText, { color: theme.subText }]}>{u.phone_number || 'No phone number'}</Text>
              </View>

              <View style={styles.contactRow}>
                <Clock size={14} color={theme.subText} />
                <Text style={[styles.contactText, { color: theme.subText }]}>
                  Joined: {new Date(u.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

// Need to import Clock here
import { Clock } from 'lucide-react-native';

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingTop: 60, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  headerTextWrap: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  scrollContent: { padding: 20, gap: 12, paddingBottom: 40 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, shadowColor: '#091e42', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#f5f3ff', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  avatarImage: { width: 48, height: 48, borderRadius: 24, marginRight: 14 },
  name: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  roleBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  roleText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  contactText: { fontSize: 13, fontWeight: '500' },
});

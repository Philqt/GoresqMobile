import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Mail } from 'lucide-react-native';
import { supabase } from '@/utils/supabase';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendReset() {
    if (!email.trim()) {
      Alert.alert('Required', 'Enter the email on your GORESQ account.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: 'https://alreplmxkpjbteqlewfx.supabase.co',
    });
    setLoading(false);
    if (error) {
      Alert.alert('Reset failed', error.message);
      return;
    }
    Alert.alert(
      'Check your email',
      'If this email is registered, a reset link was sent. Open it to set a new password.',
      [{ text: 'Back to login', onPress: () => router.replace('/(auth)/login') }],
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
      <Pressable style={styles.back} onPress={() => router.back()}>
        <ArrowLeft size={18} color="#0b3b8c" />
        <Text style={styles.backText}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Forgot password</Text>
      <Text style={styles.sub}>
        We will send a reset link to your email. Use the same address you registered with.
      </Text>
      <View style={styles.inputWrap}>
        <Mail size={18} color="#0b3b8c" />
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="name@email.com"
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
      </View>
      <Pressable style={[styles.btn, loading && { opacity: 0.55 }]} onPress={sendReset} disabled={loading}>
        <Text style={styles.btnText}>{loading ? 'Sending...' : 'Send reset link'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 24 },
  backText: { color: '#0b3b8c', fontWeight: '700' },
  title: { fontSize: 26, fontWeight: '800', color: '#0f172a' },
  sub: { marginTop: 8, color: '#64748b', lineHeight: 20, marginBottom: 22 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: '#0f172a' },
  btn: {
    marginTop: 16,
    backgroundColor: '#0b3b8c',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  btnText: { color: '#ffffff', fontWeight: '800', fontSize: 16 },
});

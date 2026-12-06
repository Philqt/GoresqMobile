import { supabase } from '@/utils/supabase';
import { normalizePhPhone } from '@/utils/phone';
import { useRouter } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Lock, Mail, Phone, UserRound } from 'lucide-react-native';

export default function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  async function signUpWithEmail() {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Required', 'Please enter your email address.');
      return;
    }

    const normalizedPhone = normalizePhPhone(phone);
    if (!normalizedPhone) {
      Alert.alert(
        'Required',
        'Please enter a valid Philippine mobile number (09XXXXXXXXX).',
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert('Required', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Required', 'Passwords do not match.');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone_number: normalizedPhone,
        },
      },
    });

    if (!error && data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName.trim(),
        phone_number: normalizedPhone,
        role: 'resident',
        updated_at: new Date().toISOString(),
      });
    }

    setLoading(false);

    if (error) {
      Alert.alert('Registration Failed', friendlySignUpError(error.message));
      return;
    }

    Alert.alert(
      'Account created',
      'Your resident account is ready. You can now log in.',
      [{ text: 'Go to Login', onPress: () => router.replace('/(auth)/login') }],
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.heroCircle1} />
        <View style={styles.heroCircle2} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft size={18} color="#ffffff" />
            <Text style={styles.backText}>Back to login</Text>
          </Pressable>

          <View style={styles.brand}>
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.appName}>Create resident account</Text>
            <Text style={styles.appSub}>MDRRMO M&apos;lang · North Cotabato</Text>
          </View>

          <View style={styles.card}>
            <Field
              icon={<UserRound size={18} color="#0b3b8c" />}
              label="Full name"
              required
              value={fullName}
              onChangeText={setFullName}
              placeholder="Juan Dela Cruz"
              autoCapitalize="words"
            />
            <Field
              icon={<Mail size={18} color="#0b3b8c" />}
              label="Email address"
              required
              value={email}
              onChangeText={setEmail}
              placeholder="name@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              icon={<Phone size={18} color="#0b3b8c" />}
              label="Cellphone number"
              required
              value={phone}
              onChangeText={setPhone}
              placeholder="09XXXXXXXXX"
              keyboardType="phone-pad"
            />
            <Text style={styles.phoneHint}>
              Required so responders can contact you during an emergency.
            </Text>
            <Field
              icon={<Lock size={18} color="#0b3b8c" />}
              label="Password"
              required
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              secureTextEntry
              autoCapitalize="none"
            />
            <Field
              icon={<Lock size={18} color="#0b3b8c" />}
              label="Confirm password"
              required
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              secureTextEntry
              autoCapitalize="none"
              onSubmitEditing={signUpWithEmail}
            />

            <Pressable
              style={[styles.primaryBtn, loading && styles.btnDisabled]}
              onPress={signUpWithEmail}
              disabled={loading}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? 'Creating account...' : 'Create account'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.footer}>
            New accounts are registered as residents. MDRRMO personnel accounts
            are issued by the administrator.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function friendlySignUpError(message: string) {
  const text = message.toLowerCase();
  if (text.includes('rate limit')) {
    return 'Too many sign-up attempts. Wait about 1 hour, or use a different email. If you already registered, go back and log in.';
  }
  if (text.includes('already registered') || text.includes('already been registered')) {
    return 'This email is already registered. Go back and log in.';
  }
  if (text.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }
  return message;
}

function Field({
  icon,
  label,
  required,
  ...inputProps
}: {
  icon: ReactNode;
  label: string;
  required?: boolean;
} & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
      </Text>
      <View style={styles.inputWrap}>
        {icon}
        <TextInput
          {...inputProps}
          placeholderTextColor="#94a3b8"
          style={styles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  hero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
    backgroundColor: '#0b3b8c',
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  heroCircle1: {
    position: 'absolute',
    top: -50,
    right: -20,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#ffffff',
    opacity: 0.1,
  },
  heroCircle2: {
    position: 'absolute',
    top: 90,
    left: -70,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#ffffff',
    opacity: 0.06,
  },
  scroll: { paddingHorizontal: 20, flexGrow: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  backText: { color: '#ffffff', fontWeight: '700' },
  brand: { alignItems: 'center', marginBottom: 18 },
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 10 },
  appName: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  appSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#091e42',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
  },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  req: { color: '#E53E3E' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: '#0f172a' },
  phoneHint: { fontSize: 12, color: '#64748b', marginTop: -6, marginBottom: 10 },
  primaryBtn: {
    backgroundColor: '#0b3b8c',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.55 },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  footer: { textAlign: 'center', color: '#64748b', fontSize: 12, marginTop: 20, lineHeight: 18 },
});

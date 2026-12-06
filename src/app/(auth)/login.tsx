import { useRouter } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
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
import { Fingerprint, Lock, Mail } from 'lucide-react-native';
import { useAuth } from '@/providers/AuthProvider';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithEmail, biometricSignIn, isBiometricEnabled, isBiometricAvailable } = useAuth();
  const showBiometricButton = isBiometricEnabled && isBiometricAvailable;

  useEffect(() => {
    if (showBiometricButton) {
      handleBiometricLogin();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBiometricButton]);

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter your email and password.');
      return;
    }

    setLoading(true);
    const { error } = await signInWithEmail(email.trim(), password);
    setLoading(false);

    if (error) {
      Alert.alert('Login Failed', error.message);
    }
  }

  async function handleBiometricLogin() {
    setBiometricLoading(true);
    const result = await biometricSignIn();
    setBiometricLoading(false);

    if (!result.success && result.error && !result.error.includes('cancelled')) {
      Alert.alert('Biometric Login Failed', result.error);
    }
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
            { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.appName}>GORESQ M&apos;LANG</Text>
            <Text style={styles.appSub}>Incident Reporting &amp; Monitoring System</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            <Text style={styles.cardSub}>Sign in to dispatch help or manage reports.</Text>

            {showBiometricButton ? (
              <Pressable
                style={[styles.biometricBtn, biometricLoading && styles.btnDisabled]}
                onPress={handleBiometricLogin}
                disabled={biometricLoading}
              >
                <Fingerprint size={20} color="#ffffff" />
                <Text style={styles.primaryBtnText}>
                  {biometricLoading ? 'Verifying...' : 'Use Fingerprint / Face ID'}
                </Text>
              </Pressable>
            ) : null}

            <Field
              icon={<Mail size={18} color="#0b3b8c" />}
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="name@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              icon={<Lock size={18} color="#0b3b8c" />}
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              secureTextEntry
              autoCapitalize="none"
              onSubmitEditing={handleLogin}
            />

            <Pressable onPress={() => router.push('/(auth)/forgot-password')} style={styles.forgotWrap}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>

            <Pressable
              style={[styles.primaryBtn, loading && styles.btnDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              <Text style={styles.primaryBtnText}>{loading ? 'Signing in...' : 'Log In'}</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>New resident?</Text>
              <View style={styles.divider} />
            </View>

            <Pressable style={styles.secondaryBtn} onPress={() => router.push('/(auth)/register')}>
              <Text style={styles.secondaryBtnText}>Create an account</Text>
            </Pressable>
          </View>

          <Text style={styles.footer}>
            MDRRMO personnel accounts are issued by the administrator.
          </Text>
          <Text style={styles.copy}>© 2026 MDRRMO M&apos;lang, North Cotabato</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Field({
  icon,
  label,
  ...inputProps
}: {
  icon: ReactNode;
  label: string;
} & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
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
    height: 280,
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
  brand: { alignItems: 'center', marginBottom: 22 },
  logo: { width: 84, height: 84, borderRadius: 20, marginBottom: 12 },
  appName: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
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
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  cardSub: { fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 18 },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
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
  forgotWrap: { alignSelf: 'flex-end', marginBottom: 4 },
  forgotText: { color: '#0b3b8c', fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: '#0b3b8c',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
  },
  biometricBtn: {
    backgroundColor: '#1d4ed8',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  btnDisabled: { opacity: 0.55 },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  divider: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { marginHorizontal: 10, color: '#64748b', fontSize: 12, fontWeight: '600' },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: '#0b3b8c',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#0b3b8c', fontSize: 16, fontWeight: '800' },
  footer: { textAlign: 'center', color: '#64748b', fontSize: 12, marginTop: 22, lineHeight: 18 },
  copy: { textAlign: 'center', color: '#94a3b8', fontSize: 11, marginTop: 8 },
});

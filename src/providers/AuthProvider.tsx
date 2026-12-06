import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { supabase } from '../utils/supabase';
import { authStorage } from '../utils/storage';
import * as LocalAuthentication from 'expo-local-authentication';

const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const SAVED_EMAIL_KEY = 'saved_email';
const SAVED_PASSWORD_KEY = 'saved_password';

type UserProfile = {
  id: string;
  role: 'admin' | 'staff' | 'responder' | 'resident';
  full_name: string;
  phone_number: string | null;
  avatar_url?: string;
  agency?: string | null;
  created_at: string;
  updated_at: string;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  userProfile: UserProfile | null;
  isLoading: boolean;
  isBiometricEnabled: boolean;
  isBiometricAvailable: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: any }>;
  enableBiometric: (email: string, password: string) => Promise<void>;
  disableBiometric: () => Promise<void>;
  biometricSignIn: () => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  userProfile: null,
  isLoading: true,
  isBiometricEnabled: false,
  isBiometricAvailable: false,
  signInWithEmail: async () => ({ error: null }),
  enableBiometric: async () => {},
  disableBiometric: async () => {},
  biometricSignIn: async () => ({ success: false }),
  refreshProfile: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      LocalAuthentication.hasHardwareAsync().then((hasHW) => {
        if (hasHW) {
          LocalAuthentication.isEnrolledAsync().then((isEnrolled) => {
            setIsBiometricAvailable(isEnrolled);
          });
        }
      });

      authStorage.getItem(BIOMETRIC_ENABLED_KEY).then((val) => {
        setIsBiometricEnabled(val === 'true');
      });
    }

    // Load session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setUserProfile(null);
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (!error && data) {
        setUserProfile(data as UserProfile);
      }
    } catch (e) {
      console.error('Error fetching profile:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Refresh profile in-place (e.g., after avatar upload)
  const refreshProfile = async () => {
    if (!user) return;
    await fetchProfile(user.id);
  };

  // Sign in and optionally save credentials
  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) {
      // Save credentials for biometric login
      if (Platform.OS !== 'web') {
        await authStorage.setItem(SAVED_EMAIL_KEY, email);
        await authStorage.setItem(SAVED_PASSWORD_KEY, password);
      }
    }
    return { error };
  };

  // Enable biometric login (called from Settings)
  const enableBiometric = async (email: string, password: string) => {
    await authStorage.setItem(SAVED_EMAIL_KEY, email);
    await authStorage.setItem(SAVED_PASSWORD_KEY, password);
    await authStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
    setIsBiometricEnabled(true);
  };

  // Disable biometric login (called from Settings)
  const disableBiometric = async () => {
    await authStorage.removeItem(BIOMETRIC_ENABLED_KEY);
    await authStorage.removeItem(SAVED_EMAIL_KEY);
    await authStorage.removeItem(SAVED_PASSWORD_KEY);
    setIsBiometricEnabled(false);
  };

  // Biometric sign in — prompts fingerprint/Face ID, then signs in with saved credentials
  const biometricSignIn = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Login with Fingerprint or Face ID',
        fallbackLabel: 'Use Password Instead',
        disableDeviceFallback: false,
      });

      if (!result.success) {
        return { success: false, error: 'Biometric authentication was cancelled or failed.' };
      }

      // Get saved credentials
      const email = await authStorage.getItem(SAVED_EMAIL_KEY);
      const password = await authStorage.getItem(SAVED_PASSWORD_KEY);

      if (!email || !password) {
        return { success: false, error: 'No saved credentials found. Please login manually first.' };
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  };

  return (
    <AuthContext.Provider value={{
      session,
      user,
      userProfile,
      isLoading,
      isBiometricEnabled,
      isBiometricAvailable,
      signInWithEmail,
      enableBiometric,
      disableBiometric,
      biometricSignIn,
      refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

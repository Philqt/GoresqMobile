import { StyleSheet, Text, View, TouchableOpacity, Alert, ScrollView, Image, ActivityIndicator } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { supabase } from '@/utils/supabase';
import { User, Settings, LogOut, ChevronRight, Bell, Shield, CircleHelp, Camera } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { readAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';

export default function ProfileScreen() {
  const { user, userProfile, refreshProfile } = useAuth();
  const router = useRouter();
  const { isDarkMode } = useTheme();
  const [uploading, setUploading] = useState(false);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    headerBg: isDarkMode ? '#020617' : '#0b3b8c',
    cardBg: isDarkMode ? '#1e293b' : '#ffffff',
    text: isDarkMode ? '#f8fafc' : '#0f172a',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    iconBgPrimary: isDarkMode ? '#1e3a8a' : '#eff6ff',
    iconBgWarning: isDarkMode ? '#78350f' : '#fef3c7',
    iconBgNeutral: isDarkMode ? '#334155' : '#f3f4f6',
    iconBgSuccess: isDarkMode ? '#064e3b' : '#ecfdf5',
    iconBgDanger: isDarkMode ? '#7f1d1d' : '#fef2f2',
    border: isDarkMode ? '#334155' : '#e2e8f0',
  };

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', 
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.auth.signOut();
          if (error) {
            Alert.alert('Error', error.message);
          }
        }
      }
    ]);
  };

  const getInitials = () => {
    if (user?.user_metadata?.full_name) {
      return user.user_metadata.full_name.charAt(0).toUpperCase();
    }
    return user?.email?.charAt(0).toUpperCase() || 'U';
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await uploadImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const uploadImage = async (uri: string) => {
    if (!user) return;
    setUploading(true);
    try {
      // Read the file as a base64 string
      const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
      const arrayBuffer = decode(base64);

      const fileExt = uri.split('.').pop() || 'jpeg';
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // Update profiles table
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;
      
      // Refresh the profile state so avatar appears immediately
      await refreshProfile();
      Alert.alert('Success! 🎉', 'Your profile picture has been updated.');
    } catch (error: any) {
      console.error('Upload error:', error);
      Alert.alert('Upload Failed', error.message || 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.headerBackground, { backgroundColor: theme.headerBg }]}>
        <View style={styles.headerDecorativeCircle1} />
        <View style={styles.headerDecorativeCircle2} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.profileHeader}>
          <TouchableOpacity style={styles.avatarContainer} onPress={pickImage} disabled={uploading} activeOpacity={0.7}>
            {userProfile?.avatar_url ? (
              <Image source={{ uri: userProfile.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitials()}</Text>
              </View>
            )}
            <View style={styles.editIconContainer}>
              <Camera size={14} color="#ffffff" />
            </View>
            {uploading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator color="#ffffff" />
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.name}>{user?.user_metadata?.full_name || 'Resident User'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.badgeContainer}>
            <Shield size={14} color="#0b3b8c" />
            <Text style={styles.badgeText}>Verified Account</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.subText }]}>Account</Text>
          
          <TouchableOpacity style={[styles.menuItem, { backgroundColor: theme.cardBg }]} onPress={() => router.push('/edit-profile')} activeOpacity={0.7}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBgPrimary }]}>
              <User size={20} color="#3b82f6" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemText, { color: theme.text }]}>Edit Profile</Text>
              <Text style={[styles.menuItemSubtext, { color: theme.subText }]}>Update your personal information</Text>
            </View>
            <ChevronRight size={20} color={theme.subText} />
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.menuItem, { backgroundColor: theme.cardBg }]} onPress={() => router.push('/notifications')} activeOpacity={0.7}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBgWarning }]}>
              <Bell size={20} color="#d97706" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemText, { color: theme.text }]}>Notifications</Text>
              <Text style={[styles.menuItemSubtext, { color: theme.subText }]}>Manage alerts and updates</Text>
            </View>
            <ChevronRight size={20} color={theme.subText} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.subText }]}>Preferences</Text>

          <TouchableOpacity style={[styles.menuItem, { backgroundColor: theme.cardBg }]} onPress={() => router.push('/settings')} activeOpacity={0.7}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBgNeutral }]}>
              <Settings size={20} color={isDarkMode ? '#94a3b8' : "#4b5563"} />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemText, { color: theme.text }]}>Settings</Text>
              <Text style={[styles.menuItemSubtext, { color: theme.subText }]}>App preferences and security</Text>
            </View>
            <ChevronRight size={20} color={theme.subText} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuItem, { backgroundColor: theme.cardBg }]} onPress={() => router.push('/help-center')} activeOpacity={0.7}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBgSuccess }]}>
              <CircleHelp size={20} color="#10b981" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemText, { color: theme.text }]}>Help Center</Text>
              <Text style={[styles.menuItemSubtext, { color: theme.subText }]}>FAQ and contact support</Text>
            </View>
            <ChevronRight size={20} color={theme.subText} />
          </TouchableOpacity>
        </View>

        <View style={[styles.section, { marginTop: 10 }]}>
          <TouchableOpacity style={[styles.menuItem, { backgroundColor: theme.cardBg }]} onPress={handleSignOut} activeOpacity={0.7}>
            <View style={[styles.iconWrapper, { backgroundColor: theme.iconBgDanger }]}>
              <LogOut size={20} color="#ef4444" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemText, { color: '#ef4444' }]}>Sign Out</Text>
            </View>
          </TouchableOpacity>
        </View></ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
    backgroundColor: '#0b3b8c', // Matches dashboard
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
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
    left: -60,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#ffffff',
    opacity: 0.05,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  profileHeader: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  avatarContainer: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#e0f2fe',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#3b82f6',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  loadingOverlay: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#0b3b8c',
    fontSize: 40,
    fontWeight: '900',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  email: {
    fontSize: 15,
    color: '#e2e8f0',
    marginBottom: 12,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#0b3b8c',
  },
  section: {
    marginTop: 16,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
    paddingLeft: 4,
  },
  menuItem: {
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#091e42',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemText: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '700',
    marginBottom: 2,
  },
  menuItemSubtext: {
    fontSize: 13,
    color: '#64748b',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    marginHorizontal: 20,
    marginTop: 24,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fecaca',
    gap: 8,
  },
  signOutText: {
    fontSize: 16,
    color: '#ef4444',
    fontWeight: 'bold',
  }
});

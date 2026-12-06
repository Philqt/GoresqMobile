import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, Siren, ClipboardList, UserRound } from 'lucide-react-native';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';

type Route = { key: string; name: string };
type TabBarProps = {
  state: { index: number; routes: Route[] };
  navigation: {
    emit: (event: { type: string; target: string; canPreventDefault: boolean }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
};

const LABELS: Record<string, { resident: string; admin: string; responder: string }> = {
  index: { resident: 'Home', admin: 'Home', responder: 'Mission' },
  report: { resident: 'SOS', admin: 'Reports', responder: 'Tasks' },
  profile: { resident: 'Profile', admin: 'Profile', responder: 'Profile' },
};

export function ProfessionalTabBar({ state, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();
  const { isDarkMode } = useTheme();
  const isAdmin = userProfile?.role === 'admin';
  const isResponder = userProfile?.role === 'responder';

  const bg = isDarkMode ? '#0f172a' : '#ffffff';
  const border = isDarkMode ? '#1e293b' : '#e2e8f0';
  const inactive = isDarkMode ? '#94a3b8' : '#64748b';
  const active = '#0b3b8c';

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: bg,
          borderTopColor: border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const isSos = route.name === 'report' && !isAdmin && !isResponder;
        const color = focused ? (isSos ? '#E53E3E' : active) : inactive;
        const label = isResponder
          ? LABELS[route.name]?.responder
          : isAdmin
            ? LABELS[route.name]?.admin
            : LABELS[route.name]?.resident;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        if (isSos) {
          return (
            <Pressable key={route.key} onPress={onPress} style={styles.sosSlot}>
              <View style={[styles.sosButton, focused && styles.sosButtonActive]}>
                <Siren size={26} color="#ffffff" strokeWidth={2.4} />
                <Text style={styles.sosText}>SOS</Text>
              </View>
            </Pressable>
          );
        }

        return (
          <Pressable key={route.key} onPress={onPress} style={styles.tab}>
            {route.name === 'index' ? (
              <House size={22} color={color} strokeWidth={focused ? 2.4 : 2} />
            ) : route.name === 'report' ? (
              <ClipboardList size={22} color={color} strokeWidth={focused ? 2.4 : 2} />
            ) : (
              <UserRound size={22} color={color} strokeWidth={focused ? 2.4 : 2} />
            )}
            <Text style={[styles.label, { color }, focused && styles.labelActive]}>
              {label || route.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
    shadowColor: '#091e42',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 16,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  labelActive: {
    fontWeight: '800',
  },
  sosSlot: {
    flex: 1,
    alignItems: 'center',
    marginTop: -22,
  },
  sosButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E53E3E',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E53E3E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
    borderWidth: 4,
    borderColor: '#ffffff',
  },
  sosButtonActive: {
    transform: [{ scale: 1.04 }],
  },
  sosText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 1,
  },
});

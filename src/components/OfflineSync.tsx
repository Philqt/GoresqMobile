import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { flushQueuedIncidents, getQueuedIncidents } from '@/utils/offline-queue';
import { useAuth } from '@/providers/AuthProvider';

export default function OfflineSync() {
  const { user } = useAuth();
  const [pending, setPending] = useState(0);
  const [sending, setSending] = useState(false);

  async function refresh() {
    const items = await getQueuedIncidents();
    setPending(items.length);
  }

  useEffect(() => {
    refresh();
    const unsubscribe = NetInfo.addEventListener(async (state) => {
      if (state.isConnected && user) {
        setSending(true);
        await flushQueuedIncidents();
        setSending(false);
        refresh();
      } else {
        refresh();
      }
    });
    return () => unsubscribe();
  }, [user]);

  if (!user || pending === 0) return null;

  return (
    <View style={styles.banner} pointerEvents="box-none">
      <Text style={styles.text}>
        {sending
          ? 'Sending saved SOS reports...'
          : `${pending} report${pending > 1 ? 's' : ''} saved offline. Will send when online.`}
      </Text>
      <Pressable
        onPress={async () => {
          setSending(true);
          await flushQueuedIncidents();
          setSending(false);
          refresh();
        }}
      >
        <Text style={styles.action}>Send now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 92,
    zIndex: 40,
    backgroundColor: '#0b3b8c',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: { flex: 1, color: '#ffffff', fontSize: 12, fontWeight: '700' },
  action: { color: '#fde68a', fontSize: 12, fontWeight: '800' },
});

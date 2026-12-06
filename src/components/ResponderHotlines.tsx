import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Phone } from 'lucide-react-native';
import type { Responder } from '@/utils/responders';
import { toTelUrl } from '@/utils/responders';

type Props = {
  responders: Responder[];
  cardBg: string;
  text: string;
  muted: string;
  border: string;
};

export default function ResponderHotlines({ responders, cardBg, text, muted, border }: Props) {
  if (responders.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: cardBg, borderColor: border }]}>
        <Text style={[styles.emptyTitle, { color: text }]}>No hotlines yet</Text>
        <Text style={[styles.emptySub, { color: muted }]}>
          MDRRMO will publish responder numbers here.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {responders.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => Linking.openURL(toTelUrl(item.phone_number))}
          style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}
        >
          <View style={styles.icon}>
            <Phone size={18} color="#ffffff" />
          </View>
          <View style={styles.body}>
            <Text style={[styles.name, { color: text }]}>{item.full_name}</Text>
            <Text style={styles.unit}>{item.unit}</Text>
            {item.quick_info ? (
              <Text style={[styles.info, { color: muted }]} numberOfLines={2}>
                {item.quick_info}
              </Text>
            ) : null}
            <Text style={styles.phone}>{item.phone_number}</Text>
          </View>
          <Text style={styles.dial}>CALL</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#0b3b8c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  name: { fontSize: 15, fontWeight: '800' },
  unit: { marginTop: 2, fontSize: 12, fontWeight: '700', color: '#0b3b8c' },
  info: { marginTop: 4, fontSize: 12, lineHeight: 16 },
  phone: { marginTop: 4, fontSize: 14, fontWeight: '800', color: '#0b3b8c' },
  dial: { fontSize: 12, fontWeight: '800', color: '#10b981', letterSpacing: 0.6 },
  empty: { borderWidth: 1, borderRadius: 16, padding: 16 },
  emptyTitle: { fontSize: 14, fontWeight: '800' },
  emptySub: { marginTop: 4, fontSize: 13, lineHeight: 18 },
});

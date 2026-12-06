import LottieView from 'lottie-react-native';
import { useEffect, useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const { width } = Dimensions.get('screen');
const SPLASH_DURATION = 3500;
const LOTTIE_SIZE = width * 0.78;

export function AnimatedSplashOverlay() {
  const [visible, setVisible] = useState(true);
  const opacity = useSharedValue(1);
  const lottieRef = useRef<LottieView>(null);

  useEffect(() => {
    lottieRef.current?.play();

    const timer = setTimeout(() => {
      opacity.value = withTiming(0, {
        duration: 700,
        easing: Easing.out(Easing.quad),
      });
      setTimeout(() => setVisible(false), 800);
    }, SPLASH_DURATION);

    return () => clearTimeout(timer);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!visible) return null;

  return (
    <Animated.View style={[styles.root, animatedStyle]}>

      {/* Lottie Animation */}
      <View style={styles.lottieWrapper}>
        <LottieView
          ref={lottieRef}
          source={require('@/assets/LOADING.json')}
          style={styles.lottie}
          autoPlay
          loop={false}
          resizeMode="contain"
        />
      </View>

      {/* Branding */}
      <View style={styles.branding}>
        <Text style={styles.appName}>GORESQ M'LANG</Text>
        <View style={styles.divider} />
        <Text style={styles.appTagline}>Incident Reporting & Monitoring System</Text>
        <Text style={styles.appOrg}>MDRRMO M'lang, North Cotabato</Text>
      </View>

      {/* Loading dots */}
      <View style={styles.footer}>
        <View style={[styles.dot, styles.dotActive]} />
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lottieWrapper: {
    width: LOTTIE_SIZE,
    height: LOTTIE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lottie: {
    width: LOTTIE_SIZE,
    height: LOTTIE_SIZE,
  },
  branding: {
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
  },
  appName: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 3,
    textAlign: 'center',
  },
  divider: {
    width: 48,
    height: 3,
    backgroundColor: '#0284c7',
    borderRadius: 2,
    marginVertical: 10,
  },
  appTagline: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  appOrg: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 52,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#cbd5e1',
  },
  dotActive: {
    backgroundColor: '#0284c7',
    width: 18,
    borderRadius: 3,
  },
});

import React, { useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { IMAGES } from '@/assets';
import { hapticSelection } from '@/utils/haptics';
import type { AuthMode } from './SlidingAuthModeToggle';

const BOUNCY = { damping: 14, stiffness: 180 };
const LOW_BOUNCY = { damping: 16, stiffness: 120 };
const FAST_OUT_SLOW_IN = Easing.bezier(0.4, 0, 0.2, 1);

const OWNER_HALO: readonly [string, string, string, string] = [
  '#0F3D3E',
  '#F59E0B',
  '#2B7A78',
  '#0F3D3E',
];
const STAFF_HALO: readonly [string, string, string, string] = [
  '#D97706',
  '#2B7A78',
  '#F59E0B',
  '#D97706',
];

interface AuthLogoProps {
  mode: AuthMode;
  modeProgress: SharedValue<number>;
  entranceScale: SharedValue<number>;
}

/** 164dp logo zone: bobbing logo, rotating sweep halo, tap 3D spin + 12-particle burst. */
export function AuthLogo({ mode, modeProgress, entranceScale }: AuthLogoProps) {
  const haloSpin = useSharedValue(0);
  const bob = useSharedValue(-5);
  const pop = useSharedValue(1);
  const spinY = useSharedValue(0);
  const burst = useSharedValue(-1);
  const spinTarget = useRef(0);

  useEffect(() => {
    haloSpin.value = withRepeat(
      withTiming(360, { duration: 7000, easing: Easing.linear }),
      -1,
      false,
    );
    bob.value = withRepeat(
      withTiming(5, { duration: 2600, easing: FAST_OUT_SLOW_IN }),
      -1,
      true,
    );
  }, [bob, haloSpin]);

  const entranceStyle = useAnimatedStyle(() => ({
    transform: [{ scale: entranceScale.value }],
  }));

  const bobStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${haloSpin.value}deg` }],
  }));

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateY: `${spinY.value}deg` }, { scale: pop.value }],
  }));

  const handleTap = () => {
    hapticSelection();
    pop.value = 0.86;
    pop.value = withSpring(1, BOUNCY);
    spinTarget.current += 360;
    spinY.value = withSpring(spinTarget.current, LOW_BOUNCY);
    burst.value = 0;
    burst.value = withTiming(1, { duration: 680, easing: FAST_OUT_SLOW_IN });
  };

  const haloColors = mode === 'STAFF' ? STAFF_HALO : OWNER_HALO;

  return (
    <Animated.View style={[styles.zone, entranceStyle]}>
      <Animated.View style={[styles.bobLayer, bobStyle]}>
        <View style={styles.haloShadow}>
          <View style={styles.haloClip}>
            <Animated.View style={[styles.haloSweep, haloStyle]}>
              <LinearGradient
                colors={haloColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>
        </View>

        <Animated.View style={logoStyle}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="StaffKhata logo. Tap to spin and celebrate."
            onPress={handleTap}
            style={styles.logoPressable}
          >
            <View style={styles.logoShadow}>
              <View style={styles.logoBox}>
                <Image source={IMAGES.logo} style={styles.logoImage} resizeMode="cover" />
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </Animated.View>

      {Array.from({ length: 12 }, (_, index) => (
        <BurstParticle
          key={index}
          index={index}
          burst={burst}
          modeProgress={modeProgress}
        />
      ))}
    </Animated.View>
  );
}

interface BurstParticleProps {
  index: number;
  burst: SharedValue<number>;
  modeProgress: SharedValue<number>;
}

function BurstParticle({ index, burst, modeProgress }: BurstParticleProps) {
  const particleStyle = useAnimatedStyle(() => {
    const raw = burst.value;
    const p = Math.max(0, raw);
    const angle = (Math.PI * 2 * index) / 12 + p * 0.25;
    const dist = 164 * 0.62 * (0.35 + p * 0.65);
    const isPrimary = index % 2 === 0;
    const colors = isPrimary ? ['#0F3D3E', '#D97706'] : ['#D97706', '#2B7A78'];
    return {
      opacity: raw < 0 ? 0 : (1 - p) * 0.9,
      transform: [
        { translateX: Math.cos(angle) * dist },
        { translateY: Math.sin(angle) * dist },
        { scale: 1 - p * 0.7 },
      ],
      backgroundColor: interpolateColor(modeProgress.value, [0, 1], colors),
    };
  });

  return <Animated.View pointerEvents="none" style={[styles.particle, particleStyle]} />;
}

const styles = StyleSheet.create({
  zone: {
    width: 164,
    height: 164,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  bobLayer: {
    width: 164,
    height: 164,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  haloShadow: {
    position: 'absolute',
    width: 122,
    height: 122,
    borderRadius: 34,
    shadowColor: '#0F3D3E',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  haloClip: {
    width: 122,
    height: 122,
    borderRadius: 34,
    overflow: 'hidden',
  },
  haloSweep: {
    position: 'absolute',
    width: 190,
    height: 190,
    left: -34,
    top: -34,
  },
  logoPressable: {
    width: 110,
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoShadow: {
    width: 110,
    height: 110,
    borderRadius: 30,
    shadowColor: '#041817',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 7 },
    elevation: 8,
  },
  logoBox: {
    width: 110,
    height: 110,
    borderRadius: 30,
    padding: 6,
    backgroundColor: '#0F3D3E',
    overflow: 'hidden',
  },
  logoImage: {
    width: 98,
    height: 98,
    borderRadius: 24,
    backgroundColor: '#0F3D3E',
  },
  particle: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 5.5,
    left: 82 - 5.5,
    top: 82 - 5.5,
  },
});

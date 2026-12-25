import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

export interface AuthRipple {
  id: number;
  x: number;
  y: number;
}

interface BackdropProps {
  width: number;
  height: number;
  modeProgress: SharedValue<number>;
  drift: SharedValue<number>;
  pulse: SharedValue<number>;
  dots: SharedValue<number>;
  pointerX: SharedValue<number>;
  pointerY: SharedValue<number>;
  ripples: AuthRipple[];
}

const ORB_ALPHA = [0.28, 0.24, 0.2];
const ORB_RADIUS_FACTOR = [0.55, 0.5, 0.38];
// Owner: primary=#0F3D3E, orb2=#2B7A78, orb3=#D97706
// Staff: primary=#D97706, orb2=#0F3D3E, orb3=#2B7A78
const OWNER_ORB_COLORS = ['#0F3D3E', '#2B7A78', '#D97706'];
const STAFF_ORB_COLORS = ['#D97706', '#0F3D3E', '#2B7A78'];

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface DotSeed {
  x: number;
  phase: number;
  speed: number;
  r: number;
  accent: boolean;
}

const DOT_SEEDS: DotSeed[] = [
  { x: 0.12, phase: 0.05, speed: 1.0, r: 4.5, accent: false },
  { x: 0.24, phase: 0.42, speed: 0.7, r: 3.0, accent: true },
  { x: 0.36, phase: 0.78, speed: 1.2, r: 5.5, accent: false },
  { x: 0.52, phase: 0.18, speed: 0.8, r: 3.5, accent: true },
  { x: 0.68, phase: 0.62, speed: 1.1, r: 4.0, accent: false },
  { x: 0.82, phase: 0.3, speed: 0.9, r: 5.0, accent: true },
  { x: 0.91, phase: 0.85, speed: 1.3, r: 3.2, accent: false },
  { x: 0.08, phase: 0.66, speed: 0.85, r: 3.8, accent: true },
  { x: 0.45, phase: 0.92, speed: 1.05, r: 2.8, accent: false },
  { x: 0.75, phase: 0.1, speed: 0.75, r: 3.4, accent: false },
];

/**
 * InteractiveAuthBackdrop — 3 drifting gradient orbs, 10 rising dots and
 * ripple rings (radius 24→169dp, stroke 3→1.2dp, alpha .45→0 over 850ms).
 */
export function InteractiveAuthBackdrop({
  width,
  height,
  modeProgress,
  drift,
  pulse,
  dots,
  pointerX,
  pointerY,
  ripples,
}: BackdropProps) {
  const maxDim = Math.max(width, height, 1);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1, 2].map((index) => (
        <AuthOrb
          key={index}
          index={index}
          width={width}
          height={height}
          maxDim={maxDim}
          drift={drift}
          pulse={pulse}
          pointerX={pointerX}
          pointerY={pointerY}
          modeProgress={modeProgress}
        />
      ))}

      {DOT_SEEDS.map((seed, index) => (
        <RisingDot
          key={index}
          seed={seed}
          width={width}
          height={height}
          dots={dots}
          modeProgress={modeProgress}
        />
      ))}

      {ripples.map((ripple) => (
        <TapRipple key={ripple.id} ripple={ripple} modeProgress={modeProgress} />
      ))}
    </View>
  );
}

interface AuthOrbProps {
  index: number;
  width: number;
  height: number;
  maxDim: number;
  drift: SharedValue<number>;
  pulse: SharedValue<number>;
  pointerX: SharedValue<number>;
  pointerY: SharedValue<number>;
  modeProgress: SharedValue<number>;
}

function AuthOrb({
  index,
  width,
  height,
  maxDim,
  drift,
  pulse,
  pointerX,
  pointerY,
  modeProgress,
}: AuthOrbProps) {
  const baseRadius = maxDim * ORB_RADIUS_FACTOR[index];
  const alpha = ORB_ALPHA[index];

  const positionStyle = useAnimatedStyle(() => {
    const d = drift.value * Math.PI * 2;
    const px = pointerX.value;
    const py = pointerY.value;
    let cx = 0;
    let cy = 0;
    let scale = 1;

    if (index === 0) {
      cx = (0.22 + 0.14 * Math.cos(d) + (px - 0.5) * 0.22) * width;
      cy = (0.22 + 0.1 * Math.sin(1.1 * d) + (py - 0.35) * 0.18) * height;
      scale = pulse.value;
    } else if (index === 1) {
      cx = (0.8 + 0.12 * Math.sin(0.9 * d) - (px - 0.5) * 0.16) * width;
      cy = (0.76 + 0.1 * Math.cos(0.8 * d)) * height;
      scale = 1;
    } else {
      cx = (px + 0.06 * Math.sin(1.4 * d)) * width;
      cy = (py + 0.06 * Math.cos(1.2 * d)) * height;
      scale = 2 - pulse.value;
    }

    return {
      transform: [{ translateX: cx - baseRadius }, { translateY: cy - baseRadius }, { scale }],
    };
  });

  const staffLayerStyle = useAnimatedStyle(() => ({
    opacity: modeProgress.value,
  }));

  const ownerColor = OWNER_ORB_COLORS[index];
  const staffColor = STAFF_ORB_COLORS[index];

  return (
    <Animated.View
      style={[
        styles.orb,
        {
          width: baseRadius * 2,
          height: baseRadius * 2,
          borderRadius: baseRadius,
        },
        positionStyle,
      ]}
    >
      <LinearGradient
        colors={[rgba(ownerColor, alpha), rgba(ownerColor, 0)]}
        start={{ x: 0.15, y: 0.1 }}
        end={{ x: 0.9, y: 0.95 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[StyleSheet.absoluteFill, staffLayerStyle]}>
        <LinearGradient
          colors={[rgba(staffColor, alpha), rgba(staffColor, 0)]}
          start={{ x: 0.15, y: 0.1 }}
          end={{ x: 0.9, y: 0.95 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
}

interface RisingDotProps {
  seed: DotSeed;
  width: number;
  height: number;
  dots: SharedValue<number>;
  modeProgress: SharedValue<number>;
}

function RisingDot({ seed, width, height, dots, modeProgress }: RisingDotProps) {
  const size = seed.r * 2;
  const dotStyle = useAnimatedStyle(() => {
    const progress = (dots.value * seed.speed + seed.phase) % 1;
    const x = seed.x * width + Math.sin(progress * Math.PI * 2 + seed.phase * 10) * 14 - seed.r;
    const y = height * (1.08 - progress * 1.18) - seed.r;
    const edgeOpacity =
      progress < 0.15 ? progress / 0.15 : progress > 0.85 ? (1 - progress) / 0.15 : 1;
    const colors = seed.accent ? ['#D97706', '#2B7A78'] : ['#0F3D3E', '#D97706'];
    return {
      transform: [{ translateX: x }, { translateY: y }],
      opacity: Math.max(0, edgeOpacity) * 0.3,
      backgroundColor: interpolateColor(modeProgress.value, [0, 1], colors),
    };
  });

  return (
    <Animated.View
      style={[
        styles.dot,
        { width: size, height: size, borderRadius: seed.r },
        dotStyle,
      ]}
    />
  );
}

interface TapRippleProps {
  ripple: AuthRipple;
  modeProgress: SharedValue<number>;
}

function TapRipple({ ripple, modeProgress }: TapRippleProps) {
  const progress = useSharedValue(0);
  const DIAMETER = 338;
  const RADIUS = DIAMETER / 2;

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 850,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
    });
  }, [progress]);

  const rippleStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      transform: [{ scale: 24 / 169 + (1 - 24 / 169) * p }],
      opacity: 0.45 * (1 - p),
      borderWidth: 3 - 1.8 * p,
      borderColor: interpolateColor(modeProgress.value, [0, 1], ['#0F3D3E', '#D97706']),
    };
  });

  return (
    <Animated.View
      style={[
        styles.ripple,
        {
          left: ripple.x - RADIUS,
          top: ripple.y - RADIUS,
          width: DIAMETER,
          height: DIAMETER,
          borderRadius: RADIUS,
        },
        rippleStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  dot: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  ripple: {
    position: 'absolute',
    backgroundColor: 'transparent',
  },
});

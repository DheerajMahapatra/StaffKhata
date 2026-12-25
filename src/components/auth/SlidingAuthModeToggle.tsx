import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { Icon } from '@/components/ui/Icon';
import { typography } from '@/theme/typography';

export type AuthMode = 'OWNER' | 'STAFF';

interface SlidingAuthModeToggleProps {
  mode: AuthMode;
  onChange: (mode: AuthMode) => void;
  modeProgress: SharedValue<number>;
}

const BOUNCY = { damping: 14, stiffness: 180 };

export function SlidingAuthModeToggle({ mode, onChange, modeProgress }: SlidingAuthModeToggleProps) {
  const theme = useTheme();
  const c = theme.colors;
  const [pillWidth, setPillWidth] = useState(0);
  const offset = useSharedValue(mode === 'STAFF' ? 1 : 0);
  const fgProgress = useSharedValue(mode === 'STAFF' ? 1 : 0);
  const [trackMeasured, setTrackMeasured] = useState(false);

  useEffect(() => {
    if (pillWidth <= 0) return;
    offset.value = withSpring(mode === 'STAFF' ? pillWidth : 0, BOUNCY);
    fgProgress.value = withTiming(mode === 'STAFF' ? 1 : 0, { duration: 220 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, pillWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
    backgroundColor: interpolateColor(modeProgress.value, [0, 1], ['#0F3D3E', '#D97706']),
  }));

  const ownerLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fgProgress.value, [0, 1], ['#FFFFFF', c.onSurfaceVariant]),
    transform: [{ scale: interpolate(fgProgress.value, [0, 1], [1.03, 0.96]) }],
  }));

  const staffLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fgProgress.value, [0, 1], [c.onSurfaceVariant, '#FFFFFF']),
    transform: [{ scale: interpolate(fgProgress.value, [0, 1], [0.96, 1.03]) }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: c.surfaceVariant, borderColor: c.outline }]}
    >
      <View
        style={styles.measureLayer}
        onLayout={(event) => {
          const innerWidth = event.nativeEvent.layout.width - 6;
          if (innerWidth > 0) {
            setPillWidth(innerWidth / 2);
            if (!trackMeasured) {
              offset.value = mode === 'STAFF' ? innerWidth / 2 : 0;
              setTrackMeasured(true);
            }
          }
        }}
      />
      {pillWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, { width: pillWidth }, indicatorStyle]}
        />
      ) : null}

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="Owner Login"
        accessibilityState={{ selected: mode === 'OWNER' }}
        onPress={() => onChange('OWNER')}
        style={styles.option}
      >
        <Icon name="admin-panel-settings" size={20} color={mode === 'OWNER' ? '#FFFFFF' : c.onSurfaceVariant} />
        <Animated.Text style={[typography.labelLarge, ownerLabelStyle]} numberOfLines={1}>
          Owner Login
        </Animated.Text>
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="Staff Login"
        accessibilityState={{ selected: mode === 'STAFF' }}
        onPress={() => onChange('STAFF')}
        style={styles.option}
      >
        <Icon name="badge" size={20} color={mode === 'STAFF' ? '#FFFFFF' : c.onSurfaceVariant} />
        <Animated.Text style={[typography.labelLarge, staffLabelStyle]} numberOfLines={1}>
          Staff Login
        </Animated.Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    padding: 3,
    minHeight: 54,
    position: 'relative',
  },
  measureLayer: {
    position: 'absolute',
    left: 3,
    right: 3,
    top: 0,
    bottom: 0,
  },
  indicator: {
    position: 'absolute',
    left: 3,
    top: 3,
    bottom: 3,
    borderRadius: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  option: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
    zIndex: 1,
  },
});

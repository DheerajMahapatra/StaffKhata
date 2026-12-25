import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Icon } from './Icon';

interface IconButtonProps {
  icon: string;
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** 48×48dp accessible icon button. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color,
  backgroundColor,
  borderColor,
  size = 48,
  iconSize = 22,
  disabled = false,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: Math.min(16, size / 2.6),
          backgroundColor: backgroundColor ?? 'transparent',
          borderWidth: borderColor ? 1 : 0,
          borderColor: borderColor ?? 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.65 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={color ?? theme.colors.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { hapticSelection } from '@/utils/haptics';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface FilterChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: string;
  accessibilityLabel?: string;
  selectedBackground?: string;
  selectedForeground?: string;
  unselectedBackground?: string;
  unselectedForeground?: string;
  style?: StyleProp<ViewStyle>;
  height?: number;
  testID?: string;
}

/** 48dp high filter chip with accessible selected state. */
export function FilterChip({
  label,
  selected,
  onPress,
  icon,
  accessibilityLabel,
  selectedBackground,
  selectedForeground,
  unselectedBackground,
  unselectedForeground,
  style,
  height = 48,
  testID,
}: FilterChipProps) {
  const theme = useTheme();
  const c = theme.colors;
  const bg = selected
    ? selectedBackground ?? c.primary
    : unselectedBackground ?? c.surface;
  const fg = selected
    ? selectedForeground ?? c.onPrimary
    : unselectedForeground ?? c.onSurfaceVariant;
  const border = selected ? bg : c.outline;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          minHeight: 48,
          borderRadius: 14,
          backgroundColor: bg,
          borderColor: border,
          opacity: pressed ? 0.78 : 1,
        },
        !selected && {
          shadowColor: theme.colors.shadow,
          shadowOpacity: theme.dark ? 0 : 0.04,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 1 },
          elevation: theme.dark ? 0 : 1,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Txt variant="labelLarge" color={fg} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
});

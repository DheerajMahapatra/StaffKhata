import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

export type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tonal'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'dangerOutline'
  | 'success'
  | 'successOutline'
  | 'bank';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  icon?: string;
  iconPosition?: 'left' | 'right';
  variant?: AppButtonVariant;
  /** Explicit overrides for branded/contextual buttons. */
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  disabled?: boolean;
  loading?: boolean;
  height?: number;
  radius?: number;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  iconSize?: number;
  accessibilityLabel?: string;
  testID?: string;
  numberOfLines?: number;
}

/** Shared 48dp+ action button used across all screens and dialogs. */
export function AppButton({
  label,
  onPress,
  icon,
  iconPosition = 'left',
  variant = 'primary',
  backgroundColor,
  textColor,
  borderColor,
  disabled = false,
  loading = false,
  height = 48,
  radius = 14,
  fullWidth,
  style,
  textStyle,
  iconSize = 20,
  accessibilityLabel,
  testID,
  numberOfLines = 1,
}: AppButtonProps) {
  const theme = useTheme();
  const c = theme.colors;

  let bg = c.primary;
  let fg = c.onPrimary;
  let border = 'transparent';
  let borderWidth = 0;

  switch (variant) {
    case 'secondary':
      bg = c.secondary;
      fg = c.onSecondary;
      break;
    case 'tonal':
      bg = c.primaryContainer;
      fg = c.onPrimaryContainer;
      break;
    case 'outline':
      bg = 'transparent';
      fg = c.primary;
      border = c.primary;
      borderWidth = 1.5;
      break;
    case 'ghost':
      bg = 'transparent';
      fg = c.primary;
      break;
    case 'danger':
      bg = c.danger;
      fg = c.onDanger;
      break;
    case 'dangerOutline':
      bg = 'transparent';
      fg = c.danger;
      border = c.danger;
      borderWidth = 1.5;
      break;
    case 'success':
      bg = c.presentFg;
      fg = theme.dark ? '#052E16' : '#FFFFFF';
      break;
    case 'successOutline':
      bg = theme.dark ? 'rgba(74, 222, 128, 0.08)' : 'transparent';
      fg = c.presentFg;
      border = c.presentFg;
      borderWidth = 1.5;
      break;
    case 'bank':
      bg = c.bankButton;
      fg = c.onBankButton;
      break;
    case 'primary':
    default:
      break;
  }

  if (backgroundColor) bg = backgroundColor;
  if (textColor) fg = textColor;
  if (borderColor) {
    border = borderColor;
    borderWidth = 1.5;
  }
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          minHeight: 48,
          borderRadius: radius,
          backgroundColor: bg,
          borderColor: border,
          borderWidth,
          opacity: disabled ? 0.45 : pressed ? 0.86 : 1,
          width: fullWidth ? '100%' : undefined,
          paddingHorizontal: icon ? 14 : 16,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon && iconPosition === 'left' ? <Icon name={icon} size={iconSize} color={fg} /> : null}
          <Txt
            variant="labelLarge"
            color={fg}
            numberOfLines={numberOfLines}
            style={[styles.label, textStyle]}
          >
            {label}
          </Txt>
          {icon && iconPosition === 'right' ? <Icon name={icon} size={iconSize} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
});

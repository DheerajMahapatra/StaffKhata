import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

type NoticeTone = 'error' | 'info' | 'warning' | 'success';

interface NoticeProps {
  tone?: NoticeTone;
  message: string;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  action?: React.ReactNode;
}

export function Notice({ tone = 'info', message, icon, style, action }: NoticeProps) {
  const theme = useTheme();
  const c = theme.colors;
  const palette =
    tone === 'error'
      ? { bg: c.dangerBg, border: c.dangerBorder, fg: c.danger, icon: icon ?? 'error-outline' }
      : tone === 'warning'
        ? { bg: c.secondaryContainer, border: c.pendingBorder, fg: c.onSecondaryContainer, icon: icon ?? 'warning-amber' }
        : tone === 'success'
          ? { bg: c.presentBg, border: c.presentBorder, fg: c.presentFg, icon: icon ?? 'check-circle' }
          : { bg: c.primaryContainer, border: c.outline, fg: c.onPrimaryContainer, icon: icon ?? 'info-outline' };

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      accessibilityRole="alert"
    >
      <Icon name={palette.icon} size={18} color={palette.fg} />
      <Txt variant="bodySmall" color={palette.fg} style={styles.text}>
        {message}
      </Txt>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  text: {
    flex: 1,
    lineHeight: 17,
  },
});

import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { IMAGES } from '@/assets';
import { useTheme } from '@/theme';
import { AppButton } from './ui/AppButton';
import { Txt } from './ui/Txt';

interface EmptyStateCardProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: string;
  compact?: boolean;
}

/** Empty staff state with the bundled clipboard illustration. */
export function EmptyStateCard({
  title,
  message,
  actionLabel,
  onAction,
  actionIcon = 'person-add',
  compact = false,
}: EmptyStateCardProps) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: c.surface,
          borderColor: c.outline,
          paddingVertical: compact ? 16 : 24,
          paddingHorizontal: compact ? 16 : 20,
        },
      ]}
    >
      <Image
        source={IMAGES.emptyStaff}
        accessibilityIgnoresInvertColors
        style={[
          styles.image,
          {
            borderColor: c.outline,
            width: compact ? 84 : 132,
            height: compact ? 84 : 132,
            marginBottom: compact ? 8 : 14,
          },
        ]}
        resizeMode="cover"
      />
      <Txt
        variant="titleLarge"
        style={[styles.title, compact && { marginBottom: 4 }]}
        accessibilityRole="header"
      >
        {title}
      </Txt>
      <Txt
        variant="bodyMedium"
        color={c.onSurfaceVariant}
        style={[styles.message, compact && { marginBottom: 12 }]}
      >
        {message}
      </Txt>
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          icon={actionIcon}
          onPress={onAction}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 18,
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  image: {
    borderRadius: 18,
    marginBottom: 14,
  },
  title: {
    textAlign: 'center',
    marginBottom: 5,
  },
  message: {
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: 16,
  },
  action: {
    minWidth: 170,
  },
});

import React from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Txt } from '@/components/ui/Txt';
import { useTheme } from '@/theme';

export const OWNER_CONTENT_MAX = 760;
export const PORTAL_CONTENT_MAX = 720;

interface PageScrollProps {
  children: React.ReactNode;
  maxWidth?: number;
  bottomInset?: number;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
}

/** Shared page scroll area — content is centered and capped at 760dp (owner) / 720dp (portal). */
export function PageScroll({
  children,
  maxWidth = OWNER_CONTENT_MAX,
  bottomInset = 132,
  contentStyle,
  style,
  refreshControl,
  keyboardShouldPersistTaps = 'handled',
}: PageScrollProps) {
  const theme = useTheme();
  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: theme.colors.background }, style]}
      contentContainerStyle={[
        styles.content,
        { maxWidth, paddingBottom: bottomInset },
        contentStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function PageHeader({ title, subtitle, eyebrow, right, style }: PageHeaderProps) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.header, style]}>
      <View style={styles.headerText}>
        {eyebrow ? (
          <View style={styles.eyebrowRow}>
            <View style={[styles.eyebrowDot, { backgroundColor: c.secondary }]} />
            <Txt variant="labelSmall" color={c.onSurfaceVariant} style={styles.eyebrow}>
              {eyebrow.toUpperCase()}
            </Txt>
          </View>
        ) : null}
        <Txt variant="headlineMedium" style={styles.title} accessibilityRole="header">
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={styles.subtitle}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
  },
  headerRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingTop: 4,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  eyebrow: {
    letterSpacing: 1.1,
  },
  title: {
    marginBottom: 2,
  },
  subtitle: {
    marginTop: 1,
  },
});

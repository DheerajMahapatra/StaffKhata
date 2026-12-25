import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme';
import { Icon } from './ui/Icon';
import { Txt } from './ui/Txt';

export interface HeroStat {
  label: string;
  value: string;
  icon?: string;
}

interface HeroCardProps {
  label: string;
  value: string;
  caption?: string;
  stats?: HeroStat[];
  gradient?: readonly [string, string];
  icon?: string;
  valueColor?: string;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

/** Gradient summary card used at the top of Attendance, Hisab, Payments and portal. */
export function HeroCard({
  label,
  value,
  caption,
  stats = [],
  gradient,
  icon,
  valueColor,
  style,
  compact = false,
}: HeroCardProps) {
  const theme = useTheme();
  const colors = gradient ?? ([theme.colors.heroFrom, theme.colors.heroTo] as const);

  return (
    <View style={[styles.shadow, { shadowColor: theme.colors.shadow }, style]}>
      <LinearGradient
        colors={[colors[0], colors[1]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, { padding: compact ? 16 : 18 }]}
      >
        <View pointerEvents="none" style={styles.decorTop} />
        <View pointerEvents="none" style={styles.decorBottom} />

        <View style={styles.labelRow}>
          <Txt variant="labelSmall" color={theme.colors.onHeroMuted} style={styles.label} numberOfLines={2}>
            {label.toUpperCase()}
          </Txt>
          {icon ? (
            <View style={[styles.iconBadge, { backgroundColor: theme.colors.heroChip }]}>
              <Icon name={icon} size={18} color={theme.colors.onHero} />
            </View>
          ) : null}
        </View>

        <Txt
          variant="displaySmall"
          color={valueColor ?? theme.colors.onHero}
          style={[styles.value, compact && { fontSize: 26, lineHeight: 32 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {value}
        </Txt>

        {caption ? (
          <Txt variant="bodySmall" color={theme.colors.onHeroMuted} style={styles.caption}>
            {caption}
          </Txt>
        ) : null}

        {stats.length > 0 ? (
          <View style={styles.statsWrap}>
            {stats.map((stat) => (
              <View
                key={stat.label}
                style={[styles.stat, { backgroundColor: theme.colors.heroChip }]}
              >
                {stat.icon ? <Icon name={stat.icon} size={14} color={theme.colors.onHeroMuted} /> : null}
                <Txt variant="labelSmall" color={theme.colors.onHeroMuted} style={styles.statLabel}>
                  {stat.label.toUpperCase()}
                </Txt>
                <Txt variant="labelLarge" color={theme.colors.onHero} style={styles.statValue}>
                  {stat.value}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 22,
    marginBottom: 12,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  card: {
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  decorTop: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -54,
    top: -74,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  decorBottom: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -44,
    bottom: -62,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    letterSpacing: 1.1,
    flexShrink: 1,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    marginTop: 4,
    letterSpacing: -0.6,
  },
  caption: {
    marginTop: 3,
  },
  statsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    minHeight: 30,
  },
  statLabel: {
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 13,
  },
});

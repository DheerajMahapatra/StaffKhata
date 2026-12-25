import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { formatMonthTitle } from '@/utils/khata';
import { hapticSelection } from '@/utils/haptics';
import { cycleBounds, cycleMonthKey, type Cycle, type CyclePart } from '@/utils/keys';
import { IconButton } from './ui/IconButton';
import { Txt } from './ui/Txt';

interface CycleHeaderBarProps {
  cycle: Cycle;
  onChangeMonth: (delta: number) => void;
  onChangePart: (part: CyclePart) => void;
  style?: StyleProp<ViewStyle>;
}

/** Shared month + Part 1 / Part 2 selector card. */
export function CycleHeaderBar({ cycle, onChangeMonth, onChangePart, style }: CycleHeaderBarProps) {
  const theme = useTheme();
  const c = theme.colors;
  const bounds = cycleBounds(cycle);
  const range = cycle.part === 1 ? '1 – 15' : `16 – ${bounds.daysInMonth}`;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.outline },
        style,
      ]}
    >
      <View style={styles.topRow}>
        <IconButton
          icon="keyboard-arrow-left"
          accessibilityLabel="Previous month"
          onPress={() => {
            hapticSelection();
            onChangeMonth(-1);
          }}
          color={c.primary}
          backgroundColor={c.surfaceVariant}
          size={48}
        />
        <View style={styles.monthBlock}>
          <Txt variant="titleLarge" style={styles.monthTitle} accessibilityRole="header">
            {formatMonthTitle(cycle.year, cycle.monthIndex)}
          </Txt>
          <Txt variant="bodySmall" color={c.onSurfaceVariant} style={styles.monthSub}>
            {bounds.daysInMonth} days in month · {range}
          </Txt>
        </View>
        <IconButton
          icon="keyboard-arrow-right"
          accessibilityLabel="Next month"
          onPress={() => {
            hapticSelection();
            onChangeMonth(1);
          }}
          color={c.primary}
          backgroundColor={c.surfaceVariant}
          size={48}
        />
      </View>

      <View style={[styles.track, { backgroundColor: c.track, borderColor: c.outline }]}>
        {([1, 2] as CyclePart[]).map((part) => {
          const active = cycle.part === part;
          const label = part === 1 ? 'Part 1 (1 – 15)' : `Part 2 (16 – ${bounds.daysInMonth})`;
          return (
            <Pressable
              key={part}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              onPress={() => {
                if (active) return;
                hapticSelection();
                onChangePart(part);
              }}
              style={({ pressed }) => [
                styles.segment,
                {
                  backgroundColor: active ? c.primary : 'transparent',
                  opacity: pressed && !active ? 0.7 : 1,
                },
              ]}
            >
              <Txt
                variant="labelLarge"
                color={active ? c.onPrimary : c.onSurfaceVariant}
                numberOfLines={1}
                style={styles.segmentLabel}
              >
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 10,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  monthBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  monthTitle: {
    textAlign: 'center',
  },
  monthSub: {
    textAlign: 'center',
    marginTop: 1,
  },
  track: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 2,
    marginTop: 8,
    gap: 2,
  },
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentLabel: {
    fontSize: 13,
  },
});

export function CycleLabel({ cycle }: { cycle: Cycle }) {
  return <Txt variant="bodySmall">{cycleMonthKey(cycle)}</Txt>;
}

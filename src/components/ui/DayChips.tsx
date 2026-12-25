import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { hapticSelection } from '@/utils/haptics';
import { Txt } from './Txt';

interface DayChipsProps {
  days: number[];
  value: number;
  onChange: (day: number) => void;
  accentColor?: string;
}

/** Wrapping 48×48 day selector used by advance/payment dialogs. */
export function DayChips({ days, value, onChange, accentColor }: DayChipsProps) {
  const theme = useTheme();
  const c = theme.colors;
  const accent = accentColor ?? c.primary;

  return (
    <View style={styles.grid}>
      {days.map((day) => {
        const selected = day === value;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={`Day ${day}`}
            accessibilityState={{ selected }}
            onPress={() => {
              hapticSelection();
              onChange(day);
            }}
            style={({ pressed }) => [
              styles.cell,
              {
                backgroundColor: selected ? accent : c.surfaceVariant,
                borderColor: selected ? accent : c.outline,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Txt
              variant="labelLarge"
              color={selected ? (accent === c.primary ? c.onPrimary : '#FFFFFF') : c.onSurfaceVariant}
              style={{ fontSize: 14 }}
            >
              {day}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  cell: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

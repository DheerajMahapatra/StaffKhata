import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { FilterChip } from '@/components/ui/FilterChip';
import type { HistoryScope } from '@/types/khata';
import {
  cycleBounds,
  cycleHalfKey,
  cycleMonthKey,
  parseMonthKey,
  type Cycle,
} from '@/utils/keys';
import { formatMonthTitle } from '@/utils/khata';

interface ScopeSelectorProps {
  scope: HistoryScope;
  onChange: (scope: HistoryScope) => void;
  cycle: Cycle;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function ScopeSelector({ scope, onChange, cycle, accentColor, style }: ScopeSelectorProps) {
  const options: { value: HistoryScope; label: string; icon: string }[] = [
    { value: 'PART', label: `Part ${cycle.part}`, icon: 'fact-check' },
    { value: 'MONTH', label: 'Month', icon: 'calendar-month' },
    { value: 'ALL', label: 'All', icon: 'history' },
  ];
  return (
    <View style={[styles.row, style]}>
      {options.map((option) => (
        <FilterChip
          key={option.value}
          label={option.label}
          icon={option.icon}
          selected={scope === option.value}
          onPress={() => onChange(option.value)}
          selectedBackground={accentColor}
          style={styles.chip}
          height={48}
        />
      ))}
    </View>
  );
}

export function scopeDescription(scope: HistoryScope, cycle: Cycle): string {
  if (scope === 'ALL') {
    return 'All attendance months and every advance / payment entry on record.';
  }
  if (scope === 'MONTH') {
    const monthKey = cycleMonthKey(cycle);
    const { year, monthIndex } = parseMonthKey(monthKey);
    return `Whole month · ${formatMonthTitle(year, monthIndex)} (${monthKey}).`;
  }
  const bounds = cycleBounds(cycle);
  return `Part ${cycle.part} · days ${bounds.fromDay}–${bounds.toDay} · entries tagged ${cycleHalfKey(cycle)}.`;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 10,
  },
  chip: {
    flex: 1,
    paddingHorizontal: 6,
  },
});

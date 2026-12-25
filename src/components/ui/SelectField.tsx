import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { hapticSelection } from '@/utils/haptics';
import { Icon } from './Icon';
import { Txt } from './Txt';

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface SelectFieldProps {
  label?: string;
  value: string | null;
  placeholder: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  error?: string | null;
  hint?: string;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Inline expanding dropdown — no nested modal required. */
export function SelectField({
  label,
  value,
  placeholder,
  options,
  onSelect,
  error,
  hint,
  accentColor,
  style,
  testID,
}: SelectFieldProps) {
  const theme = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const accent = accentColor ?? c.primary;
  const selected = options.find((option) => option.value === value);

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.label}>
          {label}
        </Txt>
      ) : null}
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Select'}: ${selected?.label ?? placeholder}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          hapticSelection();
          setOpen((previous) => !previous);
        }}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: c.fieldBg,
            borderColor: error ? c.danger : open ? accent : c.outlineVariant,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Txt
          variant="bodyLarge"
          color={selected ? c.onBackground : c.inputPlaceholder}
          style={styles.valueText}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </Txt>
        <Icon name={open ? 'expand-less' : 'expand-more'} size={22} color={c.onSurfaceVariant} />
      </Pressable>

      {open ? (
        <View
          style={[
            styles.menu,
            { backgroundColor: c.surface, borderColor: c.outline, shadowColor: c.shadow },
          ]}
        >
          {options.length === 0 ? (
            <Txt variant="bodyMedium" color={c.mutedInk} style={styles.empty}>
              No options available
            </Txt>
          ) : (
            options.map((option) => {
              const isSelected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={option.label}
                  onPress={() => {
                    hapticSelection();
                    onSelect(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: isSelected
                        ? c.primaryContainer
                        : pressed
                          ? c.surfaceVariant
                          : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.optionText}>
                    <Txt
                      variant="labelLarge"
                      color={isSelected ? c.onPrimaryContainer : c.onBackground}
                    >
                      {option.label}
                    </Txt>
                    {option.subtitle ? (
                      <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                        {option.subtitle}
                      </Txt>
                    ) : null}
                  </View>
                  {isSelected ? <Icon name="check" size={20} color={c.primary} /> : null}
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}

      {error ? (
        <Txt variant="bodySmall" color={c.danger} style={styles.helper}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="bodySmall" color={c.mutedInk} style={styles.helper}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    marginBottom: 6,
    marginLeft: 2,
  },
  field: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  valueText: {
    flex: 1,
  },
  menu: {
    marginTop: 6,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  option: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionText: {
    flex: 1,
    gap: 1,
  },
  empty: {
    padding: 14,
  },
  helper: {
    marginTop: 5,
    marginLeft: 2,
  },
});

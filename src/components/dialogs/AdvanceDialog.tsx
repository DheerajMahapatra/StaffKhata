import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { AppButton } from '@/components/ui/AppButton';
import { DayChips } from '@/components/ui/DayChips';
import { FilterChip } from '@/components/ui/FilterChip';
import { FormInput } from '@/components/ui/FormInput';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { SelectField } from '@/components/ui/SelectField';
import { Txt } from '@/components/ui/Txt';
import { useCycle } from '@/providers/CycleProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { useTheme } from '@/theme';
import type { AdvanceEntry, AdvanceType } from '@/types/khata';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  cycleBounds,
  getDateKey,
  getHalfKey,
  getPartFromHalfKey,
  parseDateKey,
  parseMonthKey,
} from '@/utils/keys';
import { formatDateShort, formatINR } from '@/utils/khata';

interface AdvanceDialogProps {
  staffId?: string;
  entry?: AdvanceEntry;
  onClose: () => void;
}

export const QUICK_ADVANCE_REASONS = [
  'Room rent',
  'Rashan',
  'Medical',
  'Festival',
  'Travel',
  'Family need',
];

export function AdvanceDialog({ staffId: presetStaffId, entry, onClose }: AdvanceDialogProps) {
  const theme = useTheme();
  const c = theme.colors;
  const { data, saveAdvance } = useOwnerData();
  const { cycle, monthKey: activeMonthKey, selectedDay } = useCycle();
  const { showToast } = useToast();

  const staffList = useMemo(
    () =>
      [...data.staff].sort((a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
      ),
    [data.staff],
  );

  const editing = Boolean(entry);
  const monthKey = entry?.monthKey ?? activeMonthKey;
  const part = entry ? getPartFromHalfKey(entry.halfKey) : cycle.part;
  const halfKey = entry?.halfKey ?? getHalfKey(monthKey, part);
  const { year, monthIndex } = parseMonthKey(monthKey);
  const bounds = useMemo(
    () => cycleBounds({ year, monthIndex, part }),
    [year, monthIndex, part],
  );

  const initialDay = entry
    ? Math.min(Math.max(parseDateKey(entry.dateKey).day, bounds.fromDay), bounds.toDay)
    : Math.min(Math.max(selectedDay, bounds.fromDay), bounds.toDay);

  const [selectedStaffId, setSelectedStaffId] = useState(
    entry?.staffId ?? presetStaffId ?? staffList[0]?.id ?? '',
  );
  const [type, setType] = useState<AdvanceType>(entry?.type ?? 'TAKEN');
  const [amount, setAmount] = useState(entry ? String(entry.amount) : '');
  const [reason, setReason] = useState(entry?.reason ?? '');
  const [day, setDay] = useState(initialDay);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dateKey = getDateKey(year, monthIndex, day);
  const dateLabel = formatDateShort(dateKey);

  const staffOptions = staffList.map((member) => ({
    value: member.id,
    label: member.name,
    subtitle: `${formatINR(member.dailyRate)}/day${member.role ? ` · ${member.role}` : ''}`,
  }));

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    if (!data.staff.length) {
      setError('Add a staff member before recording an advance.');
      return;
    }
    if (!selectedStaffId) {
      setError('Select a staff member.');
      return;
    }
    const numericAmount = Math.round(Number(amount.replace(/[^\d]/g, '')));
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      setError('Enter a valid amount of at least ₹1.');
      return;
    }
    if (!reason.trim()) {
      setError('Exact reason is required for every advance entry.');
      return;
    }

    setSaving(true);
    try {
      await saveAdvance(
        {
          staffId: selectedStaffId,
          monthKey,
          halfKey,
          dateKey,
          type,
          amount: numericAmount,
          reason: reason.trim(),
        },
        entry?.id,
      );
      hapticSuccess();
      showToast(
        `${type === 'TAKEN' ? 'Liya' : 'Jama'} ${editing ? 'updated' : 'recorded'} · ${formatINR(numericAmount)}`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the advance entry.');
    } finally {
      setSaving(false);
    }
  };

  const typeOptions: { value: AdvanceType; label: string; hint: string; icon: string }[] = [
    { value: 'TAKEN', label: 'Liya (−)', hint: 'Taken by staff', icon: 'arrow-upward' },
    { value: 'REPAID', label: 'Jama (+)', hint: 'Repaid by staff', icon: 'arrow-downward' },
  ];

  return (
    <AppDialog
      title={editing ? 'Edit Advance Entry' : 'Advance / Jama'}
      subtitle={`${part === 1 ? 'Part 1 (1–15)' : 'Part 2 (16–month end)'} · ${dateLabel}`}
      icon="swap-vert"
      iconBackground={c.dangerBg}
      iconColor={c.danger}
      onClose={onClose}
      footer={
        <>
          <AppButton
            label="Cancel"
            variant="ghost"
            onPress={onClose}
            style={{ flex: 1 }}
            disabled={saving}
          />
          <AppButton
            label={editing ? 'Save Changes' : 'Save Advance'}
            icon="save"
            onPress={handleSave}
            loading={saving}
            disabled={!staffList.length}
            style={{ flex: 1.3 }}
          />
        </>
      }
    >
      {error ? <Notice tone="error" message={error} /> : null}

      {staffList.length === 0 ? (
        <Notice
          tone="warning"
          message="No staff members yet. Close this dialog and add a staff member from the Staff tab first."
        />
      ) : null}

      <SelectField
        label="Staff member"
        value={selectedStaffId || null}
        placeholder="Select staff"
        options={staffOptions}
        onSelect={setSelectedStaffId}
        testID="advance-staff-select"
      />

      <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.fieldLabel}>
        ENTRY TYPE
      </Txt>
      <View style={styles.typeRow}>
        {typeOptions.map((option) => {
          const active = type === option.value;
          const activeBg = option.value === 'TAKEN' ? c.danger : c.presentFg;
          const activeFg = option.value === 'TAKEN' ? c.onDanger : theme.dark ? '#052E16' : '#FFFFFF';
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${option.label} — ${option.hint}`}
              onPress={() => {
                hapticSelection();
                setType(option.value);
              }}
              style={({ pressed }) => [
                styles.typeButton,
                {
                  backgroundColor: active ? activeBg : c.surfaceVariant,
                  borderColor: active ? activeBg : c.outline,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <Icon
                name={option.icon}
                size={19}
                color={active ? activeFg : option.value === 'TAKEN' ? c.danger : c.presentFg}
              />
              <View style={{ flex: 1 }}>
                <Txt
                  variant="labelLarge"
                  color={active ? activeFg : c.onBackground}
                  numberOfLines={1}
                >
                  {option.label}
                </Txt>
                <Txt
                  variant="labelSmall"
                  color={active ? activeFg : c.onSurfaceVariant}
                  numberOfLines={1}
                >
                  {option.hint}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>

      <FormInput
        label="Amount (₹) *"
        value={amount}
        onChangeText={(value) => setAmount(value.replace(/[^\d]/g, ''))}
        placeholder="e.g. 2000"
        icon="currency-rupee"
        keyboardType="number-pad"
        maxLength={8}
        testID="advance-amount-input"
      />

      <FormInput
        label="Reason *"
        value={reason}
        onChangeText={setReason}
        placeholder="Exact reason, e.g. Room rent"
        icon="edit-note"
        autoCapitalize="sentences"
        maxLength={160}
        style={{ marginBottom: 8 }}
        testID="advance-reason-input"
      />

      <View style={styles.quickWrap}>
        {QUICK_ADVANCE_REASONS.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={reason.trim().toLowerCase() === item.toLowerCase()}
            onPress={() => {
              setReason(reason.trim().toLowerCase() === item.toLowerCase() ? '' : item);
            }}
            selectedBackground={c.danger}
            selectedForeground={c.onDanger}
            style={styles.quickChip}
            height={48}
          />
        ))}
      </View>

      <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.fieldLabel}>
        DATE · {dateLabel.toUpperCase()} (PART {part})
      </Txt>
      <DayChips days={bounds.days} value={day} onChange={setDay} accentColor={c.danger} />

      <View style={styles.formulaNote}>
        <Icon name="info-outline" size={16} color={c.onSurfaceVariant} />
        <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
          Liya increases the deduction from Baki. Jama adds back to what you owe.
        </Txt>
      </View>
    </AppDialog>
  );
}

const styles = StyleSheet.create({
  fieldLabel: {
    letterSpacing: 0.7,
    marginBottom: 8,
    marginLeft: 2,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  typeButton: {
    flex: 1,
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  quickChip: {
    paddingHorizontal: 12,
  },
  formulaNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 14,
  },
});

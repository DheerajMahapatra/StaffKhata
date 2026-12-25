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
import type { CashPayment, PaymentMode } from '@/types/khata';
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

interface PaymentDialogProps {
  staffId?: string;
  entry?: CashPayment;
  mode?: PaymentMode;
  onClose: () => void;
}

export const QUICK_PAYMENT_NOTES = [
  'Salary',
  'Weekly payout',
  'Advance settlement',
  'Bonus',
  'Other',
];

export function PaymentDialog({ staffId: presetStaffId, entry, mode: presetMode, onClose }: PaymentDialogProps) {
  const theme = useTheme();
  const c = theme.colors;
  const { data, savePayment } = useOwnerData();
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
  const [mode, setMode] = useState<PaymentMode>(entry?.mode ?? presetMode ?? 'CASH');
  const [amount, setAmount] = useState(entry ? String(entry.amount) : '');
  const [note, setNote] = useState(entry?.note ?? '');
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
      setError('Add a staff member before recording a payment.');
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

    setSaving(true);
    try {
      await savePayment(
        {
          staffId: selectedStaffId,
          monthKey,
          halfKey,
          dateKey,
          mode,
          amount: numericAmount,
          note: note.trim(),
        },
        entry?.id,
      );
      hapticSuccess();
      showToast(
        `${mode === 'CASH' ? 'Cash' : 'Bank'} payment ${editing ? 'updated' : 'recorded'} · ${formatINR(numericAmount)}`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the payment.');
    } finally {
      setSaving(false);
    }
  };

  const modeOptions: { value: PaymentMode; label: string; icon: string }[] = [
    { value: 'CASH', label: 'Cash', icon: 'payments' },
    { value: 'BANK', label: 'Bank / UPI', icon: 'account-balance' },
  ];

  return (
    <AppDialog
      title={editing ? 'Edit Payment' : mode === 'BANK' ? 'Bank / UPI Payment' : 'Cash Payment'}
      subtitle={`${part === 1 ? 'Part 1 (1–15)' : 'Part 2 (16–month end)'} · ${dateLabel}`}
      icon={mode === 'BANK' ? 'account-balance' : 'payments'}
      iconBackground={mode === 'BANK' ? c.depositedBg : c.primaryContainer}
      iconColor={mode === 'BANK' ? c.depositedFg : c.primary}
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
            label={editing ? 'Save Changes' : 'Save Payment'}
            icon="save"
            onPress={handleSave}
            loading={saving}
            disabled={!staffList.length}
            style={{ flex: 1.3 }}
            backgroundColor={mode === 'BANK' ? c.bankButton : c.primary}
            textColor={mode === 'BANK' ? c.onBankButton : c.onPrimary}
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
        label="Paid to"
        value={selectedStaffId || null}
        placeholder="Select staff"
        options={staffOptions}
        onSelect={setSelectedStaffId}
        accentColor={mode === 'BANK' ? c.bankButton : c.primary}
        testID="payment-staff-select"
      />

      <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.fieldLabel}>
        PAYMENT MODE
      </Txt>
      <View style={styles.modeRow}>
        {modeOptions.map((option) => {
          const active = mode === option.value;
          const activeBg = option.value === 'BANK' ? c.bankButton : c.primary;
          const activeFg = option.value === 'BANK' ? c.onBankButton : c.onPrimary;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.label}
              onPress={() => {
                hapticSelection();
                setMode(option.value);
              }}
              style={({ pressed }) => [
                styles.modeButton,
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
                color={active ? activeFg : option.value === 'BANK' ? c.depositedFg : c.primary}
              />
              <Txt variant="labelLarge" color={active ? activeFg : c.onBackground}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <FormInput
        label="Amount (₹) *"
        value={amount}
        onChangeText={(value) => setAmount(value.replace(/[^\d]/g, ''))}
        placeholder="e.g. 3000"
        icon="currency-rupee"
        keyboardType="number-pad"
        maxLength={8}
        testID="payment-amount-input"
      />

      <FormInput
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Optional note, e.g. Weekly payout"
        icon="sticky-note-2"
        autoCapitalize="sentences"
        maxLength={120}
        style={{ marginBottom: 8 }}
        testID="payment-note-input"
      />

      <View style={styles.quickWrap}>
        {QUICK_PAYMENT_NOTES.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={note.trim().toLowerCase() === item.toLowerCase()}
            onPress={() => setNote(note.trim().toLowerCase() === item.toLowerCase() ? '' : item)}
            selectedBackground={mode === 'BANK' ? c.bankButton : c.primary}
            selectedForeground={mode === 'BANK' ? c.onBankButton : c.onPrimary}
            style={styles.quickChip}
            height={48}
          />
        ))}
      </View>

      <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.fieldLabel}>
        DATE · {dateLabel.toUpperCase()} (PART {part})
      </Txt>
      <DayChips
        days={bounds.days}
        value={day}
        onChange={setDay}
        accentColor={mode === 'BANK' ? c.bankButton : c.primary}
      />

      <View style={styles.formulaNote}>
        <Icon name="info-outline" size={16} color={c.onSurfaceVariant} />
        <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
          {mode === 'BANK'
            ? 'Bank / UPI payments are tracked separately from cash in Baki.'
            : 'Cash payments reduce the remaining Baki for this cycle.'}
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
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  modeButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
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

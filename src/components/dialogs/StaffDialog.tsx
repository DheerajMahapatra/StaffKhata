import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { AppButton } from '@/components/ui/AppButton';
import { FormInput } from '@/components/ui/FormInput';
import { Notice } from '@/components/ui/Notice';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import type { StaffMember } from '@/types/khata';
import { hapticSuccess } from '@/utils/haptics';
import { isValidPhoneInput } from '@/utils/keys';
import { formatINR } from '@/utils/khata';

interface StaffDialogProps {
  staff?: StaffMember;
  onClose: () => void;
}

const QUICK_ROLES = ['Helper', 'Cook', 'Tailor', 'Driver', 'Sales'];

export function StaffDialog({ staff, onClose }: StaffDialogProps) {
  const { saveStaff } = useOwnerData();
  const { showToast } = useToast();

  const [name, setName] = useState(staff?.name ?? '');
  const [phone, setPhone] = useState(staff?.phone ?? '');
  const [role, setRole] = useState(staff?.role ?? '');
  const [dailyRate, setDailyRate] = useState(staff ? String(staff.dailyRate) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const editing = Boolean(staff);

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const rateNumber = Number(dailyRate.replace(/[^\d.]/g, ''));

    if (!cleanName) {
      setError('Staff name is required.');
      return;
    }
    if (!isValidPhoneInput(cleanPhone)) {
      setError('Phone number must have 7–15 digits (or stay empty).');
      return;
    }
    if (!Number.isFinite(rateNumber) || rateNumber < 1 || rateNumber > 100000) {
      setError('Enter a daily rate between ₹1 and ₹1,00,000.');
      return;
    }

    setSaving(true);
    try {
      await saveStaff(
        {
          name: cleanName,
          role: role.trim(),
          phone: cleanPhone,
          dailyRate: Math.round(rateNumber),
        },
        staff?.id,
      );
      hapticSuccess();
      showToast(
        editing ? `${cleanName} updated` : `${cleanName} added · ${formatINR(Math.round(rateNumber))}/day`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save staff member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog
      title={editing ? 'Edit Staff Member' : 'Add Staff Member'}
      subtitle={
        editing
          ? 'Update name, role, phone or daily wage.'
          : 'Staff can use Shop code + Phone to open the read-only portal after you sync.'
      }
      icon={editing ? 'edit' : 'person-add'}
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
            label={editing ? 'Save Changes' : 'Add Staff'}
            icon="save"
            onPress={handleSave}
            loading={saving}
            style={{ flex: 1.3 }}
          />
        </>
      }
    >
      {error ? <Notice tone="error" message={error} /> : null}

      <FormInput
        label="Staff name *"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ramesh Kumar"
        icon="person"
        autoCapitalize="words"
        maxLength={60}
        testID="staff-name-input"
      />

      <FormInput
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        placeholder="e.g. 9876543210"
        icon="phone"
        keyboardType="phone-pad"
        maxLength={20}
        hint="7–15 digits. Optional, but needed for the staff phone login and portal."
        testID="staff-phone-input"
      />

      <View style={styles.chipsBlock}>
        <FormInput
          label="Role"
          value={role}
          onChangeText={setRole}
          placeholder="Helper / Cook / Tailor"
          icon="work-outline"
          autoCapitalize="words"
          maxLength={40}
          style={{ marginBottom: 6 }}
          testID="staff-role-input"
        />
        <View style={styles.quickRow}>
          {QUICK_ROLES.map((item) => {
            const selected = role.trim().toLowerCase() === item.toLowerCase();
            return (
              <AppButton
                key={item}
                label={item}
                variant={selected ? 'tonal' : 'outline'}
                height={48}
                radius={12}
                onPress={() => setRole(selected ? '' : item)}
                style={styles.quickChip}
                textStyle={{ fontSize: 13 }}
                accessibilityLabel={`Set role ${item}`}
              />
            );
          })}
        </View>
      </View>

      <FormInput
        label="Daily rate (₹) *"
        value={dailyRate}
        onChangeText={(value) => setDailyRate(value.replace(/[^\d]/g, ''))}
        placeholder="e.g. 500"
        icon="currency-rupee"
        keyboardType="number-pad"
        maxLength={6}
        suffix="/ day"
        hint="Gross wage = full days × rate + half days × ½ rate (rounded up to the nearest ₹1)."
        testID="staff-rate-input"
      />
    </AppDialog>
  );
}

const styles = StyleSheet.create({
  chipsBlock: {
    marginBottom: 0,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 12,
  },
  quickChip: {
    paddingHorizontal: 12,
    minHeight: 48,
  },
});

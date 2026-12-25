import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CycleHeaderBar } from '@/components/CycleHeaderBar';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { HeroCard } from '@/components/HeroCard';
import { PageHeader, PageScroll } from '@/components/layout/Page';
import { ScopeSelector, scopeDescription } from '@/components/ScopeSelector';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { FilterChip } from '@/components/ui/FilterChip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Txt } from '@/components/ui/Txt';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { fonts, useTheme } from '@/theme';
import type { CashPayment, HistoryScope, PaymentFilterMode } from '@/types/khata';
import { hapticSelection, hapticWarning } from '@/utils/haptics';
import { getPartFromHalfKey } from '@/utils/keys';
import {
  computeTotals,
  formatDateShort,
  formatINR,
  paymentsForScope,
  sortByDateDesc,
  sortStaff,
} from '@/utils/khata';

const MODE_FILTERS: { value: PaymentFilterMode; label: string; icon: string }[] = [
  { value: 'ALL', label: 'All', icon: 'list-alt' },
  { value: 'CASH', label: 'Cash', icon: 'payments' },
  { value: 'BANK', label: 'Bank', icon: 'account-balance' },
];

const COL = {
  date: 68,
  staff: 122,
  mode: 84,
  amount: 94,
  actions: 100,
};

export function PaymentsScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const { width } = useWindowDimensions();
  const { cycle, shiftMonth, setPart } = useCycle();
  const { data, deletePayment } = useOwnerData();
  const { openPaymentDialog, openStaffDialog, confirm } = useDialogs();
  const { showToast } = useToast();

  const [scope, setScope] = useState<HistoryScope>('PART');
  const [modeFilter, setModeFilter] = useState<PaymentFilterMode>('ALL');

  const staff = useMemo(
    () => sortStaff(data.staff.filter((member) => member.active !== false)),
    [data.staff],
  );
  const staffNames = useMemo(() => {
    const map = new Map<string, string>();
    data.staff.forEach((member) => map.set(member.id, member.name));
    return map;
  }, [data.staff]);

  const totals = useMemo(
    () =>
      computeTotals(staff, data.attendance, data.advances, data.payments, cycle, scope),
    [staff, data.attendance, data.advances, data.payments, cycle, scope],
  );

  const entries = useMemo(
    () =>
      sortByDateDesc(
        paymentsForScope(data.payments, cycle, scope, modeFilter).filter((entry) =>
          staff.some((member) => member.id === entry.staffId),
        ),
      ),
    [data.payments, cycle, scope, modeFilter, staff],
  );

  const visiblePaid =
    modeFilter === 'ALL' ? totals.cash + totals.bank : modeFilter === 'CASH' ? totals.cash : totals.bank;

  const heroLabel =
    modeFilter === 'CASH'
      ? 'Cash paid · this scope'
      : modeFilter === 'BANK'
        ? 'Bank / UPI paid · this scope'
        : 'Total paid · Cash + Bank';

  const tableWidth = Math.min(728, Math.max(width - 56, 640));

  const handleDelete = (entry: CashPayment) => {
    const staffName = staffNames.get(entry.staffId) ?? 'Staff';
    hapticWarning();
    confirm({
      title: 'Delete payment?',
      message: `${formatINR(entry.amount)} ${entry.mode === 'CASH' ? 'cash' : 'bank'} payment for ${staffName} on ${formatDateShort(entry.dateKey)} will be removed and Baki will be recalculated.`,
      confirmLabel: 'Delete Payment',
      icon: 'delete-outline',
      tone: 'danger',
      onConfirm: async () => {
        await deletePayment(entry.id);
        showToast('Payment deleted · Baki recalculated');
      },
    });
  };

  return (
    <PageScroll>
      <PageHeader
        eyebrow="StaffKhata · Payouts"
        title="Payments"
        subtitle="Cash and Bank / UPI payments with a combined, filterable history."
      />

      <CycleHeaderBar cycle={cycle} onChangeMonth={shiftMonth} onChangePart={setPart} />

      <ScopeSelector scope={scope} onChange={setScope} cycle={cycle} />

      <View style={styles.modeRow}>
        {MODE_FILTERS.map((option) => {
          const selected = modeFilter === option.value;
          return (
            <FilterChip
              key={option.value}
              label={option.label}
              icon={option.icon}
              selected={selected}
              onPress={() => setModeFilter(option.value)}
              selectedBackground={option.value === 'BANK' ? c.bankButton : c.primary}
              selectedForeground={option.value === 'BANK' ? c.onBankButton : c.onPrimary}
              style={styles.modeChip}
              height={48}
            />
          );
        })}
      </View>
      <Txt variant="bodySmall" color={c.onSurfaceVariant} style={styles.scopeNote}>
        {scopeDescription(scope, cycle)}
      </Txt>

      <HeroCard
        label={heroLabel}
        value={formatINR(visiblePaid)}
        icon="payments"
        caption={
          modeFilter === 'ALL'
            ? 'Cash + Bank / UPI payments minus advances already paid.'
            : modeFilter === 'CASH'
              ? 'Cash payouts recorded in this scope.'
              : 'Bank / UPI payouts recorded in this scope.'
        }
        stats={[
          { label: 'Baki', value: formatINR(totals.baki), icon: 'account-balance-wallet' },
          { label: 'Cash', value: formatINR(totals.cash), icon: 'payments' },
          { label: 'Bank', value: formatINR(totals.bank), icon: 'account-balance' },
          { label: 'Entries', value: String(entries.length), icon: 'receipt-long' },
        ]}
      />

      <View style={styles.actionRow}>
        <AppButton
          label="Cash Payment"
          icon="payments"
          onPress={() => openPaymentDialog({ mode: 'CASH' })}
          style={{ flex: 1, paddingHorizontal: 8, gap: 6 }}
          textStyle={{ fontSize: 13 }}
          iconSize={18}
          disabled={staff.length === 0}
        />
        <AppButton
          label="Bank Payment"
          icon="account-balance"
          variant="bank"
          onPress={() => openPaymentDialog({ mode: 'BANK' })}
          style={{ flex: 1, paddingHorizontal: 8, gap: 6 }}
          textStyle={{ fontSize: 13 }}
          iconSize={18}
          disabled={staff.length === 0}
        />
      </View>

      {staff.length === 0 ? (
        <EmptyStateCard
          title="No staff added yet"
          message="Add a staff member first. Then record cash or bank payments and see them in this combined history."
          actionLabel="Add Staff"
          onAction={() => openStaffDialog()}
        />
      ) : entries.length === 0 ? (
        <Animated.View key={`${scope}-${modeFilter}`} entering={FadeIn.duration(200)}>
          <Card style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: c.primaryContainer }]}>
              <Icon name="receipt-long" size={34} color={c.primary} />
            </View>
            <Txt variant="titleLarge" style={{ marginTop: 12, textAlign: 'center' }}>
              No payments in this view
            </Txt>
            <Txt
              variant="bodyMedium"
              color={c.onSurfaceVariant}
              style={{ textAlign: 'center', marginTop: 4, marginBottom: 14, maxWidth: 340 }}
            >
              Record a cash or bank payment, or switch the scope / mode filter above.
            </Txt>
            <View style={styles.emptyActions}>
              <AppButton
                label="Cash Payment"
                icon="payments"
                onPress={() => openPaymentDialog({ mode: 'CASH' })}
                style={{ flex: 1, paddingHorizontal: 8 }}
                textStyle={{ fontSize: 13 }}
              />
              <AppButton
                label="Bank Payment"
                icon="account-balance"
                variant="bank"
                onPress={() => openPaymentDialog({ mode: 'BANK' })}
                style={{ flex: 1, paddingHorizontal: 8 }}
                textStyle={{ fontSize: 13 }}
              />
            </View>
          </Card>
        </Animated.View>
      ) : (
        <Animated.View key={`${scope}-${modeFilter}`} entering={FadeIn.duration(200)}>
          <Card padded={false} style={styles.tableCard}>
            <View style={styles.tableTitleRow}>
              <View style={{ flex: 1 }}>
                <Txt variant="titleMedium">Combined payment history</Txt>
                <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                  {entries.length} entr{entries.length === 1 ? 'y' : 'ies'} · newest first
                </Txt>
              </View>
              <Icon name="history" size={20} color={c.onSurfaceVariant} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ width: tableWidth }}>
                {/* Header */}
                <View style={[styles.tableHeadRow, { backgroundColor: c.surfaceVariant }]}>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colDate, styles.headText]}>
                    DATE
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colStaff, styles.headText]}>
                    STAFF
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colMode, styles.headText]}>
                    MODE
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colNote, styles.headText]}>
                    NOTE
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colAmount, styles.headText]}>
                    AMOUNT
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.colActions, styles.headText]}>
                    ACTIONS
                  </Txt>
                </View>

                {entries.map((entry, index) => {
                  const isBank = entry.mode === 'BANK';
                  const modePalette = isBank
                    ? { fg: c.depositedFg, bg: c.depositedBg, border: c.depositedBorder }
                    : { fg: c.pendingFg, bg: c.pendingBg, border: c.pendingBorder };
                  const name = staffNames.get(entry.staffId) ?? 'Removed staff';
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.tableRow,
                        { borderTopColor: c.outline },
                        index % 2 === 1 && { backgroundColor: c.zebra },
                      ]}
                    >
                      <View style={styles.colDate}>
                        <Txt style={styles.dateText} numberOfLines={1}>
                          {formatDateShort(entry.dateKey)}
                        </Txt>
                        <Txt variant="labelSmall" color={c.mutedInk}>
                          Part {getPartFromHalfKey(entry.halfKey)}
                        </Txt>
                      </View>

                      <View style={styles.colStaff}>
                        <Txt variant="labelMedium" numberOfLines={1} style={{ fontSize: 12.5 }}>
                          {name}
                        </Txt>
                      </View>

                      <View style={styles.colMode}>
                        <View
                          style={[
                            styles.modeBadge,
                            { backgroundColor: modePalette.bg, borderColor: modePalette.border },
                          ]}
                        >
                          <Icon
                            name={isBank ? 'account-balance' : 'payments'}
                            size={13}
                            color={modePalette.fg}
                          />
                          <Txt variant="labelSmall" color={modePalette.fg} style={{ fontSize: 9.5 }}>
                            {isBank ? 'BANK' : 'CASH'}
                          </Txt>
                        </View>
                      </View>

                      <View style={styles.colNote}>
                        <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={2}>
                          {entry.note || '—'}
                        </Txt>
                      </View>

                      <View style={styles.colAmount}>
                        <Txt style={styles.amountText} numberOfLines={1} adjustsFontSizeToFit>
                          −{formatINR(entry.amount)}
                        </Txt>
                      </View>

                      <View style={styles.colActions}>
                        <IconButton
                          icon="edit"
                          accessibilityLabel={`Edit payment for ${name}`}
                          onPress={() => openPaymentDialog({ entry })}
                          color={c.primary}
                          size={48}
                        />
                        <IconButton
                          icon="delete-outline"
                          accessibilityLabel={`Delete payment for ${name}`}
                          onPress={() => handleDelete(entry)}
                          color={c.danger}
                          size={48}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </Card>
        </Animated.View>
      )}
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  modeRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 10,
  },
  modeChip: {
    flex: 1,
    paddingHorizontal: 6,
  },
  scopeNote: {
    marginBottom: 12,
    marginLeft: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    maxWidth: 380,
  },
  tableCard: {
    marginBottom: 12,
    overflow: 'hidden',
  },
  tableTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 10,
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    minHeight: 36,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: 6,
    minHeight: 62,
  },
  headText: {
    letterSpacing: 0.6,
  },
  colDate: {
    width: COL.date,
    paddingLeft: 8,
    justifyContent: 'center',
  },
  colStaff: {
    width: COL.staff,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  colMode: {
    width: COL.mode,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  colNote: {
    flex: 1,
    minWidth: 60,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  colAmount: {
    width: COL.amount,
    paddingHorizontal: 6,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  colActions: {
    width: COL.actions,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  dateText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  amountText: {
    fontFamily: fonts.monoSemiBold,
    fontSize: 12.5,
    lineHeight: 18,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
});

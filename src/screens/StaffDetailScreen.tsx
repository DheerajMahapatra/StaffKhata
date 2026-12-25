import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CycleHeaderBar } from '@/components/CycleHeaderBar';
import { HeroCard } from '@/components/HeroCard';
import { PageScroll } from '@/components/layout/Page';
import { ScopeSelector, scopeDescription } from '@/components/ScopeSelector';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Txt } from '@/components/ui/Txt';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { fonts, useTheme } from '@/theme';
import type {
  AdvanceEntry,
  AttendanceCode,
  CashPayment,
  HistoryScope,
  StaffMember,
} from '@/types/khata';
import { hapticSelection, hapticSuccess, hapticWarning } from '@/utils/haptics';
import { cycleMonthKey, digitsOnly } from '@/utils/keys';
import {
  advancesForScope,
  computeStaffSettlement,
  formatDateShort,
  formatEquivalentDays,
  formatINR,
  monthLabelFromKey,
  paymentsForScope,
  sortByDateDesc,
} from '@/utils/khata';

interface StaffDetailScreenProps {
  staffId: string;
}

type TableKind = 'advance' | 'cash' | 'bank';

export function StaffDetailScreen({ staffId }: StaffDetailScreenProps) {
  const theme = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { cycle, shiftMonth, setPart, monthKey } = useCycle();
  const {
    data,
    loading,
    setAttendanceDay,
    syncStaffViews,
    resetStaffLogin,
    deleteStaff,
    deleteAdvance,
    deletePayment,
  } = useOwnerData();
  const { openAdvanceDialog, openPaymentDialog, openStaffDialog, confirm } = useDialogs();
  const { showToast } = useToast();

  const [scope, setScope] = useState<HistoryScope>('PART');
  const [syncing, setSyncing] = useState(false);

  const staff = useMemo(
    () => data.staff.find((member) => member.id === staffId),
    [data.staff, staffId],
  );

  const settlement = useMemo(() => {
    if (!staff) return null;
    return computeStaffSettlement(
      staff,
      data.attendance,
      data.advances,
      data.payments,
      cycle,
      scope,
    );
  }, [staff, data.attendance, data.advances, data.payments, cycle, scope]);

  const advanceRows = useMemo(() => {
    if (!staff) return [];
    return sortByDateDesc(
      advancesForScope(
        data.advances.filter((entry) => entry.staffId === staff.id),
        cycle,
        scope,
      ),
    );
  }, [staff, data.advances, cycle, scope]);

  const paymentRows = useMemo(() => {
    if (!staff) return { cash: [], bank: [] };
    const scoped = paymentsForScope(
      data.payments.filter((entry) => entry.staffId === staff.id),
      cycle,
      scope,
      'ALL',
    );
    return {
      cash: sortByDateDesc(scoped.filter((entry) => entry.mode === 'CASH')),
      bank: sortByDateDesc(scoped.filter((entry) => entry.mode === 'BANK')),
    };
  }, [staff, data.payments, cycle, scope]);

  const attendanceDoc = useMemo(() => {
    if (!staff) return undefined;
    return data.attendance.find(
      (item) => item.staffId === staff.id && item.monthKey === monthKey,
    );
  }, [staff, data.attendance, monthKey]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/staff' as never);
  };

  if (!staff) {
    return (
      <View style={[styles.root, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <TopBar title="Staff Details" onBack={goBack} />
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={c.primary} />
            <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={{ marginTop: 10 }}>
              Loading staff details…
            </Txt>
          </View>
        ) : (
          <View style={styles.centerBox}>
            <View style={[styles.missingIcon, { backgroundColor: c.surfaceVariant }]}>
              <Icon name="person-outline" size={38} color={c.mutedInk} />
            </View>
            <Txt variant="titleLarge" style={{ marginTop: 12 }}>
              Staff member not found
            </Txt>
            <Txt
              variant="bodyMedium"
              color={c.onSurfaceVariant}
              style={{ textAlign: 'center', marginTop: 4, marginBottom: 16, maxWidth: 320 }}
            >
              This staff member may have been deleted or the link is out of date.
            </Txt>
            <AppButton label="Back to Staff" icon="arrow-back" onPress={goBack} />
          </View>
        )}
      </View>
    );
  }

  const localStaff = staff;
  const isPortalReady = digitsOnly(localStaff.phone).length >= 7;
  const contentWidth = Math.min(width - 32, 760);
  const tableWidth = Math.max(contentWidth - 4, 560);

  const handleAttendanceTap = async (day: number) => {
    const current = attendanceDoc?.days?.[String(day)] as AttendanceCode | undefined;
    const next: AttendanceCode | null =
      current === undefined ? 'P' : current === 'P' ? 'H' : current === 'H' ? 'A' : null;
    hapticSelection();
    try {
      await setAttendanceDay(localStaff.id, monthKey, day, next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update attendance.', 'error');
    }
  };

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await syncStaffViews(cycleMonthKey(cycle));
      if (result.staffCount === 0) {
        showToast('Add a valid staff phone number before syncing.', 'info');
      } else {
        hapticSuccess();
        showToast(
          `Synced ${result.staffCount} staff · ${result.snapshotCount} month snapshots published${result.skipped ? ` · ${result.skipped} skipped` : ''}`,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed. Please try again.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleResetLogin = () => {
    if (!isPortalReady) {
      showToast('Add a valid phone number first, then sync and reset the login.', 'info');
      return;
    }
    hapticWarning();
    confirm({
      title: 'Reset phone login?',
      message: `${localStaff.name} will be signed out and their phone login binding removed. Tap Sync Staff Phone Views to let them sign in again with shop code ${data.profile.shopCode} + ${localStaff.phone}.`,
      confirmLabel: 'Reset Login',
      icon: 'link-off',
      tone: 'danger',
      onConfirm: async () => {
        await resetStaffLogin(localStaff);
        showToast(`${localStaff.name}'s phone login reset · Sync to re-enable`);
      },
    });
  };

  const handleDeleteStaff = () => {
    hapticWarning();
    confirm({
      title: `Delete ${localStaff.name}?`,
      message:
        'This permanently removes the staff member plus all attendance, advance and payment records. Their staff phone login will stop working.',
      confirmLabel: 'Delete Staff',
      icon: 'delete-outline',
      tone: 'danger',
      onConfirm: async () => {
        await deleteStaff(localStaff.id);
        showToast(`${localStaff.name} deleted`);
        router.replace('/staff' as never);
      },
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <TopBar
        title={localStaff.name}
        subtitle="Staff hisab & attendance"
        topInset={insets.top}
        onBack={goBack}
        right={
          <IconButton
            icon="edit"
            accessibilityLabel={`Edit ${localStaff.name}`}
            onPress={() => openStaffDialog(localStaff)}
            color={c.primary}
            backgroundColor={c.primaryContainer}
            size={48}
          />
        }
      />

      <PageScroll maxWidth={760} bottomInset={64}>
        {/* Profile card */}
        <Card style={styles.profileCard}>
          <View style={styles.profileRow}>
            <StaffAvatar name={localStaff.name} size={58} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt variant="titleLarge" numberOfLines={1}>
                {localStaff.name}
              </Txt>
              <Txt variant="bodyMedium" color={c.onSurfaceVariant} numberOfLines={1}>
                {localStaff.role || 'Staff member'}
              </Txt>
              <View style={styles.profileMetaRow}>
                <Icon name="phone" size={13} color={isPortalReady ? c.onSurfaceVariant : c.mutedInk} />
                <Txt
                  variant="bodySmall"
                  color={isPortalReady ? c.onSurfaceVariant : c.mutedInk}
                  numberOfLines={1}
                  style={{ flexShrink: 1 }}
                >
                  {localStaff.phone || 'No phone added'}
                </Txt>
              </View>
            </View>
            <View style={styles.profileRate}>
              <Txt style={[styles.profileRateValue, { color: c.primary }]} numberOfLines={1}>
                {formatINR(localStaff.dailyRate)}
              </Txt>
              <Txt variant="labelSmall" color={c.mutedInk}>
                PER DAY
              </Txt>
              <View
                style={[
                  styles.portalBadge,
                  {
                    backgroundColor: isPortalReady ? c.depositedBg : c.secondaryContainer,
                    borderColor: isPortalReady ? c.depositedBorder : c.pendingBorder,
                  },
                ]}
              >
                <Txt
                  variant="labelSmall"
                  color={isPortalReady ? c.depositedFg : c.onSecondaryContainer}
                  style={{ fontSize: 9 }}
                >
                  {isPortalReady ? 'PHONE ADDED' : 'ADD PHONE'}
                </Txt>
              </View>
            </View>
          </View>
        </Card>

        <CycleHeaderBar cycle={cycle} onChangeMonth={shiftMonth} onChangePart={setPart} />

        <ScopeSelector scope={scope} onChange={setScope} cycle={cycle} />
        <Txt variant="bodySmall" color={c.onSurfaceVariant} style={styles.scopeNote}>
          {scopeDescription(scope, cycle)}
        </Txt>

        {settlement ? (
          <Animated.View key={scope} entering={FadeIn.duration(220)}>
            <HeroCard
              label="Baki · Remaining to Pay"
              value={formatINR(settlement.baki)}
              icon="account-balance-wallet"
              caption={
                settlement.baki < 0
                  ? 'Negative Baki: payments and advances exceed earned wage.'
                  : `${localStaff.name} · ${scope === 'PART' ? `Part ${cycle.part}` : scope === 'MONTH' ? monthLabelFromKey(cycleMonthKey(cycle)) : 'All time'}`
              }
              stats={[
                { label: 'Kamai', value: formatINR(settlement.gross), icon: 'savings' },
                { label: 'Liya', value: formatINR(settlement.taken), icon: 'arrow-upward' },
                { label: 'Jama', value: formatINR(settlement.repaid), icon: 'arrow-downward' },
                { label: 'Cash', value: formatINR(settlement.cash), icon: 'payments' },
                { label: 'Bank', value: formatINR(settlement.bank), icon: 'account-balance' },
              ]}
            />

            {/* Settlement breakdown */}
            <Card style={styles.breakdownCard}>
              <View style={styles.cardTitleRow}>
                <Txt variant="titleMedium">Settlement breakdown</Txt>
                <View style={[styles.smallChip, { backgroundColor: c.primaryContainer }]}>
                  <Txt variant="labelSmall" color={c.onPrimaryContainer} style={{ letterSpacing: 0.5 }}>
                    {scope === 'PART'
                      ? `PART ${cycle.part}`
                      : scope === 'MONTH'
                        ? 'FULL MONTH'
                        : 'ALL TIME'}
                  </Txt>
                </View>
              </View>

              <View style={styles.attStatsRow}>
                <AttStat label="Full" value={String(settlement.full)} color={c.presentFg} bg={c.presentBg} />
                <AttStat label="Half" value={String(settlement.half)} color={c.pendingFg} bg={c.pendingBg} />
                <AttStat label="Absent" value={String(settlement.absent)} color={c.absentFg} bg={c.absentBg} />
                <AttStat
                  label="Eq. days"
                  value={formatEquivalentDays(settlement.totalHalves)}
                  color={c.primary}
                  bg={c.primaryContainer}
                />
              </View>

              <View style={[styles.breakdownBody, { borderTopColor: c.outline }]}>
                <BreakdownRow label="Gross Kamai" hint="Full + Half × rate" value={formatINR(settlement.gross)} />
                <BreakdownRow
                  label="Liya (advance taken)"
                  sign="−"
                  value={formatINR(settlement.taken)}
                  color={c.danger}
                />
                <BreakdownRow
                  label="Jama (advance repaid)"
                  sign="+"
                  value={formatINR(settlement.repaid)}
                  color={c.presentFg}
                />
                <BreakdownRow
                  label="Net after advance"
                  hint="Kamai − Liya + Jama"
                  value={formatINR(settlement.netAfterAdvance)}
                  strong
                />
                <BreakdownRow label="Cash paid" sign="−" value={formatINR(settlement.cash)} />
                <BreakdownRow label="Bank / UPI paid" sign="−" value={formatINR(settlement.bank)} />
                <BreakdownRow
                  label="Total paid"
                  hint="Cash + Bank"
                  sign="−"
                  value={formatINR(settlement.totalPaid)}
                  strong
                />
                <View style={[styles.bakiRow, { borderTopColor: c.outline, backgroundColor: c.surfaceVariant }]}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="titleMedium">Baki</Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                      Gross − Liya + Jama − Cash − Bank
                    </Txt>
                  </View>
                  <Txt
                    style={[
                      styles.bakiFinal,
                      { color: settlement.baki < 0 ? c.absentFg : c.primary },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatINR(settlement.baki)}
                  </Txt>
                </View>
              </View>
            </Card>

            {/* 2 × 2 action grid */}
            <View style={styles.actionsGrid}>
              <View style={styles.actionsRow}>
                <ActionTile
                  icon="swap-vert"
                  title="Advance / Jama"
                  caption="Liya or repaid"
                  color={c.danger}
                  iconBg={c.dangerBg}
                  onPress={() => openAdvanceDialog({ staffId: localStaff.id })}
                />
                <ActionTile
                  icon="payments"
                  title="Record Payment"
                  caption="Cash or Bank / UPI"
                  color={c.primary}
                  iconBg={c.primaryContainer}
                  onPress={() => openPaymentDialog({ staffId: localStaff.id })}
                />
              </View>
              <View style={styles.actionsRow}>
                <ActionTile
                  icon="edit"
                  title="Edit Staff"
                  caption="Name, role, phone, rate"
                  color={c.onBackground}
                  iconBg={c.surfaceVariant}
                  onPress={() => openStaffDialog(localStaff)}
                />
                <ActionTile
                  icon="link-off"
                  title="Reset Phone Login"
                  caption="Revoke old binding"
                  color={c.onSecondaryContainer}
                  iconBg={c.secondaryContainer}
                  onPress={handleResetLogin}
                />
              </View>
            </View>

            <View style={styles.secondaryActionsRow}>
              <AppButton
                label={syncing ? 'Syncing…' : 'Sync Phone Views'}
                icon="sync"
                variant="tonal"
                onPress={handleSync}
                loading={syncing}
                style={{ flex: 1, paddingHorizontal: 8 }}
                textStyle={{ fontSize: 13 }}
              />
              <AppButton
                label="Delete Staff"
                icon="delete-outline"
                variant="dangerOutline"
                onPress={handleDeleteStaff}
                style={{ flex: 1, paddingHorizontal: 8 }}
                textStyle={{ fontSize: 13 }}
              />
            </View>

            {/* Attendance mini-grid */}
            <Card style={styles.gridCard}>
              <View style={styles.cardTitleRow}>
                <View style={{ flex: 1 }}>
                  <Txt variant="titleMedium">Attendance mini-grid</Txt>
                  <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                    {monthLabelFromKey(monthKey)} · Part {cycle.part} · tap day to cycle P → H → A → clear
                  </Txt>
                </View>
                <Icon name="grid-on" size={20} color={c.onSurfaceVariant} />
              </View>

              <View style={styles.dayGrid}>
                {Array.from(
                  {
                    length:
                      cycle.part === 1
                        ? Math.min(15, new Date(cycle.year, cycle.monthIndex + 1, 0).getDate())
                        : new Date(cycle.year, cycle.monthIndex + 1, 0).getDate() - 15,
                  },
                  (_, index) => (cycle.part === 1 ? index + 1 : index + 16),
                ).map((day) => {
                  const mark = attendanceDoc?.days?.[String(day)];
                  const palette =
                    mark === 'P'
                      ? { fg: c.presentFg, bg: c.presentBg, border: c.presentBorder }
                      : mark === 'H'
                        ? { fg: c.pendingFg, bg: c.pendingBg, border: c.pendingBorder }
                        : mark === 'A'
                          ? { fg: c.absentFg, bg: c.absentBg, border: c.absentBorder }
                          : { fg: c.mutedInk, bg: c.surfaceVariant, border: c.outline };
                  const weekday = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][
                    new Date(cycle.year, cycle.monthIndex, day).getDay()
                  ];
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityLabel={`Day ${day}: ${mark ?? 'not marked'}. Tap to change.`}
                      onPress={() => handleAttendanceTap(day)}
                      style={({ pressed }) => [
                        styles.dayGridCell,
                        {
                          backgroundColor: palette.bg,
                          borderColor: palette.border,
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <Txt variant="labelSmall" color={palette.fg} style={{ fontSize: 9, opacity: 0.8 }}>
                        {weekday}
                      </Txt>
                      <Txt style={[styles.dayGridNumber, { color: palette.fg }]}>{day}</Txt>
                      <Txt variant="labelSmall" color={palette.fg} style={{ fontSize: 9.5 }}>
                        {mark ?? '–'}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.gridLegendRow}>
                <LegendDot label="P Full" color={c.presentFg} />
                <LegendDot label="H Half" color={c.pendingFg} />
                <LegendDot label="A Absent" color={c.absentFg} />
                <LegendDot label="– Not marked" color={c.mutedInk} />
              </View>
            </Card>

            {/* Advances table */}
            <EntryTable
              kind="advance"
              title="Advances"
              subtitle="Liya and Jama entries"
              icon="swap-vert"
              iconColor={c.danger}
              iconBg={c.dangerBg}
              tableWidth={tableWidth}
              rows={advanceRows}
              emptyText="No advances in this scope yet."
              onAdd={() => openAdvanceDialog({ staffId: localStaff.id })}
              addLabel="Add Advance"
              onEdit={(entry) => openAdvanceDialog({ entry: entry as AdvanceEntry })}
              onDelete={(entry) => {
                hapticWarning();
                const advance = entry as AdvanceEntry;
                confirm({
                  title: 'Delete advance entry?',
                  message: `${advance.type === 'TAKEN' ? 'Liya' : 'Jama'} ${formatINR(advance.amount)} (${advance.reason}) on ${formatDateShort(advance.dateKey)} will be removed and Baki recalculated.`,
                  confirmLabel: 'Delete Entry',
                  icon: 'delete-outline',
                  tone: 'danger',
                  onConfirm: async () => {
                    await deleteAdvance(advance.id);
                    showToast('Advance entry deleted · Baki recalculated');
                  },
                });
              }}
            />

            {/* Cash payments table */}
            <EntryTable
              kind="cash"
              title="Cash Payments"
              subtitle="Cash paid to staff"
              icon="payments"
              iconColor={c.pendingFg}
              iconBg={c.secondaryContainer}
              tableWidth={tableWidth}
              rows={paymentRows.cash}
              emptyText="No cash payments in this scope yet."
              onAdd={() => openPaymentDialog({ staffId: localStaff.id, mode: 'CASH' })}
              addLabel="Add Cash"
              onEdit={(entry) => openPaymentDialog({ entry: entry as CashPayment })}
              onDelete={(entry) => {
                hapticWarning();
                const payment = entry as CashPayment;
                confirm({
                  title: 'Delete cash payment?',
                  message: `${formatINR(payment.amount)} cash payment on ${formatDateShort(payment.dateKey)} will be removed and Baki recalculated.`,
                  confirmLabel: 'Delete Payment',
                  icon: 'delete-outline',
                  tone: 'danger',
                  onConfirm: async () => {
                    await deletePayment(payment.id);
                    showToast('Cash payment deleted · Baki recalculated');
                  },
                });
              }}
            />

            {/* Bank payments table */}
            <EntryTable
              kind="bank"
              title="Bank / UPI Payments"
              subtitle="Online bank transfers"
              icon="account-balance"
              iconColor={c.depositedFg}
              iconBg={c.depositedBg}
              tableWidth={tableWidth}
              rows={paymentRows.bank}
              emptyText="No bank / UPI payments in this scope yet."
              onAdd={() => openPaymentDialog({ staffId: localStaff.id, mode: 'BANK' })}
              addLabel="Add Bank"
              onEdit={(entry) => openPaymentDialog({ entry: entry as CashPayment })}
              onDelete={(entry) => {
                hapticWarning();
                const payment = entry as CashPayment;
                confirm({
                  title: 'Delete bank payment?',
                  message: `${formatINR(payment.amount)} bank / UPI payment on ${formatDateShort(payment.dateKey)} will be removed and Baki recalculated.`,
                  confirmLabel: 'Delete Payment',
                  icon: 'delete-outline',
                  tone: 'danger',
                  onConfirm: async () => {
                    await deletePayment(payment.id);
                    showToast('Bank payment deleted · Baki recalculated');
                  },
                });
              }}
            />
          </Animated.View>
        ) : null}
      </PageScroll>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function TopBar({
  title,
  subtitle,
  topInset = 0,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  topInset?: number;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.topBar,
        {
          paddingTop: topInset,
          backgroundColor: c.surface,
          borderBottomColor: c.outline,
        },
      ]}
    >
      <View style={styles.topBarInner}>
        <IconButton
          icon="arrow-back"
          accessibilityLabel="Go back"
          onPress={onBack}
          color={c.onBackground}
          backgroundColor={c.surfaceVariant}
          size={48}
        />
        <View style={{ flex: 1, minWidth: 0, marginLeft: 4 }}>
          {subtitle ? (
            <Txt variant="labelSmall" color={c.mutedInk} style={{ letterSpacing: 0.6 }}>
              {subtitle.toUpperCase()}
            </Txt>
          ) : null}
          <Txt variant="titleLarge" numberOfLines={1}>
            {title}
          </Txt>
        </View>
        {right}
      </View>
    </View>
  );
}

function AttStat({
  label,
  value,
  color,
  bg,
}: {
  label: string;
  value: string;
  color: string;
  bg: string;
}) {
  return (
    <View style={[styles.attStat, { backgroundColor: bg }]}>
      <Txt variant="labelSmall" color={color} style={{ letterSpacing: 0.3 }} numberOfLines={1}>
        {label.toUpperCase()}
      </Txt>
      <Txt style={[styles.attStatValue, { color }]}>{value}</Txt>
    </View>
  );
}

function BreakdownRow({
  label,
  hint,
  value,
  sign,
  color,
  strong = false,
}: {
  label: string;
  hint?: string;
  value: string;
  sign?: string;
  color?: string;
  strong?: boolean;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.breakdownRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt
          variant={strong ? 'labelLarge' : 'bodyMedium'}
          color={strong ? c.onBackground : c.onSurfaceVariant}
          numberOfLines={1}
        >
          {label}
        </Txt>
        {hint ? (
          <Txt variant="labelSmall" color={c.mutedInk} numberOfLines={1}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <Txt
        style={[
          styles.breakdownValue,
          {
            color: color ?? (strong ? c.onBackground : c.onBackground),
            fontFamily: strong ? fonts.monoBold : fonts.mono,
          },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {sign ? `${sign} ` : ''}
        {value}
      </Txt>
    </View>
  );
}

function ActionTile({
  icon,
  title,
  caption,
  color,
  iconBg,
  onPress,
}: {
  icon: string;
  title: string;
  caption: string;
  color: string;
  iconBg: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} — ${caption}`}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.actionTile,
        {
          backgroundColor: c.surface,
          borderColor: c.outline,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.actionTileIcon, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="labelLarge" numberOfLines={1} style={{ fontSize: 13 }}>
          {title}
        </Txt>
        <Txt variant="bodySmall" color={c.mutedInk} numberOfLines={1} style={{ fontSize: 11 }}>
          {caption}
        </Txt>
      </View>
    </Pressable>
  );
}

function LegendDot({ label, color }: { label: string; color: string }) {
  const theme = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Txt variant="labelSmall" color={theme.colors.onSurfaceVariant} style={{ fontSize: 10 }}>
        {label}
      </Txt>
    </View>
  );
}

interface EntryTableProps {
  kind: TableKind;
  title: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  tableWidth: number;
  rows: (AdvanceEntry | CashPayment)[];
  emptyText: string;
  addLabel: string;
  onAdd: () => void;
  onEdit: (entry: AdvanceEntry | CashPayment) => void;
  onDelete: (entry: AdvanceEntry | CashPayment) => void;
}

function EntryTable({
  kind,
  title,
  subtitle,
  icon,
  iconColor,
  iconBg,
  tableWidth,
  rows,
  emptyText,
  addLabel,
  onAdd,
  onEdit,
  onDelete,
}: EntryTableProps) {
  const theme = useTheme();
  const c = theme.colors;
  const isAdvance = kind === 'advance';

  return (
    <Card padded={false} style={styles.tableCard}>
      <View style={styles.tableHeader}>
        <View style={[styles.tableIcon, { backgroundColor: iconBg }]}>
          <Icon name={icon} size={19} color={iconColor} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="titleMedium" numberOfLines={1}>
            {title}
          </Txt>
          <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
            {subtitle} · {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={() => {
            hapticSelection();
            onAdd();
          }}
          style={({ pressed }) => [
            styles.tableAddButton,
            {
              backgroundColor: c.primaryContainer,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Icon name="add" size={18} color={c.primary} />
          <Txt variant="labelMedium" color={c.primary} numberOfLines={1}>
            {addLabel.replace('Add ', '')}
          </Txt>
        </Pressable>
      </View>

      {rows.length === 0 ? (
        <View style={styles.tableEmpty}>
          <Txt variant="bodyMedium" color={c.mutedInk} style={{ textAlign: 'center' }}>
            {emptyText}
          </Txt>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width: tableWidth }}>
            {/* Table head */}
            <View style={[styles.tableHeadRow, { backgroundColor: c.surfaceVariant }]}>
              <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.tDate, styles.headText]}>
                DATE
              </Txt>
              {isAdvance ? (
                <>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.tType, styles.headText]}>
                    TYPE
                  </Txt>
                  <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.tReason, styles.headText]}>
                    REASON
                  </Txt>
                </>
              ) : (
                <Txt variant="labelSmall" color={c.onSurfaceVariant} style={[styles.tReason, styles.headText]}>
                  NOTE
                </Txt>
              )}
              <Txt
                variant="labelSmall"
                color={c.onSurfaceVariant}
                style={[styles.tAmount, styles.headText, { textAlign: 'right' }]}
              >
                AMOUNT
              </Txt>
              <Txt
                variant="labelSmall"
                color={c.onSurfaceVariant}
                style={[styles.tActions, styles.headText, { textAlign: 'center' }]}
              >
                ACTIONS
              </Txt>
            </View>

            {rows.map((entry, index) => {
              if (isAdvance) {
                const advance = entry as AdvanceEntry;
                const taken = advance.type === 'TAKEN';
                return (
                  <View
                    key={advance.id}
                    style={[
                      styles.tableRow,
                      { borderTopColor: c.outline },
                      index % 2 === 1 && { backgroundColor: c.zebra },
                    ]}
                  >
                    <Txt style={[styles.tDate, styles.tDateText]} numberOfLines={1}>
                      {formatDateShort(advance.dateKey)}
                    </Txt>
                    <View style={styles.tType}>
                      <View
                        style={[
                          styles.typeBadge,
                          {
                            backgroundColor: taken ? c.dangerBg : c.presentBg,
                            borderColor: taken ? c.dangerBorder : c.presentBorder,
                          },
                        ]}
                      >
                        <Txt
                          variant="labelSmall"
                          color={taken ? c.danger : c.presentFg}
                          style={{ fontSize: 9 }}
                        >
                          {taken ? 'LIYA' : 'JAMA'}
                        </Txt>
                      </View>
                    </View>
                    <Txt
                      variant="bodySmall"
                      color={c.onSurfaceVariant}
                      style={styles.tReason}
                      numberOfLines={2}
                    >
                      {advance.reason || '—'}
                    </Txt>
                    <Txt
                      style={[
                        styles.tAmount,
                        styles.tAmountText,
                        { color: taken ? c.danger : c.presentFg },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {taken ? '−' : '+'}
                      {formatINR(advance.amount)}
                    </Txt>
                    <View style={styles.tActions}>
                      <IconButton
                        icon="edit"
                        accessibilityLabel={`Edit ${taken ? 'Liya' : 'Jama'} entry`}
                        onPress={() => onEdit(advance)}
                        color={c.primary}
                        size={48}
                      />
                      <IconButton
                        icon="delete-outline"
                        accessibilityLabel={`Delete ${taken ? 'Liya' : 'Jama'} entry`}
                        onPress={() => onDelete(advance)}
                        color={c.danger}
                        size={48}
                      />
                    </View>
                  </View>
                );
              }

              const payment = entry as CashPayment;
              return (
                <View
                  key={payment.id}
                  style={[
                    styles.tableRow,
                    { borderTopColor: c.outline },
                    index % 2 === 1 && { backgroundColor: c.zebra },
                  ]}
                >
                  <Txt style={[styles.tDate, styles.tDateText]} numberOfLines={1}>
                    {formatDateShort(payment.dateKey)}
                  </Txt>
                  <Txt
                    variant="bodySmall"
                    color={c.onSurfaceVariant}
                    style={styles.tReason}
                    numberOfLines={2}
                  >
                    {payment.note || '—'}
                  </Txt>
                  <Txt
                    style={[styles.tAmount, styles.tAmountText, { color: c.onBackground }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    −{formatINR(payment.amount)}
                  </Txt>
                  <View style={styles.tActions}>
                    <IconButton
                      icon="edit"
                      accessibilityLabel={`Edit ${kind} payment`}
                      onPress={() => onEdit(payment)}
                      color={c.primary}
                      size={48}
                    />
                    <IconButton
                      icon="delete-outline"
                      accessibilityLabel={`Delete ${kind} payment`}
                      onPress={() => onDelete(payment)}
                      color={c.danger}
                      size={48}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    borderBottomWidth: 1,
  },
  topBarInner: {
    height: 62,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  missingIcon: {
    width: 84,
    height: 84,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCard: {
    padding: 14,
    marginBottom: 12,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  profileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  profileRate: {
    alignItems: 'flex-end',
  },
  profileRateValue: {
    fontFamily: fonts.monoBold,
    fontSize: 17,
    lineHeight: 22,
  },
  portalBadge: {
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 5,
  },
  scopeNote: {
    marginTop: -3,
    marginBottom: 12,
    marginLeft: 2,
  },
  breakdownCard: {
    padding: 14,
    marginBottom: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  smallChip: {
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  attStatsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  attStat: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  attStatValue: {
    fontFamily: fonts.monoBold,
    fontSize: 16,
    lineHeight: 21,
    marginTop: 1,
  },
  breakdownBody: {
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    paddingVertical: 4,
  },
  breakdownValue: {
    fontSize: 13,
    lineHeight: 18,
    maxWidth: '48%',
  },
  bakiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 6,
  },
  bakiFinal: {
    fontFamily: fonts.monoBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.3,
    maxWidth: '48%',
  },
  actionsGrid: {
    gap: 8,
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionTile: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  actionTileIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    marginTop: 2,
  },
  gridCard: {
    padding: 14,
    marginBottom: 12,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayGridCell: {
    width: 50,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
  },
  dayGridNumber: {
    fontFamily: fonts.monoBold,
    fontSize: 15,
    lineHeight: 19,
  },
  gridLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 11,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tableCard: {
    marginBottom: 12,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  tableIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableAddButton: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tableEmpty: {
    borderTopWidth: 1,
    borderTopColor: 'transparent',
    paddingHorizontal: 16,
    paddingVertical: 22,
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    minHeight: 60,
    paddingHorizontal: 4,
  },
  headText: {
    letterSpacing: 0.6,
  },
  tDate: {
    width: 64,
    paddingLeft: 8,
  },
  tType: {
    width: 78,
    paddingHorizontal: 4,
  },
  tReason: {
    flex: 1,
    minWidth: 60,
    paddingHorizontal: 6,
  },
  tAmount: {
    width: 86,
    paddingHorizontal: 4,
  },
  tActions: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  tDateText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  tAmountText: {
    fontFamily: fonts.monoSemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'right',
  },
  typeBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
});

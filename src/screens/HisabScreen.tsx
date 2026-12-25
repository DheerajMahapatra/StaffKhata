import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { CycleHeaderBar } from '@/components/CycleHeaderBar';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { HeroCard } from '@/components/HeroCard';
import { PageHeader, PageScroll } from '@/components/layout/Page';
import { ScopeSelector, scopeDescription } from '@/components/ScopeSelector';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { Txt } from '@/components/ui/Txt';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { fonts, useTheme } from '@/theme';
import type { HistoryScope } from '@/types/khata';
import {
  computeStaffSettlement,
  computeTotals,
  formatINR,
  sortStaff,
} from '@/utils/khata';

export function HisabScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { cycle, shiftMonth, setPart } = useCycle();
  const { data } = useOwnerData();
  const { openAdvanceDialog, openPaymentDialog, openStaffDialog } = useDialogs();

  const [scope, setScope] = useState<HistoryScope>('PART');

  const staff = useMemo(
    () => sortStaff(data.staff.filter((member) => member.active !== false)),
    [data.staff],
  );

  const totals = useMemo(
    () =>
      computeTotals(staff, data.attendance, data.advances, data.payments, cycle, scope),
    [staff, data.attendance, data.advances, data.payments, cycle, scope],
  );

  const rows = useMemo(
    () =>
      staff.map((member) => ({
        member,
        settlement: computeStaffSettlement(
          member,
          data.attendance,
          data.advances,
          data.payments,
          cycle,
          scope,
        ),
      })),
    [staff, data.attendance, data.advances, data.payments, cycle, scope],
  );

  return (
    <PageScroll>
      <PageHeader
        eyebrow="StaffKhata · Ledger"
        title="Hisab"
        subtitle="Wages, advances (Liya / Jama), payments and Baki for every staff member."
      />

      <CycleHeaderBar cycle={cycle} onChangeMonth={shiftMonth} onChangePart={setPart} />

      <ScopeSelector scope={scope} onChange={setScope} cycle={cycle} />
      <Txt variant="bodySmall" color={c.onSurfaceVariant} style={styles.scopeNote}>
        {scopeDescription(scope, cycle)}
      </Txt>

      <HeroCard
        label="Baki · Remaining to Pay"
        value={formatINR(totals.baki)}
        icon="account-balance-wallet"
        caption={
          totals.baki < 0
            ? 'Negative Baki means payments and advances exceed the earned wage.'
            : 'Gross wage − Liya + Jama − Cash − Bank.'
        }
        stats={[
          { label: 'Kamai', value: formatINR(totals.gross), icon: 'savings' },
          { label: 'Liya', value: formatINR(totals.taken), icon: 'arrow-upward' },
          { label: 'Jama', value: formatINR(totals.repaid), icon: 'arrow-downward' },
          { label: 'Cash', value: formatINR(totals.cash), icon: 'payments' },
          { label: 'Bank', value: formatINR(totals.bank), icon: 'account-balance' },
        ]}
      />

      <View style={styles.actionRow}>
        <AppButton
          label="Advance"
          icon="swap-vert"
          onPress={() => openAdvanceDialog()}
          backgroundColor={c.dangerBg}
          textColor={c.danger}
          style={styles.actionButton}
          textStyle={{ fontSize: 13 }}
          iconSize={18}
        />
        <AppButton
          label="Cash"
          icon="payments"
          onPress={() => openPaymentDialog({ mode: 'CASH' })}
          style={styles.actionButton}
          textStyle={{ fontSize: 13 }}
          iconSize={18}
        />
        <AppButton
          label="Bank"
          icon="account-balance"
          variant="bank"
          onPress={() => openPaymentDialog({ mode: 'BANK' })}
          style={styles.actionButton}
          textStyle={{ fontSize: 13 }}
          iconSize={18}
        />
      </View>

      {staff.length === 0 ? (
        <EmptyStateCard
          title="No staff to settle yet"
          message="Add staff members with their daily rate. Their wage, advances, payments and Baki will appear here automatically."
          actionLabel="Add Staff"
          onAction={() => openStaffDialog()}
        />
      ) : (
        <Animated.View key={scope} entering={FadeIn.duration(220)}>
          <View style={styles.sectionHeader}>
            <Txt variant="titleMedium">Staff settlements</Txt>
            <Txt variant="bodySmall" color={c.onSurfaceVariant}>
              {staff.length} staff · tap a card for full details
            </Txt>
          </View>

          {rows.map(({ member, settlement }) => (
            <Pressable
              key={member.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${member.name} settlement`}
              onPress={() => router.push(`/staff/${member.id}` as never)}
              style={({ pressed }) => [{ opacity: pressed ? 0.86 : 1 }]}
            >
              <Card style={styles.staffCard}>
                <View style={styles.staffTop}>
                  <StaffAvatar name={member.name} size={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt variant="titleMedium" numberOfLines={1}>
                      {member.name}
                    </Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
                      {settlement.full}F · {settlement.half}H · {settlement.absent}A ={' '}
                      {formatINR(settlement.gross)}
                    </Txt>
                    <Txt variant="labelSmall" color={c.mutedInk} numberOfLines={1} style={{ marginTop: 1 }}>
                      {member.role ? `${member.role} · ` : ''}
                      {formatINR(member.dailyRate)}/day
                    </Txt>
                  </View>
                  <View style={styles.bakiBlock}>
                    <Txt variant="labelSmall" color={c.mutedInk} style={{ letterSpacing: 0.7 }}>
                      BAKI
                    </Txt>
                    <Txt
                      style={[
                        styles.bakiValue,
                        { color: settlement.baki < 0 ? c.absentFg : c.primary },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatINR(settlement.baki)}
                    </Txt>
                  </View>
                  <Icon name="chevron-right" size={20} color={c.mutedInk} />
                </View>

                <View style={[styles.miniStats, { backgroundColor: c.surfaceVariant }]}>
                  <MiniStat label="Liya" value={formatINR(settlement.taken)} color={c.danger} />
                  <MiniStat label="Jama" value={formatINR(settlement.repaid)} color={c.presentFg} />
                  <MiniStat label="Cash" value={formatINR(settlement.cash)} color={c.onBackground} />
                  <MiniStat label="Bank" value={formatINR(settlement.bank)} color={c.depositedFg} />
                </View>
              </Card>
            </Pressable>
          ))}
        </Animated.View>
      )}
    </PageScroll>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  const theme = useTheme();
  return (
    <View style={styles.miniStat}>
      <Txt variant="labelSmall" color={theme.colors.onSurfaceVariant} style={{ letterSpacing: 0.4 }}>
        {label.toUpperCase()}
      </Txt>
      <Txt
        style={{
          fontFamily: fonts.monoSemiBold,
          fontSize: 12,
          lineHeight: 17,
          color,
          marginTop: 1,
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  scopeNote: {
    marginTop: -3,
    marginBottom: 12,
    marginLeft: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  actionButton: {
    flex: 1,
    paddingHorizontal: 8,
    gap: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  staffCard: {
    padding: 14,
    marginBottom: 11,
  },
  staffTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  bakiBlock: {
    alignItems: 'flex-end',
    maxWidth: 124,
  },
  bakiValue: {
    fontFamily: fonts.monoBold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  miniStats: {
    flexDirection: 'row',
    borderRadius: 13,
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 11,
  },
  miniStat: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 3,
  },
});

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { IMAGES } from '@/assets';
import { HeroCard } from '@/components/HeroCard';
import { PageScroll } from '@/components/layout/Page';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Notice } from '@/components/ui/Notice';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { Txt } from '@/components/ui/Txt';
import { getFirebase } from '@/firebase/client';
import { friendlyError } from '@/firebase/errors';
import { useAuth, type StaffSession } from '@/providers/AuthProvider';
import { readRevokedStaffIds, subscribeShop } from '@/storage/localStore';
import { fonts, useTheme } from '@/theme';
import type {
  AdvanceEntry,
  AttendanceCode,
  CashPayment,
  HistoryScope,
  OwnerData,
  StaffDirectoryEntry,
  StaffMember,
  StaffMonthSnapshot,
  StaffPortalProfile,
} from '@/types/khata';
import { hapticSelection } from '@/utils/haptics';
import {
  cycleBounds,
  getDaysInMonth,
  getMonthKey,
  parseMonthKey,
  type Cycle,
} from '@/utils/keys';
import {
  advancesForScope,
  collectDataMonthKeys,
  computeStaffSettlement,
  formatDateShort,
  formatEquivalentDays,
  formatINR,
  formatMonthTitle,
  getWeekdayShort,
  MONTH_NAMES,
  MONTH_SHORT,
  paymentsForScope,
  sortByDateDesc,
} from '@/utils/khata';

type PortalStatus = 'loading' | 'ready' | 'ended' | 'error';
type PortalPartMode = 'PART1' | 'PART2' | 'MONTH';

interface PortalData {
  profile: StaffPortalProfile;
  months: StaffMonthSnapshot[];
}

function monthChipLabel(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_SHORT[monthIndex] || MONTH_NAMES[monthIndex] || ''} ${year}`;
}

function monthsForLocalStaff(shop: OwnerData, member: StaffMember): StaffMonthSnapshot[] {
  const monthKeys = collectDataMonthKeys(
    shop.attendance.filter((item) => item.staffId === member.id),
    shop.advances.filter((item) => item.staffId === member.id),
    shop.payments.filter((item) => item.staffId === member.id),
    getMonthKey(new Date().getFullYear(), new Date().getMonth()),
  );
  return monthKeys
    .sort()
    .reverse()
    .map((monthKey) => {
      const attendanceDoc = shop.attendance.find(
        (item) => item.staffId === member.id && item.monthKey === monthKey,
      );
      return {
        lookupKey: `${shop.profile.shopCode}_${member.phone}`,
        shopCode: shop.profile.shopCode,
        shopName: shop.profile.shopName || 'My Shop',
        staffId: member.id,
        staffName: member.name,
        role: member.role || '',
        phone: member.phone,
        dailyRate: member.dailyRate,
        monthKey,
        days: { ...(attendanceDoc?.days || {}) },
        advances: shop.advances.filter(
          (entry) => entry.staffId === member.id && entry.monthKey === monthKey,
        ),
        payments: shop.payments.filter(
          (entry) => entry.staffId === member.id && entry.monthKey === monthKey,
        ),
      };
    });
}

export function StaffPortalScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session, signOut } = useAuth();

  const staffSession = session && session.mode === 'staff' ? session : null;

  const [status, setStatus] = useState<PortalStatus>('loading');
  const [statusMessage, setStatusMessage] = useState('');
  const [portalData, setPortalData] = useState<PortalData | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [partMode, setPartMode] = useState<PortalPartMode>('MONTH');

  /* ---------------- Load published snapshots ---------------- */
  useEffect(() => {
    if (!staffSession) return;
    let active = true;
    setStatus('loading');
    setStatusMessage('');
    setPortalData(null);

    const endedMessage =
      'This phone login is not active. Ask your owner to check your staff profile and tap “Sync Staff Phone Views”, then sign in again.';

    if (staffSession.backend === 'local') {
      const unsubscribe = subscribeShop(staffSession.shopCode, (shop) => {
        if (!active) return;
        (async () => {
          const revoked = await readRevokedStaffIds(staffSession.shopCode);
          if (!active) return;
          const member = shop.staff.find((item) => item.id === staffSession.staffId);
          if (!member || member.active === false || revoked.includes(staffSession.staffId)) {
            setStatus('ended');
            setStatusMessage(
              member && revoked.includes(member.id)
                ? 'Your owner reset this phone login. Ask them to tap “Sync Staff Phone Views”, then sign in again.'
                : endedMessage,
            );
            return;
          }
          setPortalData({
            profile: {
              staffId: member.id,
              name: member.name,
              role: member.role || '',
              phone: member.phone,
              dailyRate: member.dailyRate,
              shopCode: shop.profile.shopCode,
              shopName: shop.profile.shopName || 'My Shop',
            },
            months: monthsForLocalStaff(shop, member),
          });
          setStatus('ready');
        })().catch(() => {
          if (!active) return;
          setStatus('error');
          setStatusMessage('Could not load your published khata from this device.');
        });
      });
      return () => {
        active = false;
        unsubscribe();
      };
    }

    const fb = getFirebase();
    if (!fb) {
      setStatus('error');
      setStatusMessage('Firebase is not configured in this build.');
      return () => {
        active = false;
      };
    }

    const lookupKey = staffSession.lookupKey;
    let directoryLoaded = false;
    let directoryEntry: StaffDirectoryEntry | null = null;
    let monthDocs: StaffMonthSnapshot[] = [];
    let monthsLoaded = false;

    const publish = () => {
      if (!active || !directoryLoaded || !monthsLoaded) return;
      if (!directoryEntry) {
        setPortalData(null);
        setStatus('ended');
        setStatusMessage(
          'Your owner has not published this phone login (or it was reset). Ask them to tap “Sync Staff Phone Views”, then sign in again.',
        );
        return;
      }
      if (directoryEntry.active === false) {
        setPortalData(null);
        setStatus('ended');
        setStatusMessage(
          'This phone login is not active. Ask your owner to check your staff profile and tap “Sync Staff Phone Views”, then sign in again.',
        );
        return;
      }
      // The directory entry must be bound to THIS staff account. A cleared
      // binding (null) happens after the owner taps "Reset Phone Login" and
      // re-syncs; the old session stays locked out until the staff member
      // signs in again (which re-binds the uid in AuthProvider).
      if (directoryEntry.boundUid !== staffSession.uid) {
        setPortalData(null);
        setStatus('ended');
        setStatusMessage(
          'Your phone login was reset by your owner or is no longer linked to this session. Tap “Back to Sign In”, then sign in again with your shop code and phone number.',
        );
        return;
      }
      setPortalData({
        profile: {
          staffId: directoryEntry.staffId,
          name: directoryEntry.staffName || staffSession.staffName,
          role: directoryEntry.role || '',
          phone: directoryEntry.phone || staffSession.phone,
          dailyRate: Number(directoryEntry.dailyRate) || 0,
          shopCode: directoryEntry.shopCode || staffSession.shopCode,
          shopName: directoryEntry.shopName || staffSession.shopName || 'My Shop',
        },
        months: [...monthDocs].sort((a, b) => (a.monthKey < b.monthKey ? 1 : -1)),
      });
      setStatus('ready');
    };

    const handleError = (err: unknown) => {
      if (!active) return;
      const code = String((err as { code?: string } | null)?.code || '').replace(/^firestore\//, '');
      // Month snapshots are only readable while this uid is bound. If the
      // owner resets / re-publishes while the portal is open, Firestore
      // answers the live listener with permission-denied — show the calm
      // "access ended" state rather than a scary error screen.
      if (code === 'permission-denied') {
        setPortalData(null);
        setStatus('ended');
        setStatusMessage(
          'Your phone login was reset by your owner or is not active anymore. Ask them to tap “Sync Staff Phone Views”, then tap “Back to Sign In” and sign in again.',
        );
        return;
      }
      setStatus('error');
      setStatusMessage(friendlyError(err, 'Could not load your published khata.'));
    };

    const unsubDirectory = onSnapshot(
      doc(fb.db, 'staffDirectory', lookupKey),
      (snap) => {
        directoryEntry = snap.exists() ? (snap.data() as StaffDirectoryEntry) : null;
        directoryLoaded = true;
        publish();
      },
      handleError,
    );

    const unsubMonths = onSnapshot(
      collection(fb.db, 'staffDirectory', lookupKey, 'months'),
      (snap) => {
        monthDocs = snap.docs.map((item) => item.data() as StaffMonthSnapshot);
        monthsLoaded = true;
        publish();
      },
      handleError,
    );

    return () => {
      active = false;
      unsubDirectory();
      unsubMonths();
    };
  }, [staffSession, reloadKey]);

  const months = portalData?.months ?? [];

  // Keep the selected month valid whenever the published month list changes.
  useEffect(() => {
    if (months.length === 0) {
      if (selectedMonthKey !== null) setSelectedMonthKey(null);
      return;
    }
    if (selectedMonthKey && months.some((item) => item.monthKey === selectedMonthKey)) return;
    const now = new Date();
    const currentMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
    const preferred = months.find((item) => item.monthKey === currentMonthKey) ?? months[0];
    setSelectedMonthKey(preferred.monthKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [months]);

  const selectedSnapshot =
    months.find((item) => item.monthKey === selectedMonthKey) ?? months[0] ?? null;

  // Default the Part / Full Month switch based on the chosen month.
  useEffect(() => {
    if (!selectedSnapshot) return;
    const now = new Date();
    const currentMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
    if (selectedSnapshot.monthKey === currentMonthKey) {
      setPartMode(now.getDate() <= 15 ? 'PART1' : 'PART2');
    } else {
      setPartMode('MONTH');
    }
  }, [selectedSnapshot?.monthKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const derived = useMemo(() => {
    if (!selectedSnapshot) return null;
    const { year, monthIndex } = parseMonthKey(selectedSnapshot.monthKey);
    const daysInMonth = getDaysInMonth(year, monthIndex);
    const part: 1 | 2 = partMode === 'PART2' ? 2 : 1;
    const cycle: Cycle = { year, monthIndex, part };
    const scope: HistoryScope = partMode === 'MONTH' ? 'MONTH' : 'PART';
    const bounds = cycleBounds({ year, monthIndex, part });

    const member: StaffMember = {
      id: selectedSnapshot.staffId,
      name: selectedSnapshot.staffName,
      role: selectedSnapshot.role || '',
      phone: selectedSnapshot.phone || '',
      dailyRate: Number(selectedSnapshot.dailyRate) || 0,
      active: true,
    };
    const attendance = [
      {
        id: `${member.id}_${selectedSnapshot.monthKey}`,
        staffId: member.id,
        monthKey: selectedSnapshot.monthKey,
        days: selectedSnapshot.days || {},
      },
    ];
    const advances = selectedSnapshot.advances || [];
    const payments = selectedSnapshot.payments || [];
    const settlement = computeStaffSettlement(member, attendance, advances, payments, cycle, scope);

    const scopedAdvances = sortByDateDesc(advancesForScope(advances, cycle, scope));
    const scopedPayments = paymentsForScope(payments, cycle, scope, 'ALL');
    const cashPayments = sortByDateDesc(
      scopedPayments.filter((entry) => entry.mode === 'CASH'),
    );
    const bankPayments = sortByDateDesc(
      scopedPayments.filter((entry) => entry.mode === 'BANK'),
    );

    const visibleDays: number[] =
      partMode === 'MONTH'
        ? Array.from({ length: daysInMonth }, (_, index) => index + 1)
        : bounds.days;

    const rangeLabel =
      partMode === 'MONTH'
        ? `Full month · 1–${daysInMonth}`
        : `Part ${part} · ${bounds.fromDay}–${bounds.toDay}`;

    return {
      year,
      monthIndex,
      daysInMonth,
      part,
      scope,
      settlement,
      scopedAdvances,
      cashPayments,
      bankPayments,
      visibleDays,
      rangeLabel,
    };
  }, [selectedSnapshot, partMode]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setSigningOut(false);
    }
  };

  /* ---------------- Non-ready states ---------------- */

  if (!staffSession) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <View style={[styles.centerBox, { paddingTop: insets.top }]}>
          <ActivityIndicator size="large" color={c.primary} />
        </View>
      </View>
    );
  }

  const topInset = insets.top;

  if (status === 'loading') {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <PortalTopBar topInset={topInset} onSignOut={handleSignOut} signingOut={signingOut} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={c.primary} />
          <Txt variant="titleMedium" style={{ marginTop: 12 }}>
            Loading your published khata…
          </Txt>
          <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ marginTop: 4, textAlign: 'center' }}>
            {staffSession.shopName} · {staffSession.shopCode}
          </Txt>
        </View>
      </View>
    );
  }

  if (status === 'ended' || status === 'error' || !portalData) {
    const ended = status === 'ended';
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <PortalTopBar topInset={topInset} onSignOut={handleSignOut} signingOut={signingOut} />
        <View style={styles.centerBox}>
          <View
            style={[
              styles.stateIcon,
              { backgroundColor: ended ? c.secondaryContainer : c.dangerBg },
            ]}
          >
            <Icon
              name={ended ? 'link-off' : 'error-outline'}
              size={38}
              color={ended ? c.onSecondaryContainer : c.danger}
            />
          </View>
          <Txt variant="titleLarge" style={{ marginTop: 14, textAlign: 'center' }}>
            {ended ? 'Staff access ended' : 'Could not load the portal'}
          </Txt>
          <Txt
            variant="bodyMedium"
            color={c.onSurfaceVariant}
            style={{ textAlign: 'center', marginTop: 6, marginBottom: 16, maxWidth: 380 }}
          >
            {statusMessage || 'Something went wrong while loading your published khata.'}
          </Txt>
          <View style={styles.stateActions}>
            {!ended ? (
              <AppButton
                label="Try Again"
                icon="refresh"
                onPress={() => setReloadKey((value) => value + 1)}
                style={{ flex: 1 }}
              />
            ) : null}
            <AppButton
              label="Back to Sign In"
              icon="logout"
              variant={ended ? 'primary' : 'outline'}
              onPress={handleSignOut}
              loading={signingOut}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    );
  }

  /* ---------------- Ready state ---------------- */

  const { profile } = portalData;
  const contentWidth = Math.min(width - 32, 720);
  const gridInner = contentWidth - 2 - 26;
  const tileWidth = Math.min(52, Math.max(38, Math.floor((gridInner - 6 * 6) / 7)));

  const partOptions: { value: PortalPartMode; label: string }[] = selectedSnapshot
    ? [
        { value: 'PART1', label: 'Part 1' },
        { value: 'PART2', label: 'Part 2' },
        { value: 'MONTH', label: 'Full Month' },
      ]
    : [];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <PortalTopBar
        topInset={topInset}
        onSignOut={handleSignOut}
        signingOut={signingOut}
        shopCode={portalData.profile.shopCode}
      />

      <PageScroll maxWidth={720} bottomInset={Math.max(insets.bottom, 16) + 28}>
        {/* Profile card */}
        <Card style={styles.profileCard}>
          <View style={styles.profileRow}>
            <StaffAvatar name={profile.name} size={56} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt variant="titleLarge" numberOfLines={1}>
                {profile.name}
              </Txt>
              <Txt variant="bodyMedium" color={c.onSurfaceVariant} numberOfLines={1}>
                {profile.role || 'Staff member'} · {profile.shopName}
              </Txt>
              <View style={styles.profileMetaRow}>
                <Icon name="phone" size={13} color={c.onSurfaceVariant} />
                <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
                  {profile.phone || 'No phone'}
                </Txt>
                <View style={[styles.dotSep, { backgroundColor: c.outlineVariant }]} />
                <Txt variant="labelMedium" color={c.primary} style={{ fontSize: 12 }}>
                  {formatINR(profile.dailyRate)}/day
                </Txt>
              </View>
            </View>
            <View style={[styles.readOnlyBadge, { backgroundColor: c.primaryContainer, borderColor: c.outline }]}>
              <Icon name="lock" size={13} color={c.primary} />
              <Txt variant="labelSmall" color={c.onPrimaryContainer} style={{ fontSize: 9 }}>
                READ ONLY
              </Txt>
            </View>
          </View>
          <View style={[styles.shopStrip, { backgroundColor: c.surfaceVariant }]}>
            <Icon name="storefront" size={15} color={c.onSurfaceVariant} />
            <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
              {profile.shopName}
            </Txt>
            <View style={[styles.shopCodePill, { backgroundColor: c.surface, borderColor: c.outline }]}>
              <Txt style={[styles.shopCodeText, { color: c.primary }]}>{profile.shopCode}</Txt>
            </View>
          </View>
        </Card>

        {portalData.months.length === 0 || !selectedSnapshot || !derived ? (
          <Card style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: c.primaryContainer }]}>
              <Icon name="calendar-month" size={36} color={c.primary} />
            </View>
            <Txt variant="titleLarge" style={{ marginTop: 12, textAlign: 'center' }}>
              No published months yet
            </Txt>
            <Txt
              variant="bodyMedium"
              color={c.onSurfaceVariant}
              style={{ textAlign: 'center', marginTop: 6, maxWidth: 360 }}
            >
              Your owner has not synced any attendance, advance or payment months for you. Ask them
              to open Staff and tap “Sync Staff Phone Views”.
            </Txt>
          </Card>
        ) : (
          <>
            {/* Month selector */}
            <Card style={styles.monthCard}>
              <View style={styles.cardTitleRow}>
                <View style={{ flex: 1 }}>
                  <Txt variant="titleMedium">Published months</Txt>
                  <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                    Only what your owner has synced is shown here.
                  </Txt>
                </View>
                <Icon name="calendar-month" size={20} color={c.onSurfaceVariant} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthChipsRow}
              >
                {portalData.months.map((month) => {
                  const active = month.monthKey === selectedSnapshot.monthKey;
                  const { year, monthIndex } = parseMonthKey(month.monthKey);
                  return (
                    <Pressable
                      key={month.monthKey}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={formatMonthTitle(year, monthIndex)}
                      onPress={() => {
                        hapticSelection();
                        setSelectedMonthKey(month.monthKey);
                      }}
                      style={({ pressed }) => [
                        styles.monthChip,
                        {
                          backgroundColor: active ? c.primary : c.surfaceVariant,
                          borderColor: active ? c.primary : c.outline,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Txt
                        variant="labelLarge"
                        color={active ? c.onPrimary : c.onBackground}
                        style={{ fontSize: 13 }}
                      >
                        {monthChipLabel(month.monthKey)}
                      </Txt>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Part / full month switch */}
              <View style={[styles.scopeTrack, { backgroundColor: c.track, borderColor: c.outline }]}>
                {partOptions.map((option) => {
                  const active = partMode === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={option.label}
                      onPress={() => {
                        hapticSelection();
                        setPartMode(option.value);
                      }}
                      style={({ pressed }) => [
                        styles.scopeButton,
                        {
                          backgroundColor: active ? c.primary : 'transparent',
                          opacity: pressed && !active ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Txt
                        variant="labelLarge"
                        color={active ? c.onPrimary : c.onSurfaceVariant}
                        style={{ fontSize: 12.5 }}
                        numberOfLines={1}
                      >
                        {option.label}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
              <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ marginTop: 8 }}>
                {formatMonthTitle(derived.year, derived.monthIndex)} · {derived.rangeLabel}
              </Txt>
            </Card>

            <Animated.View key={`${selectedSnapshot.monthKey}-${partMode}`} entering={FadeIn.duration(220)}>
              <HeroCard
                label="Your Baki · Balance"
                value={formatINR(derived.settlement.baki)}
                icon="account-balance-wallet"
                caption={
                  derived.settlement.baki < 0
                    ? 'Advance and payments are more than earned wage for this view.'
                    : `Published by ${profile.shopName} · ${derived.rangeLabel}`
                }
                stats={[
                  { label: 'Kamai', value: formatINR(derived.settlement.gross), icon: 'savings' },
                  { label: 'Liya', value: formatINR(derived.settlement.taken), icon: 'arrow-upward' },
                  { label: 'Jama', value: formatINR(derived.settlement.repaid), icon: 'arrow-downward' },
                  { label: 'Cash', value: formatINR(derived.settlement.cash), icon: 'payments' },
                  { label: 'Bank', value: formatINR(derived.settlement.bank), icon: 'account-balance' },
                ]}
              />

              {/* Settlement breakdown */}
              <Card style={styles.breakdownCard}>
                <View style={styles.cardTitleRow}>
                  <Txt variant="titleMedium">Settlement breakdown</Txt>
                  <View style={[styles.softChip, { backgroundColor: c.primaryContainer }]}>
                    <Txt variant="labelSmall" color={c.onPrimaryContainer} style={{ letterSpacing: 0.5 }}>
                      {partMode === 'MONTH' ? 'FULL MONTH' : `PART ${derived.part}`}
                    </Txt>
                  </View>
                </View>

                <View style={styles.attStatsRow}>
                  <AttStat label="Full" value={String(derived.settlement.full)} color={c.presentFg} bg={c.presentBg} />
                  <AttStat label="Half" value={String(derived.settlement.half)} color={c.pendingFg} bg={c.pendingBg} />
                  <AttStat label="Absent" value={String(derived.settlement.absent)} color={c.absentFg} bg={c.absentBg} />
                  <AttStat
                    label="Eq. days"
                    value={formatEquivalentDays(derived.settlement.totalHalves)}
                    color={c.primary}
                    bg={c.primaryContainer}
                  />
                </View>

                <View style={[styles.breakdownBody, { borderTopColor: c.outline }]}>
                  <BreakdownRow label="Gross Kamai" value={formatINR(derived.settlement.gross)} />
                  <BreakdownRow
                    label="Liya (advance taken)"
                    sign="−"
                    value={formatINR(derived.settlement.taken)}
                    color={c.danger}
                  />
                  <BreakdownRow
                    label="Jama (advance repaid)"
                    sign="+"
                    value={formatINR(derived.settlement.repaid)}
                    color={c.presentFg}
                  />
                  <BreakdownRow
                    label="Net after advance"
                    value={formatINR(derived.settlement.netAfterAdvance)}
                    strong
                  />
                  <BreakdownRow label="Cash paid" sign="−" value={formatINR(derived.settlement.cash)} />
                  <BreakdownRow label="Bank / UPI paid" sign="−" value={formatINR(derived.settlement.bank)} />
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
                        { color: derived.settlement.baki < 0 ? c.absentFg : c.primary },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatINR(derived.settlement.baki)}
                    </Txt>
                  </View>
                </View>
              </Card>

              {/* Attendance grid */}
              <Card style={styles.gridCard}>
                <View style={styles.cardTitleRow}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="titleMedium">Attendance</Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                      {formatMonthTitle(derived.year, derived.monthIndex)} · {derived.rangeLabel}
                    </Txt>
                  </View>
                  <View style={styles.legend}>
                    {(
                      [
                        ['P', c.presentFg],
                        ['H', c.pendingFg],
                        ['A', c.absentFg],
                      ] as [AttendanceCode, string][]
                    ).map(([code, color]) => (
                      <View key={code} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: color }]} />
                        <Txt variant="labelSmall" color={c.onSurfaceVariant} style={{ fontSize: 10 }}>
                          {code}
                        </Txt>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.weekRow}>
                  {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                    const weekday = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][offset];
                    return (
                      <View key={offset} style={{ width: tileWidth, alignItems: 'center' }}>
                        <Txt variant="labelSmall" color={c.mutedInk} style={{ fontSize: 10 }}>
                          {weekday}
                        </Txt>
                      </View>
                    );
                  })}
                </View>
                <View style={styles.dayGrid}>
                  {derived.visibleDays.map((day) => {
                    const mark = selectedSnapshot.days?.[String(day)];
                    const palette =
                      mark === 'P'
                        ? { fg: c.presentFg, bg: c.presentBg, border: c.presentBorder }
                        : mark === 'H'
                          ? { fg: c.pendingFg, bg: c.pendingBg, border: c.pendingBorder }
                          : mark === 'A'
                            ? { fg: c.absentFg, bg: c.absentBg, border: c.absentBorder }
                            : { fg: c.mutedInk, bg: c.surfaceVariant, border: c.outline };
                    return (
                      <View
                        key={day}
                        style={[
                          styles.dayTile,
                          {
                            width: tileWidth,
                            backgroundColor: palette.bg,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Txt style={[styles.dayNumber, { color: palette.fg }]}>{day}</Txt>
                        <Txt variant="labelSmall" color={palette.fg} style={{ fontSize: 9.5 }}>
                          {mark ?? '–'}
                        </Txt>
                      </View>
                    );
                  })}
                </View>
              </Card>

              {/* Read-only entry lists */}
              <ReadOnlyAdvanceList rows={derived.scopedAdvances} />
              <ReadOnlyPaymentList
                title="Cash payments"
                icon="payments"
                iconColor={c.pendingFg}
                iconBg={c.secondaryContainer}
                rows={derived.cashPayments}
                emptyText="No cash payments in this view."
              />
              <ReadOnlyPaymentList
                title="Bank / UPI payments"
                icon="account-balance"
                iconColor={c.depositedFg}
                iconBg={c.depositedBg}
                rows={derived.bankPayments}
                emptyText="No bank / UPI payments in this view."
              />
            </Animated.View>
          </>
        )}

        <View style={[styles.footerNote, { backgroundColor: c.surfaceVariant, borderColor: c.outline }]}>
          <Icon name="lock" size={16} color={c.onSurfaceVariant} />
          <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
            Read-only staff portal. Your owner publishes these numbers with “Sync Staff Phone Views”.
            Ask your owner to sync again after any change. You cannot edit anything here.
          </Txt>
        </View>
      </PageScroll>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function PortalTopBar({
  topInset,
  onSignOut,
  signingOut,
  shopCode,
}: {
  topInset: number;
  onSignOut: () => void;
  signingOut: boolean;
  shopCode?: string;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.topBar,
        { paddingTop: topInset, backgroundColor: c.surface, borderBottomColor: c.outline },
      ]}
    >
      <View style={styles.topBarInner}>
        <View style={[styles.brandLogoWrap, { backgroundColor: '#0F3D3E' }]}>
          <Image source={IMAGES.logo} style={styles.brandLogo} resizeMode="cover" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="titleLarge" numberOfLines={1} style={{ fontSize: 17 }}>
            StaffKhata
          </Txt>
          <Txt variant="labelSmall" color={c.onSurfaceVariant} style={{ letterSpacing: 0.4 }} numberOfLines={1}>
            STAFF PORTAL · READ ONLY
          </Txt>
        </View>
        {shopCode ? (
          <View style={[styles.topShopPill, { backgroundColor: c.primaryContainer, borderColor: c.outline }]}>
            <Icon name="storefront" size={14} color={c.primary} />
            <Txt style={[styles.topShopCode, { color: c.primary }]}>{shopCode}</Txt>
          </View>
        ) : null}
        <IconButton
          icon={signingOut ? 'hourglass-empty' : 'logout'}
          accessibilityLabel="Sign out of staff portal"
          onPress={onSignOut}
          color={c.danger}
          backgroundColor={c.dangerBg}
          size={48}
          disabled={signingOut}
        />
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
  value,
  sign,
  color,
  strong = false,
}: {
  label: string;
  value: string;
  sign?: string;
  color?: string;
  strong?: boolean;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.breakdownRow}>
      <Txt
        variant={strong ? 'labelLarge' : 'bodyMedium'}
        color={strong ? c.onBackground : c.onSurfaceVariant}
        style={{ flex: 1 }}
        numberOfLines={1}
      >
        {label}
      </Txt>
      <Txt
        style={[
          styles.breakdownValue,
          {
            color: color ?? c.onBackground,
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

function ReadOnlyAdvanceList({ rows }: { rows: AdvanceEntry[] }) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <Card padded={false} style={styles.listCard}>
      <View style={styles.listHeader}>
        <View style={[styles.listIcon, { backgroundColor: c.dangerBg }]}>
          <Icon name="swap-vert" size={19} color={c.danger} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="titleMedium">Advances</Txt>
          <Txt variant="bodySmall" color={c.onSurfaceVariant}>
            Liya and Jama · {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
          </Txt>
        </View>
      </View>
      {rows.length === 0 ? (
        <Txt variant="bodyMedium" color={c.mutedInk} style={styles.listEmpty}>
          No advances in this view.
        </Txt>
      ) : (
        rows.map((entry, index) => {
          const taken = entry.type === 'TAKEN';
          return (
            <View
              key={entry.id}
              style={[
                styles.listRow,
                { borderTopColor: c.outline },
                index % 2 === 1 && { backgroundColor: c.zebra },
              ]}
            >
              <Txt style={[styles.listDate, { color: c.onBackground }]} numberOfLines={1}>
                {formatDateShort(entry.dateKey)}
              </Txt>
              <View
                style={[
                  styles.typeBadge,
                  {
                    backgroundColor: taken ? c.dangerBg : c.presentBg,
                    borderColor: taken ? c.dangerBorder : c.presentBorder,
                  },
                ]}
              >
                <Txt variant="labelSmall" color={taken ? c.danger : c.presentFg} style={{ fontSize: 9 }}>
                  {taken ? 'LIYA' : 'JAMA'}
                </Txt>
              </View>
              <Txt
                variant="bodySmall"
                color={c.onSurfaceVariant}
                style={styles.listNote}
                numberOfLines={2}
              >
                {entry.reason || '—'}
              </Txt>
              <Txt
                style={[
                  styles.listAmount,
                  { color: taken ? c.danger : c.presentFg },
                ]}
                numberOfLines={1}
              >
                {taken ? '−' : '+'}
                {formatINR(entry.amount)}
              </Txt>
            </View>
          );
        })
      )}
    </Card>
  );
}

function ReadOnlyPaymentList({
  title,
  icon,
  iconColor,
  iconBg,
  rows,
  emptyText,
}: {
  title: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  rows: CashPayment[];
  emptyText: string;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <Card padded={false} style={styles.listCard}>
      <View style={styles.listHeader}>
        <View style={[styles.listIcon, { backgroundColor: iconBg }]}>
          <Icon name={icon} size={19} color={iconColor} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="titleMedium">{title}</Txt>
          <Txt variant="bodySmall" color={c.onSurfaceVariant}>
            {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
          </Txt>
        </View>
      </View>
      {rows.length === 0 ? (
        <Txt variant="bodyMedium" color={c.mutedInk} style={styles.listEmpty}>
          {emptyText}
        </Txt>
      ) : (
        rows.map((entry, index) => (
          <View
            key={entry.id}
            style={[
              styles.listRow,
              { borderTopColor: c.outline },
              index % 2 === 1 && { backgroundColor: c.zebra },
            ]}
          >
            <Txt style={[styles.listDate, { color: c.onBackground }]} numberOfLines={1}>
              {formatDateShort(entry.dateKey)}
            </Txt>
            <Txt
              variant="bodySmall"
              color={c.onSurfaceVariant}
              style={[styles.listNote, { marginLeft: 4 }]}
              numberOfLines={2}
            >
              {entry.note || '—'}
            </Txt>
            <Txt style={[styles.listAmount, { color: c.onBackground }]} numberOfLines={1}>
              −{formatINR(entry.amount)}
            </Txt>
          </View>
        ))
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
    height: 60,
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandLogoWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    overflow: 'hidden',
  },
  brandLogo: {
    width: 36,
    height: 36,
  },
  topShopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    height: 34,
  },
  topShopCode: {
    fontFamily: fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  stateIcon: {
    width: 86,
    height: 86,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateActions: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    maxWidth: 420,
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
    gap: 5,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  dotSep: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  readOnlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  shopStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 12,
  },
  shopCodePill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  shopCodeText: {
    fontFamily: fonts.monoBold,
    fontSize: 12,
    letterSpacing: 1,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  emptyIcon: {
    width: 78,
    height: 78,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthCard: {
    padding: 14,
    marginBottom: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  monthChipsRow: {
    gap: 7,
    paddingBottom: 4,
  },
  monthChip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeTrack: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    marginTop: 8,
    gap: 3,
  },
  scopeButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  breakdownCard: {
    padding: 14,
    marginBottom: 12,
  },
  softChip: {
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
  gridCard: {
    padding: 13,
    marginBottom: 12,
  },
  legend: {
    flexDirection: 'row',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayTile: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    fontFamily: fonts.monoBold,
    fontSize: 14,
    lineHeight: 18,
  },
  listCard: {
    marginBottom: 12,
    overflow: 'hidden',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  listIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listEmpty: {
    paddingHorizontal: 16,
    paddingVertical: 18,
    textAlign: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    minHeight: 54,
    paddingHorizontal: 12,
    gap: 8,
  },
  listDate: {
    width: 54,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  typeBadge: {
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  listNote: {
    flex: 1,
    minWidth: 0,
  },
  listAmount: {
    fontFamily: fonts.monoSemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'right',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 2,
  },
});

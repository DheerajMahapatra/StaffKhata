import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { CycleHeaderBar } from '@/components/CycleHeaderBar';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { HeroCard } from '@/components/HeroCard';
import { PageHeader, PageScroll } from '@/components/layout/Page';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { Txt } from '@/components/ui/Txt';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { useTheme } from '@/theme';
import type { AttendanceCode } from '@/types/khata';
import { hapticSelection } from '@/utils/haptics';
import {
  computeStaffSettlement,
  computeTotals,
  formatINR,
  formatMonthTitle,
  getAttendanceDoc,
  getDayMark,
  getWeekdayShort,
  sortStaff,
} from '@/utils/khata';

type RegisterView = 'daily' | 'matrix';

const STATUS_OPTIONS: {
  code: AttendanceCode;
  label: string;
  icon: string;
}[] = [
  { code: 'P', label: 'Full', icon: 'check' },
  { code: 'H', label: 'Half', icon: 'contrast' },
  { code: 'A', label: 'Absent', icon: 'close' },
];

export function AttendanceScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const {
    cycle,
    selectedDay,
    setSelectedDay,
    monthKey,
    bounds,
    shiftMonth,
    setPart,
  } = useCycle();
  const { data, setAttendanceDay, markAllPresent } = useOwnerData();
  const { openStaffDialog } = useDialogs();
  const { showToast } = useToast();

  const [view, setView] = useState<RegisterView>('daily');
  const [markingAll, setMarkingAll] = useState(false);

  const staff = useMemo(() => sortStaff(data.staff.filter((member) => member.active !== false)), [data.staff]);
  const totals = useMemo(
    () => computeTotals(staff, data.attendance, data.advances, data.payments, cycle, 'PART'),
    [staff, data.attendance, data.advances, data.payments, cycle],
  );

  const settlements = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeStaffSettlement>>();
    staff.forEach((member) => {
      map.set(
        member.id,
        computeStaffSettlement(member, data.attendance, data.advances, data.payments, cycle, 'PART'),
      );
    });
    return map;
  }, [staff, data.attendance, data.advances, data.payments, cycle]);

  const safeDay = Math.min(Math.max(selectedDay, bounds.fromDay), bounds.toDay);
  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === cycle.year && today.getMonth() === cycle.monthIndex;
  const todayDate = isCurrentMonth ? today.getDate() : -1;

  const handleMark = async (staffId: string, day: number, code: AttendanceCode | null) => {
    hapticSelection();
    try {
      await setAttendanceDay(staffId, monthKey, day, code);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update attendance.', 'error');
    }
  };

  const handleAllPresent = async () => {
    if (markingAll || staff.length === 0) return;
    hapticSelection();
    setMarkingAll(true);
    try {
      await markAllPresent(monthKey, safeDay);
      showToast(`All ${staff.length} staff marked Full for day ${safeDay}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not mark all present.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <PageScroll>
      <PageHeader
        eyebrow="StaffKhata · Register"
        title="Attendance"
        subtitle="Bi-monthly Full / Half / Absent register for every staff member."
      />

      <CycleHeaderBar
        cycle={cycle}
        onChangeMonth={shiftMonth}
        onChangePart={setPart}
      />

      <HeroCard
        label={`Total Kamai · Earned · Part ${cycle.part}`}
        value={formatINR(totals.gross)}
        icon="savings"
        caption={`${formatMonthTitle(cycle.year, cycle.monthIndex)} · days ${bounds.fromDay}–${bounds.toDay}`}
        stats={[
          { label: 'Staff', value: String(staff.length), icon: 'groups' },
          { label: 'Full', value: String(totals.full), icon: 'check-circle' },
          { label: 'Half', value: String(totals.half), icon: 'contrast' },
          { label: 'Absent', value: String(totals.absent), icon: 'cancel' },
        ]}
      />

      {/* Daily / Matrix switch */}
      <View
        style={[
          styles.segmentTrack,
          { backgroundColor: c.track, borderColor: c.outline },
        ]}
      >
        {(
          [
            { key: 'daily', label: 'Daily Register', icon: 'fact-check' },
            { key: 'matrix', label: 'Month Matrix', icon: 'grid-on' },
          ] as { key: RegisterView; label: string; icon: string }[]
        ).map((option) => {
          const active = view === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.label}
              onPress={() => {
                if (active) return;
                hapticSelection();
                setView(option.key);
              }}
              style={({ pressed }) => [
                styles.segmentButton,
                {
                  backgroundColor: active ? c.surface : 'transparent',
                  opacity: pressed && !active ? 0.7 : 1,
                },
                active && styles.segmentActive,
              ]}
            >
              <Icon name={option.icon} size={18} color={active ? c.primary : c.onSurfaceVariant} />
              <Txt
                variant="labelLarge"
                color={active ? c.primary : c.onSurfaceVariant}
                numberOfLines={1}
              >
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {staff.length === 0 ? (
        <EmptyStateCard
          compact
          title="No staff added yet"
          message="Add your first team member to start marking Full, Half and Absent attendance."
          actionLabel="Add Staff"
          onAction={() => openStaffDialog()}
        />
      ) : view === 'daily' ? (
        <Animated.View key="daily" entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
          {/* Day selector */}
          <Card style={styles.dayCard}>
            <View style={styles.dayHeaderRow}>
              <View style={{ flex: 1 }}>
                <Txt variant="titleMedium">Choose day</Txt>
                <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                  {getWeekdayShort(cycle.year, cycle.monthIndex, safeDay)}, {safeDay}{' '}
                  {formatMonthTitle(cycle.year, cycle.monthIndex)} · Part {cycle.part}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark all staff Full for day ${safeDay}`}
                onPress={handleAllPresent}
                disabled={markingAll}
                style={({ pressed }) => [
                  styles.allPresentButton,
                  {
                    backgroundColor: c.presentBg,
                    borderColor: c.presentBorder,
                    opacity: markingAll ? 0.6 : pressed ? 0.8 : 1,
                  },
                ]}
              >
                {markingAll ? (
                  <ActivityIndicator size="small" color={c.presentFg} />
                ) : (
                  <Icon name="done-all" size={18} color={c.presentFg} />
                )}
                <Txt variant="labelLarge" color={c.presentFg}>
                  All Present
                </Txt>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayStrip}
            >
              {bounds.days.map((day) => {
                const selected = day === safeDay;
                const isToday = day === todayDate;
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={`Day ${day}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      hapticSelection();
                      setSelectedDay(day);
                    }}
                    style={({ pressed }) => [
                      styles.dayTile,
                      {
                        backgroundColor: selected ? c.primary : c.surfaceVariant,
                        borderColor: selected ? c.primary : isToday ? c.secondary : c.outline,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <Txt
                      variant="labelSmall"
                      color={selected ? c.onPrimary : c.onSurfaceVariant}
                      style={{ letterSpacing: 0.4 }}
                    >
                      {getWeekdayShort(cycle.year, cycle.monthIndex, day).slice(0, 2).toUpperCase()}
                    </Txt>
                    <Txt
                      variant="titleMedium"
                      color={selected ? c.onPrimary : c.onBackground}
                      style={{ fontSize: 16 }}
                    >
                      {day}
                    </Txt>
                    {isToday ? (
                      <View
                        style={[
                          styles.todayDot,
                          { backgroundColor: selected ? c.onPrimary : c.secondary },
                        ]}
                      />
                    ) : (
                      <View style={styles.todayDot} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>

          {/* Staff cards */}
          {staff.map((member) => {
            const settlement = settlements.get(member.id);
            const mark = getDayMark(data.attendance, member.id, monthKey, safeDay);
            return (
              <Card key={member.id} style={styles.staffCard}>
                <View style={styles.staffRow}>
                  <StaffAvatar name={member.name} size={46} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt variant="titleMedium" numberOfLines={1}>
                      {member.name}
                    </Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
                      {member.role ? `${member.role} · ` : ''}
                      {settlement
                        ? `${settlement.full}F · ${settlement.half}H · ${settlement.absent}A · ${formatINR(settlement.gross)}`
                        : `${formatINR(member.dailyRate)}/day`}
                    </Txt>
                  </View>
                  <IconButton
                    icon="chevron-right"
                    accessibilityLabel={`Open ${member.name} details`}
                    onPress={() => router.push(`/staff/${member.id}` as never)}
                    color={c.onSurfaceVariant}
                    backgroundColor={c.surfaceVariant}
                    size={48}
                  />
                </View>

                <View style={styles.statusRow}>
                  {STATUS_OPTIONS.map((option) => {
                    const selected = mark === option.code;
                    const palette =
                      option.code === 'P'
                        ? { fg: c.presentFg, bg: c.presentBg, border: c.presentBorder }
                        : option.code === 'H'
                          ? { fg: c.pendingFg, bg: c.pendingBg, border: c.pendingBorder }
                          : { fg: c.absentFg, bg: c.absentBg, border: c.absentBorder };
                    const activeText = theme.dark
                      ? option.code === 'A'
                        ? '#3E1818'
                        : '#052E16'
                      : '#FFFFFF';
                    return (
                      <Pressable
                        key={option.code}
                        accessibilityRole="button"
                        accessibilityLabel={`Mark ${member.name} ${option.label} on day ${safeDay}`}
                        accessibilityState={{ selected }}
                        onPress={() =>
                          handleMark(member.id, safeDay, selected ? null : option.code)
                        }
                        style={({ pressed }) => [
                          styles.statusButton,
                          {
                            backgroundColor: selected ? palette.fg : palette.bg,
                            borderColor: selected ? palette.fg : palette.border,
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}
                      >
                        <Icon
                          name={selected ? 'check-circle' : option.icon}
                          size={18}
                          color={selected ? activeText : palette.fg}
                        />
                        <Txt
                          variant="labelLarge"
                          color={selected ? activeText : palette.fg}
                          numberOfLines={1}
                          style={{ fontSize: 13 }}
                        >
                          {option.label}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            );
          })}
        </Animated.View>
      ) : (
        <Animated.View key="matrix" entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
          <Card style={styles.matrixCard}>
            <View style={styles.matrixHeaderRow}>
              <View style={{ flex: 1 }}>
                <Txt variant="titleMedium">Month Matrix</Txt>
                <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                  Tap a cell to cycle P → H → A → clear.
                </Txt>
              </View>
              <View style={styles.legend}>
                {(
                  [
                    ['P', c.presentFg, c.presentBg],
                    ['H', c.pendingFg, c.pendingBg],
                    ['A', c.absentFg, c.absentBg],
                  ] as [AttendanceCode, string, string][]
                ).map(([code, fg, bg]) => (
                  <View
                    key={code}
                    style={[styles.legendCell, { backgroundColor: bg, borderColor: fg }]}
                  >
                    <Txt variant="labelSmall" color={fg}>
                      {code}
                    </Txt>
                  </View>
                ))}
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.matrixScroll}
            >
              <View>
                {/* Header */}
                <View style={styles.matrixRow}>
                  <View style={styles.matrixNameCell}>
                    <Txt variant="labelSmall" color={c.onSurfaceVariant}>
                      STAFF · DAY
                    </Txt>
                  </View>
                  {bounds.days.map((day) => (
                    <View key={day} style={styles.matrixHeadCell}>
                      <Txt
                        variant="labelSmall"
                        color={day === todayDate ? c.secondary : c.mutedInk}
                        style={{ fontSize: 9 }}
                      >
                        {getWeekdayShort(cycle.year, cycle.monthIndex, day).slice(0, 1)}
                      </Txt>
                      <Txt
                        variant="labelMedium"
                        color={day === safeDay ? c.primary : c.onSurfaceVariant}
                        style={{ fontSize: 12 }}
                      >
                        {day}
                      </Txt>
                    </View>
                  ))}
                </View>

                {/* Staff rows */}
                {staff.map((member) => {
                  const doc = getAttendanceDoc(data.attendance, member.id, monthKey);
                  const settlement = settlements.get(member.id);
                  return (
                    <View key={member.id} style={[styles.matrixRow, { borderTopColor: c.outline }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${member.name} details`}
                        onPress={() => router.push(`/staff/${member.id}` as never)}
                        style={styles.matrixNameCell}
                      >
                        <Txt variant="labelMedium" numberOfLines={1} style={{ fontSize: 12.5 }}>
                          {member.name}
                        </Txt>
                        <Txt variant="labelSmall" color={c.mutedInk} numberOfLines={1}>
                          {settlement
                            ? `${settlement.full}F ${settlement.half}H · ${formatINR(settlement.gross)}`
                            : ''}
                        </Txt>
                      </Pressable>
                      {bounds.days.map((day) => {
                        const mark = doc?.days?.[String(day)];
                        const palette =
                          mark === 'P'
                            ? { fg: c.presentFg, bg: c.presentBg, border: c.presentBorder }
                            : mark === 'H'
                              ? { fg: c.pendingFg, bg: c.pendingBg, border: c.pendingBorder }
                              : mark === 'A'
                                ? { fg: c.absentFg, bg: c.absentBg, border: c.absentBorder }
                                : { fg: c.mutedInk, bg: c.surface, border: c.outline };
                        return (
                          <Pressable
                            key={day}
                            accessibilityRole="button"
                            accessibilityLabel={`${member.name}, day ${day}: ${mark ?? 'not marked'}`}
                            onPress={() => {
                              const next: AttendanceCode | null =
                                mark === undefined
                                  ? 'P'
                                  : mark === 'P'
                                    ? 'H'
                                    : mark === 'H'
                                      ? 'A'
                                      : null;
                              handleMark(member.id, day, next);
                            }}
                            style={({ pressed }) => [
                              styles.matrixCell,
                              {
                                backgroundColor: palette.bg,
                                borderColor: palette.border,
                                opacity: pressed ? 0.75 : 1,
                              },
                            ]}
                          >
                            <Txt variant="labelLarge" color={palette.fg} style={{ fontSize: 13 }}>
                              {mark ?? '·'}
                            </Txt>
                          </Pressable>
                        );
                      })}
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
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 3,
    marginBottom: 12,
    gap: 3,
  },
  segmentButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
  },
  segmentActive: {
    shadowColor: '#0F3D3E',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  dayCard: {
    padding: 12,
    marginBottom: 12,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  allPresentButton: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayStrip: {
    gap: 7,
    paddingRight: 4,
    paddingBottom: 2,
  },
  dayTile: {
    width: 50,
    height: 64,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 1,
  },
  staffCard: {
    padding: 14,
    marginBottom: 12,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  statusButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  matrixCard: {
    padding: 12,
    marginBottom: 12,
  },
  matrixHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  legend: {
    flexDirection: 'row',
    gap: 4,
  },
  legendCell: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matrixScroll: {
    paddingBottom: 4,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  matrixNameCell: {
    width: 138,
    paddingRight: 8,
    minHeight: 48,
    justifyContent: 'center',
  },
  matrixHeadCell: {
    width: 48,
    height: 40,
    marginRight: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matrixCell: {
    width: 48,
    height: 48,
    marginRight: 2,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

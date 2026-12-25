import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { PageHeader, PageScroll } from '@/components/layout/Page';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/providers/AuthProvider';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { fonts, useTheme } from '@/theme';
import type { StaffMember } from '@/types/khata';
import { hapticSelection, hapticSuccess, hapticWarning } from '@/utils/haptics';
import { digitsOnly } from '@/utils/keys';
import { formatINR, sortStaff } from '@/utils/khata';

const STEPS = [
  {
    icon: 'person-add',
    title: 'Add staff with phone',
    text: 'Save each team member with a 7–15 digit phone number and daily rate.',
  },
  {
    icon: 'sync',
    title: 'Sync Staff Phone Views',
    text: 'Publishes their read-only profile and each month of attendance, advances and payments.',
  },
  {
    icon: 'smartphone',
    title: 'Staff sign in on phone',
    text: 'They choose Staff Login and enter your shop code + their phone number.',
  },
];

export function StaffDirectoryScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { session, signOut, cloudEnabled } = useAuth();
  const { data, syncStaffViews, deleteStaff } = useOwnerData();
  const { monthKey } = useCycle();
  const { openStaffDialog, openAdvanceDialog, openPaymentDialog, openShopDialog, confirm } =
    useDialogs();
  const { showToast } = useToast();

  const [syncing, setSyncing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const staff = useMemo(
    () => sortStaff(data.staff.filter((member) => member.active !== false)),
    [data.staff],
  );
  const withPhone = useMemo(
    () => staff.filter((member) => digitsOnly(member.phone).length >= 7).length,
    [staff],
  );

  const isLocal = session?.mode === 'owner' ? session.backend === 'local' : !cloudEnabled;
  const ownerName = session?.mode === 'owner' ? session.username : 'Owner';
  const shopCode = data.profile.shopCode;
  const shopName = data.profile.shopName || 'My Shop';

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(shopCode);
      hapticSuccess();
      showToast(`Shop code ${shopCode} copied`);
    } catch {
      showToast('Could not copy the shop code. Please note it manually.', 'error');
    }
  };

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await syncStaffViews(monthKey);
      if (result.staffCount === 0) {
        showToast('Add a staff phone number first, then sync again.', 'info');
      } else {
        hapticSuccess();
        showToast(
          `Synced ${result.staffCount} staff · ${result.monthCount} month${result.monthCount === 1 ? '' : 's'} · ${result.snapshotCount} snapshots${result.skipped ? ` · ${result.skipped} skipped` : ''}`,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed. Please try again.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = (member: StaffMember) => {
    hapticWarning();
    confirm({
      title: `Delete ${member.name}?`,
      message:
        'This permanently removes the staff member plus all of their attendance, advance and payment records. Their staff phone login will stop working.',
      confirmLabel: 'Delete Staff',
      icon: 'delete-outline',
      tone: 'danger',
      onConfirm: async () => {
        await deleteStaff(member.id);
        showToast(`${member.name} deleted`);
      },
    });
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <PageScroll>
      <PageHeader
        eyebrow="StaffKhata · Team"
        title="Staff"
        subtitle="Team directory, daily rates and staff phone login access."
        right={
          <View
            style={[
              styles.countPill,
              { backgroundColor: c.primaryContainer, borderColor: c.outline },
            ]}
          >
            <Icon name="groups" size={15} color={c.onPrimaryContainer} />
            <Txt variant="labelLarge" color={c.onPrimaryContainer} style={{ fontSize: 13 }}>
              {staff.length}
            </Txt>
          </View>
        }
      />

      {/* Shop code hero */}
      <View style={[styles.shopShadow, { shadowColor: c.shadow }]}>
        <LinearGradient
          colors={[c.heroFrom, c.heroTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.shopCard}
        >
          <View pointerEvents="none" style={styles.shopDecorA} />
          <View pointerEvents="none" style={styles.shopDecorB} />

          <View style={styles.shopTopRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.shopEyebrowRow}>
                <Icon name="qr-code-2" size={15} color={c.onHeroMuted} />
                <Txt variant="labelSmall" color={c.onHeroMuted} style={{ letterSpacing: 1 }}>
                  STAFF PHONE LOGIN CODE
                </Txt>
              </View>
              <Txt variant="titleLarge" color={c.onHero} numberOfLines={1} style={{ marginTop: 4 }}>
                {shopName}
              </Txt>
              <Txt style={[styles.shopCode, { color: c.onHero }]} selectable>
                {shopCode}
              </Txt>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Copy shop code ${shopCode}`}
              onPress={handleCopy}
              style={({ pressed }) => [
                styles.copyButton,
                { backgroundColor: c.heroChip, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Icon name="content-copy" size={17} color={c.onHero} />
              <Txt variant="labelSmall" color={c.onHero} style={{ letterSpacing: 0.6 }}>
                COPY
              </Txt>
            </Pressable>
          </View>

          <Txt variant="bodySmall" color={c.onHeroMuted} style={{ marginTop: 2 }}>
            Staff use this code + their saved phone number to open the read-only portal.
          </Txt>

          <View style={styles.shopActionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit shop details"
              onPress={openShopDialog}
              style={({ pressed }) => [
                styles.shopSecondaryButton,
                { backgroundColor: c.heroChip, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Icon name="tune" size={17} color={c.onHero} />
              <Txt variant="labelLarge" color={c.onHero} style={{ fontSize: 13 }} numberOfLines={1}>
                Shop Details
              </Txt>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sync Staff Phone Views"
              accessibilityState={{ busy: syncing }}
              disabled={syncing}
              onPress={handleSync}
              style={({ pressed }) => [
                styles.syncButton,
                {
                  backgroundColor: '#F59E0B',
                  opacity: syncing ? 0.7 : pressed ? 0.86 : 1,
                },
              ]}
            >
              {syncing ? (
                <ActivityIndicator size="small" color="#3E2600" />
              ) : (
                <Icon name="sync" size={18} color="#3E2600" />
              )}
              <Txt variant="labelLarge" color="#3E2600" style={{ fontSize: 13.5 }} numberOfLines={1}>
                Sync Staff Phone Views
              </Txt>
            </Pressable>
          </View>

          <View style={[styles.modeNote, { backgroundColor: c.heroChip }]}>
            <Icon
              name={isLocal ? 'cloud-off' : 'cloud-done'}
              size={15}
              color={c.onHeroMuted}
            />
            <Txt variant="bodySmall" color={c.onHeroMuted} style={{ flex: 1 }}>
              {isLocal
                ? 'Local demo: phone logins are verified on this device only. Sync restores any reset logins.'
                : 'Firebase cloud: Sync publishes your directory entries + month snapshots to staff phones.'}
            </Txt>
          </View>
        </LinearGradient>
      </View>

      {/* Summary strip */}
      <View style={styles.summaryRow}>
        <SummaryPill icon="groups" label="Team members" value={String(staff.length)} />
        <SummaryPill icon="smartphone" label="With phone" value={`${withPhone}/${staff.length}`} />
        <SummaryPill
          icon={isLocal ? 'cloud-off' : 'cloud-done'}
          label="Mode"
          value={isLocal ? 'Local' : 'Cloud'}
        />
      </View>

      {/* Team directory */}
      <View style={styles.sectionHeader}>
        <Txt variant="titleMedium">Team directory</Txt>
        <Txt variant="bodySmall" color={c.onSurfaceVariant}>
          Tap a card to open full hisab
        </Txt>
      </View>

      {staff.length === 0 ? (
        <EmptyStateCard
          title="No staff added yet"
          message="Add your first team member with their phone number and daily rate. You can sync their phone portal after that."
          actionLabel="Add Staff"
          onAction={() => openStaffDialog()}
        />
      ) : (
        <Animated.View entering={FadeIn.duration(220)}>
          {staff.map((member) => {
            const hasPhone = digitsOnly(member.phone).length >= 7;
            return (
              <Card key={member.id} padded={false} style={styles.staffCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${member.name} details`}
                  onPress={() => router.push(`/staff/${member.id}` as never)}
                  style={({ pressed }) => [
                    styles.staffTop,
                    { opacity: pressed ? 0.78 : 1 },
                  ]}
                >
                  <StaffAvatar name={member.name} size={48} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt variant="titleMedium" numberOfLines={1}>
                      {member.name}
                    </Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
                      {member.role || 'Staff'}
                    </Txt>
                    <View style={styles.phoneRow}>
                      <Icon
                        name="phone"
                        size={13}
                        color={hasPhone ? c.onSurfaceVariant : c.mutedInk}
                      />
                      <Txt
                        variant="labelMedium"
                        color={hasPhone ? c.onSurfaceVariant : c.mutedInk}
                        numberOfLines={1}
                        style={{ fontSize: 11.5 }}
                      >
                        {member.phone || 'No phone added'}
                      </Txt>
                      {!hasPhone ? (
                        <View
                          style={[
                            styles.noPhoneBadge,
                            { backgroundColor: c.secondaryContainer, borderColor: c.pendingBorder },
                          ]}
                        >
                          <Txt variant="labelSmall" color={c.onSecondaryContainer} style={{ fontSize: 9 }}>
                            NO PORTAL
                          </Txt>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.rateBlock}>
                    <Txt style={[styles.rateText, { color: c.primary }]} numberOfLines={1}>
                      {formatINR(member.dailyRate)}
                    </Txt>
                    <Txt variant="labelSmall" color={c.mutedInk}>
                      PER DAY
                    </Txt>
                  </View>
                  <Icon name="chevron-right" size={20} color={c.mutedInk} />
                </Pressable>

                <View style={[styles.cardActions, { borderTopColor: c.outline }]}>
                  <CardAction
                    icon="swap-vert"
                    label="Advance"
                    color={c.danger}
                    onPress={() => openAdvanceDialog({ staffId: member.id })}
                    accessibilityLabel={`Give advance or Jama for ${member.name}`}
                  />
                  <CardAction
                    icon="payments"
                    label="Payment"
                    color={c.primary}
                    onPress={() => openPaymentDialog({ staffId: member.id })}
                    accessibilityLabel={`Record payment for ${member.name}`}
                  />
                  <CardAction
                    icon="edit"
                    label="Edit"
                    color={c.onSurfaceVariant}
                    onPress={() => openStaffDialog(member)}
                    accessibilityLabel={`Edit ${member.name}`}
                  />
                  <CardAction
                    icon="delete-outline"
                    label="Delete"
                    color={c.danger}
                    onPress={() => handleDelete(member)}
                    accessibilityLabel={`Delete ${member.name}`}
                  />
                </View>
              </Card>
            );
          })}
        </Animated.View>
      )}

      <AppButton
        label="Add Staff Member"
        icon="person-add"
        onPress={() => openStaffDialog()}
        fullWidth
        style={{ marginBottom: 14, marginTop: 2 }}
      />

      {/* How staff login works */}
      <Card style={styles.howCard}>
        <View style={styles.howHeader}>
          <View style={[styles.howIconWrap, { backgroundColor: c.primaryContainer }]}>
            <Icon name="smartphone" size={19} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="titleMedium">How staff phone login works</Txt>
            <Txt variant="bodySmall" color={c.onSurfaceVariant}>
              Three steps · read-only portal, no owner data exposed
            </Txt>
          </View>
        </View>
        {STEPS.map((step, index) => (
          <View key={step.title} style={styles.howStep}>
            <View style={[styles.stepNumber, { backgroundColor: c.primary }]}>
              <Txt variant="labelSmall" color={c.onPrimary} style={{ fontSize: 11 }}>
                {index + 1}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="labelLarge">{step.title}</Txt>
              <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ marginTop: 1 }}>
                {step.text}
              </Txt>
            </View>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sync Staff Phone Views from help card"
          onPress={handleSync}
          disabled={syncing}
          style={({ pressed }) => [
            styles.howSync,
            {
              backgroundColor: c.primaryContainer,
              borderColor: c.outline,
              opacity: syncing ? 0.65 : pressed ? 0.8 : 1,
            },
          ]}
        >
          {syncing ? (
            <ActivityIndicator size="small" color={c.primary} />
          ) : (
            <Icon name="sync" size={18} color={c.primary} />
          )}
          <Txt variant="labelLarge" color={c.primary}>
            {syncing ? 'Syncing staff views…' : 'Sync Staff Phone Views now'}
          </Txt>
        </Pressable>
      </Card>

      {/* Owner card */}
      <Card style={styles.ownerCard}>
        <View style={styles.ownerTop}>
          <StaffAvatar name={ownerName || 'Owner'} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="titleMedium" numberOfLines={1}>
              {ownerName}
            </Txt>
            <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
              Owner · {shopName}
            </Txt>
          </View>
          <View
            style={[
              styles.ownerModePill,
              {
                backgroundColor: isLocal ? c.secondaryContainer : c.depositedBg,
                borderColor: isLocal ? c.pendingBorder : c.depositedBorder,
              },
            ]}
          >
            <Icon
              name={isLocal ? 'cloud-off' : 'cloud-done'}
              size={14}
              color={isLocal ? c.onSecondaryContainer : c.depositedFg}
            />
            <Txt
              variant="labelSmall"
              color={isLocal ? c.onSecondaryContainer : c.depositedFg}
              style={{ letterSpacing: 0.5 }}
            >
              {isLocal ? 'LOCAL DEMO' : 'FIREBASE CLOUD'}
            </Txt>
          </View>
        </View>

        <View style={[styles.ownerDivider, { backgroundColor: c.outline }]} />

        <View style={styles.ownerActions}>
          <AppButton
            label="Shop Details"
            icon="storefront"
            variant="tonal"
            onPress={openShopDialog}
            style={{ flex: 1, paddingHorizontal: 8 }}
            textStyle={{ fontSize: 13 }}
          />
          <AppButton
            label="Sign Out"
            icon="logout"
            variant="dangerOutline"
            onPress={handleSignOut}
            loading={signingOut}
            style={{ flex: 1, paddingHorizontal: 8 }}
            textStyle={{ fontSize: 13 }}
          />
        </View>
      </Card>
    </PageScroll>
  );
}

function SummaryPill({ icon, label, value }: { icon: string; label: string; value: string }) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.summaryPill,
        { backgroundColor: c.surface, borderColor: c.outline },
      ]}
    >
      <View style={[styles.summaryIcon, { backgroundColor: c.surfaceVariant }]}>
        <Icon name={icon} size={17} color={c.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="labelSmall" color={c.mutedInk} numberOfLines={1} style={{ fontSize: 9.5 }}>
          {label.toUpperCase()}
        </Txt>
        <Txt variant="titleMedium" numberOfLines={1} style={{ fontSize: 14 }}>
          {value}
        </Txt>
      </View>
    </View>
  );
}

function CardAction({
  icon,
  label,
  color,
  onPress,
  accessibilityLabel,
}: {
  icon: string;
  label: string;
  color: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.cardAction,
        { backgroundColor: pressed ? '#00000008' : 'transparent' },
      ]}
    >
      <Icon name={icon} size={18} color={color} />
      <Txt variant="labelMedium" color={color} style={{ fontSize: 12 }} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    height: 34,
  },
  shopShadow: {
    borderRadius: 22,
    marginBottom: 12,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  shopCard: {
    borderRadius: 22,
    padding: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  shopDecorA: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -60,
    top: -80,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  shopDecorB: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    left: -40,
    bottom: -50,
    backgroundColor: 'rgba(245,158,11,0.14)',
  },
  shopTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  shopEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shopCode: {
    fontFamily: fonts.monoBold,
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: 3,
    marginTop: 4,
  },
  copyButton: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 11,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  shopActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  shopSecondaryButton: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  syncButton: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  summaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 9,
    paddingVertical: 8,
    minHeight: 54,
  },
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginBottom: 11,
    overflow: 'hidden',
  },
  staffTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  noPhoneBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 3,
  },
  rateBlock: {
    alignItems: 'flex-end',
  },
  rateText: {
    fontFamily: fonts.monoBold,
    fontSize: 15,
    lineHeight: 20,
  },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  cardAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  howCard: {
    marginBottom: 12,
    padding: 14,
  },
  howHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  howIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  howSync: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  ownerCard: {
    marginTop: 2,
    marginBottom: 12,
    padding: 14,
  },
  ownerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ownerModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  ownerDivider: {
    height: 1,
    marginVertical: 12,
  },
  ownerActions: {
    flexDirection: 'row',
    gap: 8,
  },
});

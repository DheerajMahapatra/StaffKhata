import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMAGES } from '@/assets';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Notice } from '@/components/ui/Notice';
import { StaffAvatar } from '@/components/ui/StaffAvatar';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/providers/AuthProvider';
import { useCycle } from '@/providers/CycleProvider';
import { useDialogs } from '@/providers/DialogProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { useTheme } from '@/theme';
import { hapticSelection } from '@/utils/haptics';

interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'attendance', label: 'Attendance', href: '/attendance', icon: 'fact-check' },
  { key: 'hisab', label: 'Hisab', href: '/hisab', icon: 'account-balance-wallet' },
  { key: 'payments', label: 'Payments', href: '/payments', icon: 'payments' },
  { key: 'staff', label: 'Staff', href: '/staff', icon: 'badge' },
];

const RAIL_BREAKPOINT = 700;

export function OwnerShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= RAIL_BREAKPOINT;

  const { session } = useAuth();
  const { data, loading, error, clearError, syncStaffViews } = useOwnerData();
  const { monthKey } = useCycle();
  const { openShopDialog, openStaffDialog, openAdvanceDialog, openPaymentDialog } = useDialogs();
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const isLocal = session?.mode === 'owner' ? session.backend === 'local' : true;
  const ownerName = session?.mode === 'owner' ? session.username : 'Owner';
  const activeKey =
    NAV_ITEMS.find((item) => pathname === item.href || pathname.endsWith(item.href))?.key ??
    'attendance';

  const navigate = (item: NavItem) => {
    hapticSelection();
    if (activeKey === item.key) return;
    router.navigate(item.href as never);
  };

  const handleSyncFromMenu = async () => {
    setMenuOpen(false);
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await syncStaffViews(monthKey);
      showToast(
        result.staffCount === 0
          ? 'Add staff with a phone number to publish their portal'
          : `Synced ${result.staffCount} staff · ${result.monthCount} month${result.monthCount === 1 ? '' : 's'} published`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed. Please try again.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const fabActions = [
    {
      label: 'Add Staff Member',
      caption: 'Name, phone, role & daily rate',
      icon: 'person-add',
      color: c.primary,
      bg: c.primaryContainer,
      onPress: () => openStaffDialog(),
    },
    {
      label: 'Advance / Jama',
      caption: 'Liya or repaid amount with reason',
      icon: 'swap-vert',
      color: c.danger,
      bg: c.dangerBg,
      onPress: () => openAdvanceDialog(),
    },
    {
      label: 'Record Payment',
      caption: 'Cash or Bank / UPI payout',
      icon: 'payments',
      color: c.pendingFg,
      bg: c.secondaryContainer,
      onPress: () => openPaymentDialog(),
    },
    {
      label: 'Sync Staff Phone Views',
      caption: 'Publish read-only portal months',
      icon: 'sync',
      color: c.depositedFg,
      bg: c.depositedBg,
      onPress: handleSyncFromMenu,
    },
  ];

  const runtimeAction = (action: () => void) => {
    setMenuOpen(false);
    setTimeout(action, 60);
  };

  const fabBottom = wide ? 24 : insets.bottom + 78;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {/* Top bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top,
            backgroundColor: c.surface,
            borderBottomColor: c.outline,
          },
        ]}
      >
        <View style={styles.topBarInner}>
          <View style={styles.brand}>
            <View style={[styles.brandLogoWrap, { shadowColor: c.shadow }]}>
              <Image source={IMAGES.logo} style={styles.brandLogo} resizeMode="cover" />
            </View>
            <View style={styles.brandText}>
              <Txt variant="titleLarge" numberOfLines={1} style={styles.brandTitle}>
                StaffKhata
              </Txt>
              <Txt variant="bodySmall" color={c.onSurfaceVariant} numberOfLines={1}>
                {data.profile.shopName || 'My Shop'} · {data.profile.shopCode}
              </Txt>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isLocal ? 'Local demo mode. Open shop details.' : 'Firebase cloud mode. Open shop details.'
              }
              onPress={openShopDialog}
              style={({ pressed }) => [
                styles.modePill,
                {
                  backgroundColor: isLocal ? c.secondaryContainer : c.depositedBg,
                  borderColor: isLocal ? c.pendingBorder : c.depositedBorder,
                  opacity: pressed ? 0.78 : 1,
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
                style={styles.modeText}
              >
                {isLocal ? 'LOCAL DEMO' : 'FIREBASE'}
              </Txt>
            </Pressable>
            {!wide ? (
              <IconButton
                icon="tune"
                accessibilityLabel="Shop details"
                onPress={openShopDialog}
                color={c.onBackground}
                backgroundColor={c.surfaceVariant}
                size={48}
              />
            ) : null}
          </View>
        </View>
      </View>

      {/* Rail + main */}
      <View style={styles.body}>
        {wide ? (
          <View
            style={[
              styles.rail,
              {
                backgroundColor: c.surface,
                borderRightColor: c.outline,
                paddingBottom: Math.max(insets.bottom, 14),
              },
            ]}
          >
            <View style={styles.railNav}>
              {NAV_ITEMS.map((item) => {
                const active = activeKey === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={item.label}
                    onPress={() => navigate(item)}
                    style={({ pressed }) => [
                      styles.railItem,
                      {
                        backgroundColor: active ? c.primaryContainer : 'transparent',
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.railIconWrap,
                        active && { backgroundColor: c.primary },
                      ]}
                    >
                      <Icon
                        name={item.icon}
                        size={21}
                        color={active ? c.onPrimary : c.onSurfaceVariant}
                      />
                    </View>
                    <Txt
                      variant="labelSmall"
                      color={active ? c.onPrimaryContainer : c.onSurfaceVariant}
                      style={styles.railLabel}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.railBottom}>
              <View style={[styles.railDivider, { backgroundColor: c.outline }]} />
              <StaffAvatar name={ownerName || 'Owner'} size={40} />
              <Txt variant="labelSmall" color={c.onSurfaceVariant} style={styles.railOwner} numberOfLines={1}>
                {ownerName}
              </Txt>
              <Txt variant="labelSmall" color={c.mutedInk} style={styles.railOwner} numberOfLines={1}>
                Shop owner
              </Txt>
            </View>
          </View>
        ) : null}

        <View style={styles.main}>
          {error ? (
            <View style={styles.bannerWrap}>
              <Notice
                tone="error"
                message={error}
                action={
                  <Pressable onPress={clearError} accessibilityRole="button" accessibilityLabel="Dismiss error" hitSlop={8}>
                    <Icon name="close" size={18} color={c.danger} />
                  </Pressable>
                }
              />
            </View>
          ) : null}
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={c.primary} />
              <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                Loading your khata…
              </Txt>
            </View>
          ) : null}
          <View style={styles.content}>{children}</View>
        </View>
      </View>

      {/* Mobile bottom navigation */}
      {!wide ? (
        <View
          style={[
            styles.bottomNav,
            {
              paddingBottom: Math.max(insets.bottom, 6),
              backgroundColor: c.surface,
              borderTopColor: c.outline,
            },
          ]}
        >
          {NAV_ITEMS.map((item) => {
            const active = activeKey === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                onPress={() => navigate(item)}
                style={({ pressed }) => [styles.bottomItem, { opacity: pressed ? 0.72 : 1 }]}
              >
                <View
                  style={[
                    styles.bottomIconWrap,
                    { backgroundColor: active ? c.primaryContainer : 'transparent' },
                  ]}
                >
                  <Icon name={item.icon} size={22} color={active ? c.primary : c.mutedInk} />
                </View>
                <Txt
                  variant="labelSmall"
                  color={active ? c.primary : c.mutedInk}
                  style={styles.bottomLabel}
                  numberOfLines={1}
                >
                  {item.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Floating action button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={menuOpen ? 'Close quick actions' : 'Quick actions'}
        accessibilityState={{ expanded: menuOpen }}
        onPress={() => {
          hapticSelection();
          setMenuOpen((previous) => !previous);
        }}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: fabBottom,
            backgroundColor: menuOpen ? c.primary : c.fab,
            shadowColor: c.shadow,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Icon name={menuOpen ? 'close' : 'add'} size={28} color={menuOpen ? c.onPrimary : c.onFab} />
      </Pressable>

      {/* Quick action menu */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
        statusBarTranslucent
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]}
          onPress={() => setMenuOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close quick actions"
        />
        <View
          style={[
            styles.menuCard,
            {
              bottom: fabBottom + 70,
              right: 18,
              backgroundColor: c.surface,
              borderColor: c.outline,
              shadowColor: c.shadow,
            },
          ]}
        >
          <Txt variant="labelSmall" color={c.onSurfaceVariant} style={styles.menuTitle}>
            QUICK ACTIONS
          </Txt>
          {fabActions.map((action, index) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={() => {
                hapticSelection();
                runtimeAction(action.onPress);
              }}
              style={({ pressed }) => [
                styles.menuItem,
                index > 0 && { borderTopWidth: 1, borderTopColor: c.outline },
                { backgroundColor: pressed ? c.surfaceVariant : 'transparent' },
              ]}
            >
              <View style={[styles.menuIcon, { backgroundColor: action.bg }]}>
                {action.icon === 'sync' && syncing ? (
                  <ActivityIndicator size="small" color={action.color} />
                ) : (
                  <Icon name={action.icon} size={20} color={action.color} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="labelLarge">{action.label}</Txt>
                <Txt variant="bodySmall" color={c.onSurfaceVariant}>
                  {action.caption}
                </Txt>
              </View>
              <Icon name="chevron-right" size={20} color={c.mutedInk} />
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    borderBottomWidth: 1,
    zIndex: 5,
  },
  topBarInner: {
    height: 60,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  brandLogoWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    overflow: 'hidden',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    backgroundColor: '#0F3D3E',
  },
  brandLogo: {
    width: 38,
    height: 38,
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 17,
    lineHeight: 22,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    borderWidth: 1,
  },
  modeText: {
    letterSpacing: 0.6,
    fontSize: 10,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  rail: {
    width: 98,
    borderRightWidth: 1,
    alignItems: 'center',
    paddingTop: 14,
  },
  railNav: {
    alignItems: 'center',
    gap: 8,
    width: '100%',
    paddingHorizontal: 8,
  },
  railItem: {
    width: '100%',
    minHeight: 70,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  railIconWrap: {
    width: 38,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLabel: {
    fontSize: 10,
    letterSpacing: 0.2,
  },
  railBottom: {
    marginTop: 'auto',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 8,
    paddingTop: 10,
    gap: 3,
  },
  railDivider: {
    width: '70%',
    height: 1,
    marginBottom: 10,
  },
  railOwner: {
    maxWidth: '100%',
    textAlign: 'center',
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  content: {
    flex: 1,
    minHeight: 0,
  },
  bannerWrap: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 8,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 6,
    paddingHorizontal: 6,
    ...Platform.select({
      web: { boxShadow: '0 -6px 24px rgba(15, 61, 62, 0.08)' } as object,
      default: {
        shadowColor: '#0F3D3E',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -4 },
        elevation: 10,
      },
    }),
  },
  bottomItem: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 14,
  },
  bottomIconWrap: {
    width: 46,
    height: 30,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLabel: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  fab: {
    position: 'absolute',
    right: 18,
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    elevation: 12,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  menuCard: {
    position: 'absolute',
    width: 306,
    maxWidth: '86%',
    borderRadius: 22,
    borderWidth: 1,
    paddingTop: 10,
    paddingBottom: 6,
    overflow: 'hidden',
    shadowOpacity: 0.26,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 20,
  },
  menuTitle: {
    letterSpacing: 1,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 60,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

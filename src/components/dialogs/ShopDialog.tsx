import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { AppButton } from '@/components/ui/AppButton';
import { FormInput } from '@/components/ui/FormInput';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/providers/AuthProvider';
import { useOwnerData } from '@/providers/OwnerDataProvider';
import { useToast } from '@/providers/ToastProvider';
import { useTheme } from '@/theme';
import { hapticSuccess } from '@/utils/haptics';
import { normalizeShopCode } from '@/utils/keys';

interface ShopDialogProps {
  onClose: () => void;
}

export function ShopDialog({ onClose }: ShopDialogProps) {
  const theme = useTheme();
  const c = theme.colors;
  const { data, updateProfile } = useOwnerData();
  const { session, cloudEnabled, signOut } = useAuth();
  const { showToast } = useToast();

  const [shopName, setShopName] = useState(data.profile.shopName || 'My Shop');
  const [shopCode, setShopCode] = useState(data.profile.shopCode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isLocal = session?.mode === 'owner' ? session.backend === 'local' : !cloudEnabled;
  const username = session?.mode === 'owner' ? session.username : 'Owner';
  const codeChanged = normalizeShopCode(shopCode) !== data.profile.shopCode;

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    const cleanName = shopName.trim();
    if (!cleanName) {
      setError('Shop name is required.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ shopCode, shopName: cleanName });
      hapticSuccess();
      showToast(
        isLocal && codeChanged ? 'Shop details saved · new shop code active' : 'Shop details saved',
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save shop details.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      onClose();
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <AppDialog
      title="Shop Details"
      subtitle="Shop identity, owner login and the staff phone login code."
      icon="storefront"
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
            label="Save Changes"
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
        label="Shop name"
        value={shopName}
        onChangeText={setShopName}
        placeholder="e.g. Sharma Tea Stall"
        icon="storefront"
        autoCapitalize="words"
        maxLength={60}
        testID="shop-name-input"
      />

      <FormInput
        label="Shop code"
        value={shopCode}
        onChangeText={(value) => setShopCode(normalizeShopCode(value))}
        placeholder="e.g. RAJU01"
        icon="qr-code-2"
        autoCapitalize="characters"
        maxLength={10}
        editable={isLocal}
        hint={
          isLocal
            ? '4–10 letters or numbers. Staff use this code with their phone number to sign in. You can rename it in local demo mode.'
            : 'Shop code is permanent in Firebase mode so your owner login keeps working.'
        }
        testID="shop-code-input"
      />

      <View style={[styles.infoCard, { backgroundColor: c.surfaceVariant, borderColor: c.outline }]}>
        <InfoRow
          icon={isLocal ? 'cloud-off' : 'cloud-done'}
          label="Storage mode"
          value={isLocal ? 'Local demo (this device only)' : 'Firebase cloud sync'}
          fg={c.onBackground}
          muted={c.onSurfaceVariant}
        />
        <View style={[styles.divider, { backgroundColor: c.outline }]} />
        <InfoRow
          icon="admin-panel-settings"
          label="Owner username"
          value={username}
          fg={c.onBackground}
          muted={c.onSurfaceVariant}
        />
        <View style={[styles.divider, { backgroundColor: c.outline }]} />
        <View style={styles.portalNote}>
          <Icon name="info-outline" size={17} color={c.onSurfaceVariant} />
          <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
            Staff open the Staff login tab and enter this shop code + their phone number. Only the
            months you publish with “Sync Staff Phone Views” are visible to them, and the portal is
            read-only.
          </Txt>
        </View>
      </View>

      <AppButton
        label="Sign Out"
        icon="logout"
        variant="dangerOutline"
        onPress={handleSignOut}
        loading={signingOut}
        disabled={saving}
        fullWidth
        style={{ marginTop: 4 }}
      />
    </AppDialog>
  );
}

function InfoRow({
  icon,
  label,
  value,
  fg,
  muted,
}: {
  icon: string;
  label: string;
  value: string;
  fg: string;
  muted: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={18} color={muted} />
      <Txt variant="bodySmall" color={muted} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant="labelMedium" color={fg} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  infoCard: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
  },
  divider: {
    height: 1,
    marginVertical: 3,
  },
  portalNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: 6,
  },
});

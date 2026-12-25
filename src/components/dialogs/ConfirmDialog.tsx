import React, { useState } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { AppButton } from '@/components/ui/AppButton';
import { Notice } from '@/components/ui/Notice';
import { useTheme } from '@/theme';

export type ConfirmTone = 'danger' | 'primary' | 'success';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  tone?: ConfirmTone;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  icon,
  tone = 'danger',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const c = theme.colors;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const palette =
    tone === 'danger'
      ? { bg: c.dangerBg, fg: c.danger, button: c.danger, onButton: c.onDanger }
      : tone === 'success'
        ? { bg: c.presentBg, fg: c.presentFg, button: c.presentFg, onButton: theme.dark ? '#052E16' : '#FFFFFF' }
        : { bg: c.primaryContainer, fg: c.primary, button: c.primary, onButton: c.onPrimary };

  const handleConfirm = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The action could not be completed.');
      setBusy(false);
    }
  };

  return (
    <AppDialog
      title={title}
      icon={icon ?? (tone === 'danger' ? 'warning-amber' : tone === 'success' ? 'check-circle' : 'help-outline')}
      iconBackground={palette.bg}
      iconColor={palette.fg}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <AppButton
            label={cancelLabel}
            variant="ghost"
            onPress={onClose}
            style={{ flex: 1 }}
            disabled={busy}
          />
          <AppButton
            label={confirmLabel}
            onPress={handleConfirm}
            loading={busy}
            style={{ flex: 1.2 }}
            backgroundColor={palette.button}
            textColor={palette.onButton}
            testID="confirm-dialog-button"
          />
        </>
      }
    >
      {error ? <Notice tone="error" message={error} /> : null}
      <Notice tone={tone === 'danger' ? 'warning' : 'info'} message={message} />
    </AppDialog>
  );
}

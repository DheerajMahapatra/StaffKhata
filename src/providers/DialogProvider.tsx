import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AdvanceDialog } from '@/components/dialogs/AdvanceDialog';
import { ConfirmDialog, type ConfirmTone } from '@/components/dialogs/ConfirmDialog';
import { PaymentDialog } from '@/components/dialogs/PaymentDialog';
import { ShopDialog } from '@/components/dialogs/ShopDialog';
import { StaffDialog } from '@/components/dialogs/StaffDialog';
import type {
  AdvanceEntry,
  CashPayment,
  PaymentMode,
  StaffMember,
} from '@/types/khata';

export interface OpenAdvanceOptions {
  staffId?: string;
  entry?: AdvanceEntry;
}

export interface OpenPaymentOptions {
  staffId?: string;
  entry?: CashPayment;
  mode?: PaymentMode;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  tone?: ConfirmTone;
  onConfirm: () => Promise<void> | void;
}

interface DialogContextValue {
  openStaffDialog: (staff?: StaffMember) => void;
  openAdvanceDialog: (options?: OpenAdvanceOptions) => void;
  openPaymentDialog: (options?: OpenPaymentOptions) => void;
  openShopDialog: () => void;
  confirm: (options: ConfirmOptions) => void;
  closeDialog: () => void;
}

type DialogEntry =
  | { key: number; type: 'staff'; staff?: StaffMember }
  | { key: number; type: 'advance'; options: OpenAdvanceOptions }
  | { key: number; type: 'payment'; options: OpenPaymentOptions }
  | { key: number; type: 'shop' }
  | { key: number; type: 'confirm'; options: ConfirmOptions };

const DialogContext = createContext<DialogContextValue | null>(null);

/**
 * Owner dialogs (Staff, Advance, Payment, Shop details, Confirm) live here so
 * any owner screen can open them. The host is rendered next to children.
 */
export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogEntry | null>(null);
  const counter = useRef(0);

  const nextKey = () => {
    counter.current += 1;
    return counter.current;
  };

  const closeDialog = useCallback(() => setDialog(null), []);

  const openStaffDialog = useCallback((staff?: StaffMember) => {
    setDialog({ key: nextKey(), type: 'staff', staff });
  }, []);

  const openAdvanceDialog = useCallback((options: OpenAdvanceOptions = {}) => {
    setDialog({ key: nextKey(), type: 'advance', options });
  }, []);

  const openPaymentDialog = useCallback((options: OpenPaymentOptions = {}) => {
    setDialog({ key: nextKey(), type: 'payment', options });
  }, []);

  const openShopDialog = useCallback(() => {
    setDialog({ key: nextKey(), type: 'shop' });
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    setDialog({ key: nextKey(), type: 'confirm', options });
  }, []);

  const value = useMemo<DialogContextValue>(
    () => ({
      openStaffDialog,
      openAdvanceDialog,
      openPaymentDialog,
      openShopDialog,
      confirm,
      closeDialog,
    }),
    [openStaffDialog, openAdvanceDialog, openPaymentDialog, openShopDialog, confirm, closeDialog],
  );

  return (
    <DialogContext.Provider value={value}>
      {children}
      {dialog?.type === 'staff' ? (
        <StaffDialog key={dialog.key} staff={dialog.staff} onClose={closeDialog} />
      ) : null}
      {dialog?.type === 'advance' ? (
        <AdvanceDialog
          key={dialog.key}
          staffId={dialog.options.staffId}
          entry={dialog.options.entry}
          onClose={closeDialog}
        />
      ) : null}
      {dialog?.type === 'payment' ? (
        <PaymentDialog
          key={dialog.key}
          staffId={dialog.options.staffId}
          entry={dialog.options.entry}
          mode={dialog.options.mode}
          onClose={closeDialog}
        />
      ) : null}
      {dialog?.type === 'shop' ? <ShopDialog key={dialog.key} onClose={closeDialog} /> : null}
      {dialog?.type === 'confirm' ? (
        <ConfirmDialog
          key={dialog.key}
          title={dialog.options.title}
          message={dialog.options.message}
          confirmLabel={dialog.options.confirmLabel}
          cancelLabel={dialog.options.cancelLabel}
          icon={dialog.options.icon}
          tone={dialog.options.tone}
          onConfirm={dialog.options.onConfirm}
          onClose={closeDialog}
        />
      ) : null}
    </DialogContext.Provider>
  );
}

export function useDialogs(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialogs must be used inside DialogProvider');
  return ctx;
}

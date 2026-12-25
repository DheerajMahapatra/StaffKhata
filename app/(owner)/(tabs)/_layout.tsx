import React from 'react';
import { Slot } from 'expo-router';
import { OwnerShell } from '@/components/owner/OwnerShell';

export default function OwnerTabsLayout() {
  return (
    <OwnerShell>
      <Slot />
    </OwnerShell>
  );
}

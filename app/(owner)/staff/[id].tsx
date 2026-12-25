import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StaffDetailScreen } from '@/screens/StaffDetailScreen';

export default function StaffDetailRoute() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  return <StaffDetailScreen staffId={rawId ? String(rawId) : ''} />;
}

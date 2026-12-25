import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/providers/AuthProvider';
import { StaffPortalScreen } from '@/screens/StaffPortalScreen';
import { useTheme } from '@/theme';

export default function PortalRoute() {
  const theme = useTheme();
  const c = theme.colors;
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator size="large" color={c.primary} />
        <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={{ marginTop: 10 }}>
          Loading staff portal…
        </Txt>
      </View>
    );
  }

  if (session?.mode === 'owner') {
    return <Redirect href="/attendance" />;
  }
  if (!session) {
    return <Redirect href="/" />;
  }

  return <StaffPortalScreen />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});

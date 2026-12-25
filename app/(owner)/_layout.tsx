import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { CycleProvider } from '@/providers/CycleProvider';
import { DialogProvider } from '@/providers/DialogProvider';
import { OwnerDataProvider } from '@/providers/OwnerDataProvider';
import { useTheme } from '@/theme';
import { Txt } from '@/components/ui/Txt';

export default function OwnerLayout() {
  const theme = useTheme();
  const c = theme.colors;
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator size="large" color={c.primary} />
        <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={{ marginTop: 10 }}>
          Loading owner khata…
        </Txt>
      </View>
    );
  }

  if (!session || session.mode !== 'owner') {
    return <Redirect href="/" />;
  }

  return (
    <OwnerDataProvider>
      <CycleProvider>
        <DialogProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.background },
              animation: 'fade',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="staff/[id]" options={{ animation: 'slide_from_right' }} />
          </Stack>
        </DialogProvider>
      </CycleProvider>
    </OwnerDataProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});

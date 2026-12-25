import React from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { IMAGES } from '@/assets';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/providers/AuthProvider';
import { AuthScreen } from '@/screens/AuthScreen';
import { useTheme } from '@/theme';

export default function IndexRoute() {
  const theme = useTheme();
  const c = theme.colors;
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={[styles.boot, { backgroundColor: c.background }]}>
        <View style={[styles.logoWrap, { shadowColor: c.shadow }]}>
          <Image source={IMAGES.logo} style={styles.logo} resizeMode="cover" />
        </View>
        <Txt variant="headlineMedium" style={{ marginTop: 14 }}>
          StaffKhata
        </Txt>
        <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={{ marginTop: 4 }}>
          Opening your khata…
        </Txt>
        <ActivityIndicator size="small" color={c.primary} style={{ marginTop: 18 }} />
      </View>
    );
  }

  if (session?.mode === 'owner') {
    return <Redirect href="/attendance" />;
  }
  if (session?.mode === 'staff') {
    return <Redirect href="/portal" />;
  }
  return <AuthScreen />;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoWrap: {
    width: 84,
    height: 84,
    borderRadius: 26,
    overflow: 'hidden',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    backgroundColor: '#0F3D3E',
  },
  logo: {
    width: 84,
    height: 84,
  },
});

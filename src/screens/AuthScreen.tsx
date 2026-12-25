import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMAGES } from '@/assets';
import {
  InteractiveAuthBackdrop,
  type AuthRipple,
} from '@/components/auth/InteractiveAuthBackdrop';
import { AuthLogo } from '@/components/auth/AuthLogo';
import { SlidingAuthModeToggle, type AuthMode } from '@/components/auth/SlidingAuthModeToggle';
import { FormInput } from '@/components/ui/FormInput';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Txt } from '@/components/ui/Txt';
import { friendlyError } from '@/firebase/errors';
import { useAuth } from '@/providers/AuthProvider';
import { fonts, useTheme } from '@/theme';
import { hapticError, hapticSuccess } from '@/utils/haptics';
import { isValidShopCode, normalizeShopCode } from '@/utils/keys';

const BOUNCY = { damping: 16, stiffness: 150 };
const WIDE_LAYOUT = 980;

export function AuthScreen() {
  const theme = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE_LAYOUT;
  const { signInOwner, signInStaff, cloudEnabled } = useAuth();

  const [mode, setMode] = useState<AuthMode>('OWNER');
  const [busy, setBusy] = useState(false);

  // Owner fields
  const [shopCode, setShopCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Staff fields
  const [staffShopCode, setStaffShopCode] = useState('');
  const [phone, setPhone] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [ripples, setRipples] = useState<AuthRipple[]>([]);
  const rippleId = useRef(0);
  const rippleTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  /* ---------------- Shared animation drivers ---------------- */
  const modeProgress = useSharedValue(0);
  const drift = useSharedValue(0);
  const pulse = useSharedValue(1);
  const dots = useSharedValue(0);
  const pointerX = useSharedValue(0.5);
  const pointerY = useSharedValue(0.42);
  const entranceScale = useSharedValue(0.72);
  const cardEntrance = useSharedValue(0);
  const formOpacity = useSharedValue(1);
  const formTranslate = useSharedValue(0);
  const errorShake = useSharedValue(0);
  const firstModeRun = useRef(true);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, { duration: 16000, easing: Easing.linear }),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withTiming(1.12, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    dots.value = withRepeat(
      withTiming(1, { duration: 24000, easing: Easing.linear }),
      -1,
      false,
    );
    entranceScale.value = withDelay(80, withSpring(1, { damping: 13, stiffness: 130 }));
    cardEntrance.value = withDelay(
      160,
      withTiming(1, { duration: 560, easing: Easing.bezier(0.2, 0.7, 0.2, 1) }),
    );
  }, [cardEntrance, dots, drift, entranceScale, pulse]);

  useEffect(() => {
    modeProgress.value = withTiming(mode === 'STAFF' ? 1 : 0, {
      duration: 420,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
    });
    if (firstModeRun.current) {
      firstModeRun.current = false;
      return;
    }
    formOpacity.value = 0;
    formTranslate.value = 14;
    formOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) });
    formTranslate.value = withSpring(0, { damping: 16, stiffness: 170 });
  }, [formOpacity, formTranslate, mode, modeProgress]);

  useEffect(
    () => () => {
      rippleTimers.current.forEach((timer) => clearTimeout(timer));
    },
    [],
  );

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardEntrance.value,
    transform: [{ translateY: interpolate(cardEntrance.value, [0, 1], [26, 0]) }],
  }));

  const formStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateY: formTranslate.value }],
  }));

  const errorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(errorShake.value, [-1, 1], [-9, 9]) }],
  }));

  /* ---------------- Ripples ---------------- */
  const addRipple = useCallback((x: number, y: number) => {
    rippleId.current += 1;
    const id = rippleId.current;
    pointerX.value = x / Math.max(width, 1);
    pointerY.value = y / Math.max(height, 1);
    setRipples((previous) => [...previous.slice(-4), { id, x, y }]);
    const timer = setTimeout(() => {
      setRipples((previous) => previous.filter((item) => item.id !== id));
    }, 900);
    rippleTimers.current.push(timer);
  }, [height, pointerX, pointerY, width]);

  /* ---------------- Shake ---------------- */
  const triggerShake = useCallback(() => {
    hapticError();
    errorShake.value = 0;
    errorShake.value = withSequence(
      withTiming(1, { duration: 65 }),
      withTiming(-1, { duration: 65 }),
      withTiming(0.75, { duration: 60 }),
      withTiming(-0.75, { duration: 60 }),
      withTiming(0.4, { duration: 50 }),
      withTiming(-0.25, { duration: 45 }),
      withTiming(0, { duration: 45 }),
    );
  }, [errorShake]);

  const showError = useCallback(
    (message: string) => {
      setError(message);
      triggerShake();
    },
    [triggerShake],
  );

  const changeMode = (next: AuthMode) => {
    if (next === mode) return;
    setMode(next);
    setError(null);
  };

  /* ---------------- Submit ---------------- */
  const handleSubmit = async () => {
    if (busy) return;
    setError(null);

    if (mode === 'OWNER') {
      const code = normalizeShopCode(shopCode);
      if (!code) {
        showError('Enter your shop code to continue.');
        return;
      }
      if (!isValidShopCode(code)) {
        showError('Shop code must be 4–10 letters or numbers.');
        return;
      }
      if (!username.trim()) {
        showError('Enter your owner username.');
        return;
      }
      if (password.length < 6) {
        showError('Password must be at least 6 characters.');
        return;
      }

      setBusy(true);
      try {
        await signInOwner({ shopCode: code, username: username.trim(), password });
        hapticSuccess();
      } catch (err) {
        showError(
          err instanceof Error && !/firebase/i.test(err.message)
            ? err.message
            : friendlyError(err, 'Could not sign in. Check your details and try again.'),
        );
        setBusy(false);
      }
      return;
    }

    const code = normalizeShopCode(staffShopCode);
    const digits = phone.replace(/\D/g, '');
    if (!code) {
      showError('Enter the shop code shared by your owner.');
      return;
    }
    if (!isValidShopCode(code)) {
      showError('Shop code must be 4–10 letters or numbers.');
      return;
    }
    if (digits.length < 7 || digits.length > 15) {
      showError('Enter a valid phone number (7–15 digits).');
      return;
    }

    setBusy(true);
    try {
      await signInStaff({ shopCode: code, phone: digits });
      hapticSuccess();
    } catch (err) {
      showError(
        err instanceof Error && !/firebase/i.test(err.message)
          ? err.message
          : friendlyError(err, 'Could not open the staff portal. Check your details and try again.'),
      );
      setBusy(false);
    }
  };

  const submitLabel = useMemo(() => {
    if (busy) return mode === 'OWNER' ? 'Opening khata…' : 'Checking your phone login…';
    if (mode === 'OWNER') return cloudEnabled ? 'Sign In as Owner' : 'Open Owner Khata';
    return cloudEnabled ? 'Open Staff Portal' : 'Open Staff Portal';
  }, [busy, cloudEnabled, mode]);

  /**
   * Ripple origin follows any tap/press. Native touches come through
   * onTouchStart; on web we also listen to DOM clicks (mouse + touch).
   */
  const handleRippleEvent = useCallback(
    (event: any) => {
      const native = event?.nativeEvent;
      if (!native) return;
      const touch = native.touches?.[0] ?? native.changedTouches?.[0];
      const x =
        typeof touch?.pageX === 'number'
          ? touch.pageX
          : typeof native.pageX === 'number'
            ? native.pageX
            : typeof native.clientX === 'number'
              ? native.clientX
              : undefined;
      const y =
        typeof touch?.pageY === 'number'
          ? touch.pageY
          : typeof native.pageY === 'number'
            ? native.pageY
            : typeof native.clientY === 'number'
              ? native.clientY
              : undefined;
      if (typeof x === 'number' && typeof y === 'number') addRipple(x, y);
    },
    [addRipple],
  );
  const webClickProps: Record<string, unknown> = Platform.OS === 'web'
    ? { onClick: handleRippleEvent }
    : {};

  const submitColors: [string, string] =
    mode === 'OWNER' ? ['#0F3D3E', '#1A5A5C'] : ['#D97706', '#F59E0B'];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <InteractiveAuthBackdrop
        width={width}
        height={height}
        modeProgress={modeProgress}
        drift={drift}
        pulse={pulse}
        dots={dots}
        pointerX={pointerX}
        pointerY={pointerY}
        ripples={ripples}
      />

      {/* Tap-catcher for ripples sits behind the content */}
      <Pressable
        style={StyleSheet.absoluteFill}
        accessible={false}
        onPress={(event) => {
          addRipple(event.nativeEvent.locationX, event.nativeEvent.locationY);
        }}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        onTouchStart={handleRippleEvent}
        {...webClickProps}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + (wide ? 28 : 18),
              paddingBottom: Math.max(insets.bottom, 18) + 26,
              minHeight: height,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {wide ? (
            <View style={styles.wideRow}>
              <View style={styles.heroPanel}>
                <View style={[styles.heroImageWrap, { borderColor: c.outline }]}>
                  <Image source={IMAGES.authHero} style={styles.heroImage} resizeMode="cover" />
                  <LinearGradient
                    colors={['rgba(15,61,62,0.02)', 'rgba(10,46,46,0.55)', 'rgba(10,46,46,0.94)']}
                    locations={[0, 0.55, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.heroOverlay}>
                    <View style={styles.heroBadge}>
                      <Icon name="verified-user" size={14} color="#CFE6E1" />
                      <Txt variant="labelSmall" color="#CFE6E1" style={{ letterSpacing: 1 }}>
                        BI-MONTHLY PAYROLL KHAATA
                      </Txt>
                    </View>
                    <Txt
                      variant="displaySmall"
                      color="#FFFFFF"
                      style={{ fontSize: 32, lineHeight: 38, marginTop: 8 }}
                    >
                      Simple attendance.{'\n'}Clear hisab.
                    </Txt>
                    <Txt variant="bodyMedium" color="#CFE6E1" style={{ marginTop: 8, maxWidth: 400 }}>
                      Full / Half / Absent register, wages, advances, Jama, cash & bank payments —
                      all in one clean ledger.
                    </Txt>
                  </View>
                </View>

                <View style={styles.featureList}>
                  {[
                    ['fact-check', 'Part 1 (1–15) & Part 2 (16–month end) attendance register'],
                    ['account-balance-wallet', 'Exact gross wage, advance and Baki calculations'],
                    ['smartphone', 'Sync a read-only portal to every staff phone'],
                  ].map(([icon, text]) => (
                    <View key={text} style={styles.featureRow}>
                      <View style={[styles.featureIcon, { backgroundColor: c.primaryContainer }]}>
                        <Icon name={icon} size={19} color={c.primary} />
                      </View>
                      <Txt variant="bodyMedium" color={c.onBackground} style={{ flex: 1 }}>
                        {text}
                      </Txt>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.authColumn}>
                <BrandBlock
                  mode={mode}
                  modeProgress={modeProgress}
                  entranceScale={entranceScale}
                />
                <Animated.View
                  style={[
                    styles.card,
                    {
                      backgroundColor: c.surface,
                      borderColor: c.outline,
                      shadowColor: c.shadow,
                    },
                    cardStyle,
                  ]}
                >
                  <SlidingAuthModeToggle
                    mode={mode}
                    onChange={changeMode}
                    modeProgress={modeProgress}
                  />

                  <Animated.View style={[styles.form, formStyle]}>
                    <View style={{ marginBottom: 12 }}>
                      <Txt variant="titleLarge">
                        {mode === 'OWNER' ? 'Owner sign in' : 'Staff sign in'}
                      </Txt>
                      <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ marginTop: 2 }}>
                        {mode === 'OWNER'
                          ? 'Open your shop khata to mark attendance and manage payments.'
                          : 'Enter the shop code + phone your owner added, then Sync Staff Phone Views.'}
                      </Txt>
                    </View>

                    {mode === 'OWNER' ? (
                      <>
                        <FormInput
                          label="Shop code"
                          value={shopCode}
                          onChangeText={(value) => {
                            setShopCode(normalizeShopCode(value));
                            if (error) setError(null);
                          }}
                          placeholder="e.g. RAJU01"
                          icon="qr-code-2"
                          autoCapitalize="characters"
                          maxLength={10}
                          hint="4–10 letters or numbers. Your staff use this same code."
                          testID="owner-shop-code"
                        />
                        <FormInput
                          label="Username"
                          value={username}
                          onChangeText={(value) => {
                            setUsername(value);
                            if (error) setError(null);
                          }}
                          placeholder="e.g. Owner"
                          icon="person"
                          autoCapitalize="none"
                          maxLength={30}
                          testID="owner-username"
                        />
                        <FormInput
                          label="Password"
                          value={password}
                          onChangeText={(value) => {
                            setPassword(value);
                            if (error) setError(null);
                          }}
                          placeholder="Minimum 6 characters"
                          icon="lock"
                          secureTextEntry
                          maxLength={64}
                          returnKeyType="go"
                          onSubmitEditing={handleSubmit}
                          hint={
                            cloudEnabled
                              ? 'First sign-in with a new shop code creates the owner account.'
                              : 'Local demo only: your password stays on this device.'
                          }
                          testID="owner-password"
                        />
                      </>
                    ) : (
                      <>
                        <FormInput
                          label="Shop code"
                          value={staffShopCode}
                          onChangeText={(value) => {
                            setStaffShopCode(normalizeShopCode(value));
                            if (error) setError(null);
                          }}
                          placeholder="e.g. RAJU01"
                          icon="qr-code-2"
                          autoCapitalize="characters"
                          maxLength={10}
                          hint="Ask your shop owner for this code."
                          testID="staff-shop-code"
                        />
                        <FormInput
                          label="Phone number"
                          value={phone}
                          onChangeText={(value) => {
                            setPhone(value.replace(/[^\d\s+-]/g, '').slice(0, 18));
                            if (error) setError(null);
                          }}
                          placeholder="e.g. 9876543210"
                          icon="phone"
                          keyboardType="phone-pad"
                          autoComplete="tel"
                          returnKeyType="go"
                          onSubmitEditing={handleSubmit}
                          hint="Use the same number your owner saved in the Staff tab."
                          testID="staff-phone"
                        />
                      </>
                    )}

                    {error ? (
                      <Animated.View style={errorStyle}>
                        <Notice tone="error" message={error} />
                      </Animated.View>
                    ) : null}

                    <ShimmerSignInButton
                      label={submitLabel}
                      icon={mode === 'OWNER' ? 'login' : 'smartphone'}
                      loading={busy}
                      colors={submitColors}
                      onPress={handleSubmit}
                      testID="auth-submit"
                    />

                    <View style={styles.helperRow}>
                      <Icon name="info-outline" size={15} color={c.mutedInk} />
                      <Txt variant="bodySmall" color={c.mutedInk} style={{ flex: 1 }}>
                        {mode === 'OWNER'
                          ? cloudEnabled
                            ? 'Cloud mode: owner account + staff portal run on Firebase.'
                            : 'Local demo mode: the first owner sign-in creates this shop on this device.'
                          : cloudEnabled
                            ? 'Your owner controls what is published. This portal is read-only.'
                            : 'Local demo mode: this works on this device after the owner taps Sync Staff Phone Views.'}
                      </Txt>
                    </View>
                  </Animated.View>
                </Animated.View>

                <ModeFooter cloudEnabled={cloudEnabled} />
              </View>
            </View>
          ) : (
            <View style={styles.narrowColumn}>
              <BrandBlock mode={mode} modeProgress={modeProgress} entranceScale={entranceScale} />

              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: c.surface,
                    borderColor: c.outline,
                    shadowColor: c.shadow,
                  },
                  cardStyle,
                ]}
              >
                <SlidingAuthModeToggle mode={mode} onChange={changeMode} modeProgress={modeProgress} />

                <Animated.View style={[styles.form, formStyle]}>
                  <View style={{ marginBottom: 12 }}>
                    <Txt variant="titleLarge">
                      {mode === 'OWNER' ? 'Owner sign in' : 'Staff sign in'}
                    </Txt>
                    <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ marginTop: 2 }}>
                      {mode === 'OWNER'
                        ? 'Open your shop khata to mark attendance and manage payments.'
                        : 'Enter the shop code + phone your owner added, then Sync Staff Phone Views.'}
                    </Txt>
                  </View>

                  {mode === 'OWNER' ? (
                    <>
                      <FormInput
                        label="Shop code"
                        value={shopCode}
                        onChangeText={(value) => {
                          setShopCode(normalizeShopCode(value));
                          if (error) setError(null);
                        }}
                        placeholder="e.g. RAJU01"
                        icon="qr-code-2"
                        autoCapitalize="characters"
                        maxLength={10}
                        hint="4–10 letters or numbers. Your staff use this same code."
                        testID="owner-shop-code"
                      />
                      <FormInput
                        label="Username"
                        value={username}
                        onChangeText={(value) => {
                          setUsername(value);
                          if (error) setError(null);
                        }}
                        placeholder="e.g. Owner"
                        icon="person"
                        autoCapitalize="none"
                        maxLength={30}
                        testID="owner-username"
                      />
                      <FormInput
                        label="Password"
                        value={password}
                        onChangeText={(value) => {
                          setPassword(value);
                          if (error) setError(null);
                        }}
                        placeholder="Minimum 6 characters"
                        icon="lock"
                        secureTextEntry
                        maxLength={64}
                        returnKeyType="go"
                        onSubmitEditing={handleSubmit}
                        hint={
                          cloudEnabled
                            ? 'First sign-in with a new shop code creates the owner account.'
                            : 'Local demo only: your password stays on this device.'
                        }
                        testID="owner-password"
                      />
                    </>
                  ) : (
                    <>
                      <FormInput
                        label="Shop code"
                        value={staffShopCode}
                        onChangeText={(value) => {
                          setStaffShopCode(normalizeShopCode(value));
                          if (error) setError(null);
                        }}
                        placeholder="e.g. RAJU01"
                        icon="qr-code-2"
                        autoCapitalize="characters"
                        maxLength={10}
                        hint="Ask your shop owner for this code."
                        testID="staff-shop-code"
                      />
                      <FormInput
                        label="Phone number"
                        value={phone}
                        onChangeText={(value) => {
                          setPhone(value.replace(/[^\d\s+-]/g, '').slice(0, 18));
                          if (error) setError(null);
                        }}
                        placeholder="e.g. 9876543210"
                        icon="phone"
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        returnKeyType="go"
                        onSubmitEditing={handleSubmit}
                        hint="Use the same number your owner saved in the Staff tab."
                        testID="staff-phone"
                      />
                    </>
                  )}

                  {error ? (
                    <Animated.View style={errorStyle}>
                      <Notice tone="error" message={error} />
                    </Animated.View>
                  ) : null}

                  <ShimmerSignInButton
                    label={submitLabel}
                    icon={mode === 'OWNER' ? 'login' : 'smartphone'}
                    loading={busy}
                    colors={submitColors}
                    onPress={handleSubmit}
                    testID="auth-submit"
                  />

                  <View style={styles.helperRow}>
                    <Icon name="info-outline" size={15} color={c.mutedInk} />
                    <Txt variant="bodySmall" color={c.mutedInk} style={{ flex: 1 }}>
                      {mode === 'OWNER'
                        ? cloudEnabled
                          ? 'Cloud mode: owner account + staff portal run on Firebase.'
                          : 'Local demo mode: the first owner sign-in creates this shop on this device.'
                        : cloudEnabled
                          ? 'Your owner controls what is published. This portal is read-only.'
                          : 'Local demo mode: this works on this device after the owner taps Sync Staff Phone Views.'}
                    </Txt>
                  </View>
                </Animated.View>
              </Animated.View>

              <ModeFooter cloudEnabled={cloudEnabled} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Brand block with bobbing logo, halo, title and shimmer accent       */
/* ------------------------------------------------------------------ */

function BrandBlock({
  mode,
  modeProgress,
  entranceScale,
}: {
  mode: AuthMode;
  modeProgress: SharedValue<number>;
  entranceScale: SharedValue<number>;
}) {
  const theme = useTheme();
  const c = theme.colors;
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
  }, [shimmer]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shimmer.value, [0, 1], [-70, 190]) }],
  }));

  return (
    <View style={styles.brandBlock}>
      <AuthLogo mode={mode} modeProgress={modeProgress} entranceScale={entranceScale} />
      <Txt variant="displaySmall" style={styles.brandTitle} accessibilityRole="header">
        StaffKhata
      </Txt>
      <View style={[styles.titleAccent, { backgroundColor: c.surfaceVariant }]}>
        <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
          <LinearGradient
            colors={['rgba(217,119,6,0)', '#F59E0B', '#2B7A78', 'rgba(43,122,120,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
      <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={styles.brandSubtitle}>
        Simple attendance. Clear hisab.
      </Txt>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Shimmer sign-in button with press-scale spring                      */
/* ------------------------------------------------------------------ */

interface ShimmerSignInButtonProps {
  label: string;
  icon: string;
  loading: boolean;
  colors: [string, string];
  onPress: () => void;
  testID?: string;
}

function ShimmerSignInButton({ label, icon, loading, colors, onPress, testID }: ShimmerSignInButtonProps) {
  const shimmer = useSharedValue(-1);
  const scale = useSharedValue(1);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
  }, [shimmer]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shimmer.value, [-1, 1], [-140, 460]) }, { skewX: '-18deg' }],
  }));

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.signInShadow, scaleStyle, { shadowColor: colors[0] }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: loading, busy: loading }}
        disabled={loading}
        onPress={onPress}
        onPressIn={() => {
          scale.value = withSpring(0.97, { damping: 16, stiffness: 320 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, BOUNCY);
        }}
        style={({ pressed }) => [styles.signInButton, { opacity: pressed ? 0.92 : 1 }]}
      >
        <LinearGradient
          colors={[colors[0], colors[1]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View pointerEvents="none" style={[styles.shimmerBand, shimmerStyle]}>
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {loading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Icon name={icon} size={20} color="#FFFFFF" />
        )}
        <Txt variant="labelLarge" color="#FFFFFF" style={styles.signInLabel} numberOfLines={1}>
          {label}
        </Txt>
        {!loading ? <Icon name="arrow-forward" size={20} color="#FFFFFF" /> : null}
      </Pressable>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Storage mode footer                                                 */
/* ------------------------------------------------------------------ */

function ModeFooter({ cloudEnabled }: { cloudEnabled: boolean }) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      style={[
        styles.modeFooter,
        { backgroundColor: c.glass, borderColor: c.outline },
      ]}
    >
      <Icon name={cloudEnabled ? 'cloud-done' : 'cloud-off'} size={17} color={c.onSurfaceVariant} />
      <Txt variant="bodySmall" color={c.onSurfaceVariant} style={{ flex: 1 }}>
        {cloudEnabled
          ? 'Firebase cloud mode is active. Attendance, hisab and staff portal snapshots sync across devices.'
          : 'Local demo mode. Data is saved only on this device. Unset EXPO_PUBLIC_LOCAL_MODE to use Firebase cloud sync.'}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  wideRow: {
    width: '100%',
    maxWidth: 1060,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 38,
  },
  heroPanel: {
    flex: 1,
    maxWidth: 540,
  },
  heroImageWrap: {
    width: '100%',
    aspectRatio: 1.18,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#0F3D3E',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 22,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  featureList: {
    marginTop: 18,
    gap: 10,
    paddingHorizontal: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authColumn: {
    width: 440,
    maxWidth: '100%',
  },
  narrowColumn: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 10,
  },
  brandTitle: {
    marginTop: 2,
    fontSize: 31,
    lineHeight: 37,
    textAlign: 'center',
  },
  titleAccent: {
    width: 118,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 6,
  },
  brandSubtitle: {
    textAlign: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: 26,
    padding: 16,
    shadowOpacity: 0.14,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  form: {
    marginTop: 16,
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 12,
    paddingHorizontal: 2,
  },
  signInShadow: {
    borderRadius: 18,
    marginTop: 4,
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  signInButton: {
    height: 56,
    minHeight: 48,
    borderRadius: 18,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  shimmerBand: {
    position: 'absolute',
    top: -16,
    bottom: -16,
    width: 86,
    left: 0,
  },
  signInLabel: {
    fontSize: 15,
    flexShrink: 1,
  },
  modeFooter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginTop: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 16,
    borderWidth: 1,
  },
});

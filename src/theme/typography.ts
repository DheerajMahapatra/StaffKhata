import { StyleSheet } from 'react-native';

/** Font families loaded once in app/_layout.tsx. */
export const fonts = {
  display: 'PlusJakartaSans_700Bold',
  displaySemiBold: 'PlusJakartaSans_600SemiBold',
  displayExtraBold: 'PlusJakartaSans_800ExtraBold',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemiBold: 'DMSans_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  monoSemiBold: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

/** Typography tokens from the StaffKhata design system. */
export const typography = StyleSheet.create({
  displaySmall: {
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  headlineMedium: {
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  headlineSmall: {
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  titleLarge: {
    fontFamily: fonts.displaySemiBold,
    fontWeight: '600',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0,
  },
  titleMedium: {
    fontFamily: fonts.displaySemiBold,
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: 0,
  },
  titleSmall: {
    fontFamily: fonts.bodySemiBold,
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  bodyLarge: {
    fontFamily: fonts.body,
    fontWeight: '400',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodyMedium: {
    fontFamily: fonts.body,
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 19,
    letterSpacing: 0,
  },
  bodySmall: {
    fontFamily: fonts.body,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  labelLarge: {
    fontFamily: fonts.bodySemiBold,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  labelMedium: {
    fontFamily: fonts.bodyMedium,
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  labelSmall: {
    fontFamily: fonts.bodySemiBold,
    fontWeight: '600',
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.3,
  },
});

export type TypographyToken = keyof typeof typography;

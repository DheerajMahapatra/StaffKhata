import { useColorScheme } from 'react-native';
import { fonts, typography } from './typography';

export interface ThemeColors {
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  emeraldMedium: string;
  tertiary: string;
  heroFrom: string;
  heroTo: string;
  onHero: string;
  onHeroMuted: string;
  heroChip: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  amberBright: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  background: string;
  surface: string;
  surfaceVariant: string;
  outline: string;
  outlineVariant: string;
  onBackground: string;
  onSurfaceVariant: string;
  mutedInk: string;
  fieldBg: string;
  inputPlaceholder: string;
  overlay: string;
  glass: string;
  glassBorderFrom: string;
  glassBorderTo: string;
  track: string;
  fab: string;
  onFab: string;
  presentFg: string;
  presentBg: string;
  presentBorder: string;
  absentFg: string;
  absentBg: string;
  absentBorder: string;
  pendingFg: string;
  pendingBg: string;
  pendingBorder: string;
  depositedFg: string;
  depositedBg: string;
  depositedBorder: string;
  danger: string;
  onDanger: string;
  dangerBg: string;
  dangerBorder: string;
  bankButton: string;
  onBankButton: string;
  shadow: string;
  zebra: string;
  scrim: string;
}

export const lightColors: ThemeColors = {
  primary: '#0F3D3E',
  primaryPressed: '#0A2E2E',
  onPrimary: '#FFFFFF',
  emeraldMedium: '#1A5A5C',
  tertiary: '#2B7A78',
  heroFrom: '#0F3D3E',
  heroTo: '#2B7A78',
  onHero: '#FFFFFF',
  onHeroMuted: '#CFE6E1',
  heroChip: 'rgba(255, 255, 255, 0.16)',
  primaryContainer: '#DDF0E9',
  onPrimaryContainer: '#0A2E2E',
  secondary: '#D97706',
  amberBright: '#F59E0B',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FEF3C7',
  onSecondaryContainer: '#78350F',
  background: '#FBF8F3',
  surface: '#FFFFFF',
  surfaceVariant: '#F2ECE1',
  outline: '#E5DDD0',
  outlineVariant: '#CBC1B0',
  onBackground: '#162423',
  onSurfaceVariant: '#4F6260',
  mutedInk: '#7B8C8A',
  fieldBg: '#FFFFFF',
  inputPlaceholder: '#98A5A0',
  overlay: 'rgba(10, 24, 23, 0.45)',
  glass: 'rgba(255, 255, 255, 0.90)',
  glassBorderFrom: 'rgba(255, 255, 255, 0.98)',
  glassBorderTo: 'rgba(203, 193, 176, 0.72)',
  track: '#F2ECE1',
  fab: '#D97706',
  onFab: '#FFFFFF',
  presentFg: '#15803D',
  presentBg: '#DCFCE7',
  presentBorder: '#86EFAC',
  absentFg: '#DC2626',
  absentBg: '#FEE2E2',
  absentBorder: '#FCA5A5',
  pendingFg: '#B45309',
  pendingBg: '#FEF3C7',
  pendingBorder: 'rgba(180, 83, 9, 0.5)',
  depositedFg: '#047857',
  depositedBg: '#D1FAE5',
  depositedBorder: '#6EE7B7',
  danger: '#DC2626',
  onDanger: '#FFFFFF',
  dangerBg: '#FEE2E2',
  dangerBorder: '#FCA5A5',
  bankButton: '#047857',
  onBankButton: '#FFFFFF',
  shadow: '#0F3D3E',
  zebra: 'rgba(242, 236, 225, 0.52)',
  scrim: 'rgba(10, 24, 23, 0.45)',
};

export const darkColors: ThemeColors = {
  primary: '#5FD3B8',
  primaryPressed: '#4CC1A6',
  onPrimary: '#062922',
  emeraldMedium: '#174540',
  tertiary: '#2B7A78',
  heroFrom: '#0B3533',
  heroTo: '#1A5A5C',
  onHero: '#F2FFFB',
  onHeroMuted: '#B4F2E1',
  heroChip: 'rgba(255, 255, 255, 0.12)',
  primaryContainer: '#174540',
  onPrimaryContainer: '#B4F2E1',
  secondary: '#FBBF24',
  amberBright: '#FCD34D',
  onSecondary: '#3E2600',
  secondaryContainer: '#4D3408',
  onSecondaryContainer: '#FDE68A',
  background: '#0D1716',
  surface: '#142220',
  surfaceVariant: '#1B2C2A',
  outline: '#2B413E',
  outlineVariant: '#3A5450',
  onBackground: '#EBF2F0',
  onSurfaceVariant: '#A9BEBB',
  mutedInk: '#7F9692',
  fieldBg: '#142220',
  inputPlaceholder: '#6E8581',
  overlay: 'rgba(0, 0, 0, 0.62)',
  glass: 'rgba(20, 34, 32, 0.92)',
  glassBorderFrom: 'rgba(95, 211, 184, 0.45)',
  glassBorderTo: 'rgba(43, 65, 62, 0.85)',
  track: '#1B2C2A',
  fab: '#FBBF24',
  onFab: '#3E2600',
  presentFg: '#4ADE80',
  presentBg: '#0F3520',
  presentBorder: 'rgba(74, 222, 128, 0.45)',
  absentFg: '#F87171',
  absentBg: '#3E1818',
  absentBorder: 'rgba(248, 113, 113, 0.45)',
  pendingFg: '#FBBF24',
  pendingBg: '#3B2809',
  pendingBorder: 'rgba(251, 191, 36, 0.45)',
  depositedFg: '#4ADE80',
  depositedBg: '#0F3520',
  depositedBorder: 'rgba(74, 222, 128, 0.45)',
  danger: '#EF4444',
  onDanger: '#FFFFFF',
  dangerBg: '#3E1818',
  dangerBorder: 'rgba(248, 113, 113, 0.45)',
  bankButton: '#047857',
  onBankButton: '#FFFFFF',
  shadow: '#000000',
  zebra: 'rgba(27, 44, 42, 0.55)',
  scrim: 'rgba(0, 0, 0, 0.62)',
};

export const radii = {
  small: 10,
  medium: 16,
  card: 18,
  large: 22,
  extraLarge: 28,
  authCard: 26,
  logoHalo: 34,
  logoBox: 30,
  logoInner: 24,
  action: 14,
  button: 12,
  pill: 8,
  cell: 12,
} as const;

/** Deterministic avatar swatch pairs — index = abs(hash(name)) % 6. */
export const AVATAR_SWATCHES = [
  { fg: '#0F3D3E', bg: '#DDF0E9' },
  { fg: '#B45309', bg: '#FEF3C7' },
  { fg: '#1D4ED8', bg: '#DBEAFE' },
  { fg: '#047857', bg: '#D1FAE5' },
  { fg: '#9A3412', bg: '#FFEDD5' },
  { fg: '#4338CA', bg: '#E0E7FF' },
] as const;

export interface AppTheme {
  mode: 'light' | 'dark';
  dark: boolean;
  colors: ThemeColors;
  radii: typeof radii;
  fonts: typeof fonts;
}

export const lightTheme: AppTheme = {
  mode: 'light',
  dark: false,
  colors: lightColors,
  radii,
  fonts,
};

export const darkTheme: AppTheme = {
  mode: 'dark',
  dark: true,
  colors: darkColors,
  radii,
  fonts,
};

export function useTheme(): AppTheme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkTheme : lightTheme;
}

export { fonts, typography };
export type { TypographyToken } from './typography';

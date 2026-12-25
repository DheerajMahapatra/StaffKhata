import React from 'react';
import { StyleSheet, View } from 'react-native';
import { fonts, useTheme } from '@/theme';
import { avatarSwatchForName, initialsForName } from '@/utils/khata';
import { Txt } from './Txt';

interface StaffAvatarProps {
  name: string;
  size?: number;
  style?: object;
}

/**
 * Deterministic StaffAvatar.
 * Swatch index = abs(hash(trimmedName)) % 6, initials from the first two words.
 */
export function StaffAvatar({ name, size = 40, style }: StaffAvatarProps) {
  const theme = useTheme();
  const swatch = avatarSwatchForName(name);
  const initials = initialsForName(name);
  const radius = Math.round(size * 0.34);
  const fontSize = Math.max(11, Math.round(size * 0.34));

  return (
    <View
      accessible={false}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: swatch.bg,
          borderColor: `${swatch.fg}38`,
        },
        style,
      ]}
    >
      <Txt
        style={{
          fontFamily: fonts.displayExtraBold,
          fontSize,
          lineHeight: Math.round(fontSize * 1.25),
          color: swatch.fg,
          letterSpacing: 0.2,
        }}
      >
        {initials}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
});

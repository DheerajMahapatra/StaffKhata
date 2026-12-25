import React from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { typography, useTheme, type TypographyToken } from '@/theme';

interface TxtProps extends TextProps {
  variant?: TypographyToken;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/** Design-system Text: applies DM Sans / Plus Jakarta Sans / JetBrains Mono tokens. */
export function Txt({ variant = 'bodyMedium', color, style, ...rest }: TxtProps) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        { color: color ?? theme.colors.onBackground },
        style,
      ]}
    />
  );
}

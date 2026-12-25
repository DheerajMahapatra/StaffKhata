import React from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

type MaterialIconName = keyof typeof MaterialIcons.glyphMap;

interface IconProps {
  name: string;
  size?: number;
  color?: string;
}

/** Material Icons wrapper. Names follow the Android Material Rounded/Outlined set. */
export function Icon({ name, size = 22, color }: IconProps) {
  const theme = useTheme();
  return (
    <MaterialIcons
      name={name as MaterialIconName}
      size={size}
      color={color ?? theme.colors.onBackground}
    />
  );
}

export type { MaterialIconName };

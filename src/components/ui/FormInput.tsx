import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { fonts, useTheme } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

interface FormInputProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  icon?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  maxLength?: number;
  error?: string | null;
  hint?: string;
  prefix?: string;
  suffix?: string;
  accentColor?: string;
  editable?: boolean;
  multiline?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  onBlur?: () => void;
  onFocus?: () => void;
  style?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps['style'];
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  testID?: string;
  accessibilityLabel?: string;
}

export const FormInput = forwardRef<TextInput, FormInputProps>(function FormInput(
  {
    label,
    value,
    onChangeText,
    placeholder,
    icon,
    secureTextEntry = false,
    keyboardType = 'default',
    autoCapitalize = 'none',
    autoCorrect = false,
    maxLength,
    error,
    hint,
    prefix,
    suffix,
    accentColor,
    editable = true,
    multiline = false,
    returnKeyType,
    onSubmitEditing,
    onBlur,
    onFocus,
    style,
    inputStyle,
    autoComplete,
    textContentType,
    testID,
    accessibilityLabel,
  },
  ref,
) {
  const theme = useTheme();
  const c = theme.colors;
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);
  const accent = accentColor ?? c.primary;
  const borderColor = error ? c.danger : focused ? accent : c.outlineVariant;

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <Txt variant="labelMedium" color={c.onSurfaceVariant} style={styles.label}>
          {label}
        </Txt>
      ) : null}
      <View
        style={[
          styles.field,
          {
            backgroundColor: c.fieldBg,
            borderColor,
            borderWidth: focused ? 1.8 : 1,
            opacity: editable ? 1 : 0.6,
          },
        ]}
      >
        {icon ? (
          <View style={styles.leading}>
            <Icon name={icon} size={20} color={focused ? accent : c.mutedInk} />
          </View>
        ) : null}
        {prefix ? (
          <Txt variant="bodyLarge" color={c.onSurfaceVariant} style={styles.affix}>
            {prefix}
          </Txt>
        ) : null}
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.inputPlaceholder}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          secureTextEntry={secureTextEntry ? hidden : false}
          maxLength={maxLength}
          editable={editable}
          multiline={multiline}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          autoComplete={autoComplete}
          textContentType={textContentType}
          selectionColor={accent}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          style={[
            styles.input,
            {
              color: c.onBackground,
              height: multiline ? undefined : 50,
              minHeight: multiline ? 84 : 50,
              paddingTop: multiline ? 12 : 0,
              paddingBottom: multiline ? 12 : 0,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            inputStyle,
          ]}
        />
        {suffix ? (
          <Txt variant="bodyMedium" color={c.onSurfaceVariant} style={styles.affix}>
            {suffix}
          </Txt>
        ) : null}
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((previous) => !previous)}
            style={styles.eye}
            hitSlop={4}
          >
            <Icon name={hidden ? 'visibility' : 'visibility-off'} size={20} color={c.mutedInk} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Txt variant="bodySmall" color={c.danger} style={styles.helper}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="bodySmall" color={c.mutedInk} style={styles.helper}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    marginBottom: 6,
    marginLeft: 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    minHeight: 52,
    overflow: 'hidden',
  },
  leading: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  affix: {
    paddingHorizontal: 4,
  },
  input: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 0,
  },
  eye: {
    width: 48,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helper: {
    marginTop: 5,
    marginLeft: 2,
  },
});

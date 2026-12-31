import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { useSettingsStore } from '@/store/settingsStore';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  isPassword?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export function TextField({
  label,
  error,
  isPassword = false,
  leftIcon,
  ...rest
}: TextFieldProps) {
  const liquidGlassEnabled = useSettingsStore((s) => s.liquidGlassEnabled);
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const webBlur =
    liquidGlassEnabled && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px) saturate(150%)',
          WebkitBackdropFilter: 'blur(12px) saturate(150%)',
        } as object)
      : null;

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[Typography.labelMd, styles.label]}>{label}</Text> : null}
      <View
        style={[
          styles.inputRow,
          liquidGlassEnabled && styles.inputRowGlass,
          focused && (liquidGlassEnabled ? styles.inputRowGlassFocused : styles.inputRowFocused),
          error ? styles.inputRowError : null,
          webBlur,
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={18}
            color={focused ? Colors.primary : Colors.onSurfaceVariant}
          />
        ) : null}
        <TextInput
          {...rest}
          secureTextEntry={isPassword && !showPassword}
          placeholderTextColor={Colors.onSurfaceVariant}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[Typography.bodyMd, styles.input]}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setShowPassword((prev) => !prev)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={19}
              color={Colors.onSurfaceVariant}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[Typography.bodySm, styles.errorText]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    color: Colors.onSurfaceVariant,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.gutterSm,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.gutterMd,
    minHeight: 48,
  },
  inputRowGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  inputRowFocused: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  inputRowGlassFocused: {
    borderColor: 'rgba(255, 255, 255, 0.62)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  inputRowError: {
    borderColor: Colors.error,
  },
  input: {
    flex: 1,
    color: Colors.onSurface,
    paddingVertical: Spacing.gutterSm,
  },
  errorText: {
    color: '#F87171',
  },
});

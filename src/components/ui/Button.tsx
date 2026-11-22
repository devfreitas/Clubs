import React from 'react';
import {
  Pressable,
  PressableProps,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export default function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const bgColor = {
    primary: colors.accent,
    secondary: colors.surfaceElevated,
    ghost: 'transparent',
  }[variant];

  const textColor = {
    primary: colors.onAccent,
    secondary: colors.text,
    ghost: colors.accent,
  }[variant];

  const borderColor = {
    primary: 'transparent',
    secondary: colors.border,
    ghost: 'transparent',
  }[variant];

  const height = { sm: 40, md: 52, lg: 60 }[size];
  const fontSize = {
    sm: Typography.size.sm,
    md: Typography.size.md,
    lg: Typography.size.lg,
  }[size];

  return (
    <Pressable
      disabled={isDisabled}
      style={({ pressed }) =>
        StyleSheet.flatten([
          styles.base,
          {
            backgroundColor: bgColor,
            borderColor,
            height,
            opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
          },
          style,
        ])
      }
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.row}>
          {leftIcon ? <View style={styles.icon}>{leftIcon}</View> : null}
          <Text
            style={[
              styles.label,
              {
                color: textColor,
                fontSize,
                fontFamily: Typography.fontFamily.bodySemiBold,
              },
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  icon: {
    justifyContent: 'center',
  },
  label: {
    letterSpacing: 0.2,
  },
});

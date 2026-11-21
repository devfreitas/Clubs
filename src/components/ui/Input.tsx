import React, { forwardRef } from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  rightElement?: React.ReactNode;
}

// Usamos 'any' aqui porque os tipos internos de TextInput mudam entre versões do RN
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Input = forwardRef<any, InputProps>(
  ({ label, error, rightElement, style, ...props }, ref) => {
    const { colors } = useTheme();

    return (
      <View style={styles.wrapper}>
        {label ? (
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {label}
          </Text>
        ) : null}

        <View
          style={[
            styles.row,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: error ? colors.error : colors.border,
            },
          ]}
        >
          <TextInput
            ref={ref}
            placeholderTextColor={colors.textDisabled}
            style={[
              styles.input,
              { color: colors.text, fontFamily: Typography.fontFamily.body },
              style,
            ]}
            {...props}
          />
          {rightElement ? (
            <View style={styles.right}>{rightElement}</View>
          ) : null}
        </View>

        {error ? (
          <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
        ) : null}
      </View>
    );
  }
);

Input.displayName = 'Input';
export default Input;

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    height: 52,
  },
  input: {
    flex: 1,
    fontSize: Typography.size.md,
    height: '100%',
  },
  right: {
    marginLeft: Spacing.sm,
  },
  error: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
});

import React, { forwardRef, useState } from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { useT } from '../../i18n';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  /** Texto de apoio abaixo do campo (some quando há erro). */
  hint?: string;
  /** Marca o campo como inválido (borda de erro) sem exibir mensagem. */
  invalid?: boolean;
  /** Ícone discreto à esquerda do texto. */
  icon?: IconName;
  /** Campo de senha: gerencia sozinho o botão de mostrar/ocultar. */
  passwordToggle?: boolean;
  rightElement?: React.ReactNode;
}

// Usamos 'any' aqui porque os tipos internos de TextInput mudam entre versões do RN
 
const Input = forwardRef<any, InputProps>(
  (
    {
      label,
      error,
      hint,
      invalid,
      icon,
      passwordToggle,
      rightElement,
      style,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) => {
    const t = useT();
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);
    const [revealed, setRevealed] = useState(false);

    const multiline = !!props.multiline;
    const hasError = !!error || !!invalid;
    const borderColor = hasError
      ? colors.error
      : focused
        ? colors.accent
        : colors.border;
    const iconColor = hasError
      ? colors.error
      : focused
        ? colors.accent
        : colors.textDisabled;

    const toggle = passwordToggle ? (
      <Pressable
        onPress={() => setRevealed((v) => !v)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={revealed ? t('a.input.hide') : t('a.input.show')}
        style={styles.toggle}
      >
        <Ionicons
          name={revealed ? 'eye-off-outline' : 'eye-outline'}
          size={20}
          color={colors.textSecondary}
        />
      </Pressable>
    ) : null;

    const right = toggle ?? rightElement;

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
            multiline && styles.rowMultiline,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor,
            },
          ]}
        >
          {icon ? (
            <Ionicons
              name={icon}
              size={18}
              color={iconColor}
              style={styles.icon}
            />
          ) : null}

          <TextInput
            ref={ref}
            placeholderTextColor={colors.textDisabled}
            selectionColor={colors.accent}
            accessibilityLabel={label}
            style={[
              styles.input,
              multiline && styles.inputMultiline,
              { color: colors.text, fontFamily: Typography.fontFamily.body },
              style,
            ]}
            {...props}
            secureTextEntry={passwordToggle ? !revealed : props.secureTextEntry}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
          />

          {right ? <View style={styles.right}>{right}</View> : null}
        </View>

        {error ? (
          <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
        ) : hint ? (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {hint}
          </Text>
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
    height: 56,
  },
  rowMultiline: {
    height: undefined,
    minHeight: 120,
    alignItems: 'flex-start',
    paddingVertical: Spacing.md,
  },
  icon: {
    marginRight: Spacing.md,
  },
  input: {
    flex: 1,
    fontSize: Typography.size.md,
    height: '100%',
  },
  inputMultiline: {
    height: undefined,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.xs * 1.5,
  },
  right: {
    marginLeft: Spacing.sm,
  },
  toggle: {
    minWidth: 28,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
});

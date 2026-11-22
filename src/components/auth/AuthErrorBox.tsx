import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';

export default function AuthErrorBox({ message }: { message: string }) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.box,
        {
          backgroundColor: `${colors.error}18`,
          borderColor: `${colors.error}44`,
        },
      ]}
    >
      <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
      <Text style={[styles.text, { color: colors.error }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  text: {
    flex: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * Typography.lineHeight.normal,
  },
});

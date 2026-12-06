import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing } from '../../constants/theme';
import Button from './Button';
import FadeIn from './FadeIn';

interface Props {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'default' | 'danger';
}

/** Estado vazio / erro com entrada animada. */
export default function EmptyState({ icon, title, subtitle, actionLabel, onAction, tone = 'default' }: Props) {
  const { colors } = useTheme();
  const c = tone === 'danger' ? colors.error : colors.accent;
  return (
    <FadeIn style={styles.wrap}>
      <View accessible accessibilityRole="summary" style={styles.inner}>
        <View style={[styles.icon, { backgroundColor: `${c}1F` }]}>
          <Ionicons name={icon} size={32} color={c} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sub, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" style={styles.btn} />
      ) : null}
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing['3xl'] },
  inner: { alignItems: 'center' },
  icon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg },
  title: { fontFamily: Typography.fontFamily.display, fontSize: Typography.size.xl, textAlign: 'center', marginBottom: Spacing.sm },
  sub: { fontFamily: Typography.fontFamily.body, fontSize: Typography.size.md, lineHeight: 22, textAlign: 'center' },
  btn: { marginTop: Spacing.lg },
});

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Shadow } from '../../constants/theme';
import { useT } from '../../i18n';

interface Props {
  excerpt: string;
  color: string;
  top: number;
  onPress: () => void;
  onUnpin: () => void;
}

/** Faixa da mensagem fixada, flutuando logo abaixo do cabeçalho. */
export default function PinnedBar({ excerpt, color, top, onPress, onUnpin }: Props) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { top }]}
    >
      <View style={[styles.bar, Shadow.sm, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${t('chat.pinned')}: ${excerpt}`}
          style={styles.main}
        >
          <View style={[styles.line, { backgroundColor: color }]} />
          <Ionicons name="pin" size={14} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.textSecondary }]}>{t('chat.pinned')}</Text>
            <Text numberOfLines={1} style={[styles.text, { color: colors.text }]}>{excerpt}</Text>
          </View>
        </Pressable>
        <Pressable onPress={onUnpin} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chat.unpinA11y')} style={styles.close}>
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

export const PINNED_BAR_HEIGHT = 50;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.md, right: Spacing.md },
  bar: {
    height: PINNED_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.md, height: '100%' },
  line: { width: 3, height: 26, borderRadius: 2 },
  title: { fontSize: Typography.size.xs - 1, fontFamily: Typography.fontFamily.bodySemiBold, letterSpacing: 0.4 },
  text: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  close: { width: 44, height: '100%', alignItems: 'center', justifyContent: 'center' },
});

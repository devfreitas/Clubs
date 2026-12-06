import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { useT } from '../../i18n';

interface Props {
  author: string;
  excerpt: string;
  color: string;
  onCancel: () => void;
}

export default function ReplyBar({ author, excerpt, color, onCancel }: Props) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.line, { backgroundColor: color }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.author, { color: colors.text }]}>{t('chat.replyingTo', { name: author })}</Text>
        <Text numberOfLines={1} style={[styles.excerpt, { color: colors.textSecondary }]}>{excerpt}</Text>
      </View>
      <Pressable onPress={onCancel} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('chat.cancelReply')}>
        <Ionicons name="close" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  line: { width: 3, height: 28, borderRadius: 2 },
  author: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
  excerpt: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
});

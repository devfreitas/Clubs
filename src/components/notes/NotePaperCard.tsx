import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { noteExcerpt } from '../../lib/noteText';
import { useT, dateLocale } from '../../i18n';
import StickyNote from './StickyNote';
import type { Note } from '../../types';

export function usePaperColor() {
  const { colors, isDark } = useTheme();
  return isDark ? colors.surfaceElevated : '#FFFDF8';
}

interface Props {
  note: Note;
  onPress: () => void;
  /** Abre as opções (fixar, compartilhar, duplicar, excluir). */
  onMore: () => void;
}

/**
 * Cartão de anotação, enxuto: título, trecho, clube e data.
 * Os post-its aparecem colados na quina do cartão; as opções ficam no "⋯".
 */
export default function NotePaperCard({ note, onPress, onMore }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const stickies = (note.stickies ?? []).slice(0, 3);
  const excerpt = noteExcerpt(note.content, 140);
  const clubColor = note.club?.color ?? colors.accent;

  return (
    <View style={styles.wrap}>
      {stickies.length > 0 ? (
        <View style={styles.stickies} pointerEvents="none">
          {stickies.map((s, i) => (
            <View key={s.id} style={{ marginLeft: i === 0 ? 0 : -8, zIndex: 10 - i }}>
              <StickyNote sticky={s} size={26} mini tilt={i % 2 === 0 ? -6 : 5} />
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('c.card.a11y', { title: note.title || t('c.card.untitled') })}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: colors.text }]}
          >
            {(note.title && note.title !== 'Sem título' ? note.title : t('c.card.untitledCap'))}
          </Text>
          {note.pinned ? (
            <Ionicons name="pin" size={14} color={colors.accent} />
          ) : null}
          <View style={styles.moreSpacer} />
        </View>

        <Text
          numberOfLines={2}
          style={[
            styles.excerpt,
            { color: excerpt ? colors.textSecondary : colors.textDisabled },
          ]}
        >
          {excerpt || t('c.card.blank')}
        </Text>

        <View style={styles.footer}>
          {note.club ? (
            <View style={styles.club}>
              <View style={[styles.clubDot, { backgroundColor: clubColor }]} />
              <Text
                numberOfLines={1}
                style={[styles.clubName, { color: colors.textSecondary }]}
              >
                {note.club.name}
              </Text>
            </View>
          ) : (
            <View />
          )}
          <Text style={[styles.date, { color: colors.textDisabled }]}>
            {format(parseISO(note.updated_at), t('c.fmt.dayMonth'), { locale: dateLocale() })}
          </Text>
        </View>
      </Pressable>

      {/* Fora do Pressable do cartão para ter toque próprio */}
      <Pressable
        onPress={onMore}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('c.card.options')}
        style={({ pressed }) => [styles.more, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
    lineHeight: 24,
  },
  moreSpacer: {
    width: 28,
  },
  excerpt: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * 1.45,
    minHeight: Typography.size.md * 1.45,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  club: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  clubDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  clubName: {
    flexShrink: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  date: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  more: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.sm,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickies: {
    position: 'absolute',
    top: -9,
    right: 52,
    flexDirection: 'row',
    zIndex: 3,
  },
});

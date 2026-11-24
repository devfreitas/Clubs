import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { noteExcerpt } from '../../lib/noteText';
import StickyNote, { STICKY_COLORS } from './StickyNote';
import type { Note } from '../../types';

const LINE_H = 22;

export function usePaperColor() {
  const { colors, isDark } = useTheme();
  return isDark ? colors.surfaceElevated : '#FFFDF8';
}

interface Props {
  note: Note;
  width: number;
  height: number;
  /** Cartão destacado das notas fixadas (com folhas atrás). */
  hero?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

/** Folha de bloco de notas: argolas no topo, pauta, e post-its colados na quina. */
export default function NotePaperCard({ note, width, height, hero, onPress, onLongPress }: Props) {
  const { colors } = useTheme();
  const paper = usePaperColor();
  const stickies = note.stickies ?? [];
  const excerpt = noteExcerpt(note.content, hero ? 260 : 150);
  const lines = Math.max(2, Math.floor((height - 78) / LINE_H));
  const backColors = [
    stickies[1]?.color ?? STICKY_COLORS[2],
    stickies[0]?.color ?? STICKY_COLORS[1],
  ];

  return (
    <View style={{ width, height }}>
      {hero ? (
        <>
          <View style={[styles.back, { backgroundColor: backColors[0], transform: [{ rotate: '4deg' }, { translateY: 4 }] }]} />
          <View style={[styles.back, { backgroundColor: backColors[1], transform: [{ rotate: '-2.5deg' }, { translateY: 2 }] }]} />
        </>
      ) : null}

      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={350}
        accessibilityRole="button"
        accessibilityLabel={`Anotação ${note.title || 'sem título'}. Segure para mais opções.`}
        style={({ pressed }) => [
          styles.sheet,
          {
            backgroundColor: paper,
            borderColor: colors.border,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        {/* Argolas do bloco */}
        <View style={styles.rings}>
          {Array.from({ length: hero ? 9 : 5 }).map((_, i) => (
            <View key={i} style={[styles.ring, { backgroundColor: colors.background, borderColor: colors.border }]} />
          ))}
        </View>

        <View style={styles.body}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: colors.text, fontSize: hero ? Typography.size.xl : Typography.size.md }]}
          >
            {note.title || 'Sem título'}
          </Text>

          {/* Pauta */}
          <View style={styles.paperArea}>
            {Array.from({ length: lines }).map((_, i) => (
              <View key={i} style={[styles.rule, { top: (i + 1) * LINE_H - 1, backgroundColor: colors.border }]} />
            ))}
            <Text
              numberOfLines={lines}
              style={[styles.excerpt, { color: colors.textSecondary }]}
            >
              {excerpt || 'Anotação em branco'}
            </Text>
          </View>

          <View style={styles.footer}>
            {note.club ? (
              <View style={styles.clubTag}>
                <View style={[styles.clubDot, { backgroundColor: note.club.color ?? colors.accent }]} />
                <Text numberOfLines={1} style={[styles.clubTagText, { color: colors.textSecondary }]}>
                  {note.club.name}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.date, { color: colors.textDisabled }]}>
              {format(parseISO(note.updated_at), "d 'de' MMM", { locale: ptBR })}
            </Text>
          </View>
        </View>

        {note.pinned && !hero ? (
          <View style={styles.pinned}>
            <Ionicons name="pin" size={14} color={colors.accent} />
          </View>
        ) : null}
      </Pressable>

      {/* Post-its colados por cima da folha */}
      {stickies.length > 0 ? (
        <View pointerEvents="none" style={[styles.stickies, hero && { right: 6, bottom: -4 }]}>
          {stickies.slice(0, 3).reverse().map((s, i, arr) => (
            <View key={s.id} style={{ marginLeft: i === 0 ? 0 : -(hero ? 44 : 30) }}>
              <StickyNote sticky={s} size={hero ? 76 : 54} mini={i !== arr.length - 1} />
            </View>
          ))}
          {stickies.length > 3 ? (
            <View style={[styles.more, { backgroundColor: colors.accent }]}>
              <Text style={[styles.moreText, { color: colors.onAccent }]}>+{stickies.length - 3}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radius.md,
    opacity: 0.9,
  },
  sheet: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  rings: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingTop: 6,
  },
  ring: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  title: {
    fontFamily: Typography.fontFamily.display,
    marginBottom: 2,
  },
  paperArea: {
    flex: 1,
    overflow: 'hidden',
  },
  rule: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  excerpt: {
    fontSize: Typography.size.sm,
    lineHeight: LINE_H,
    fontFamily: Typography.fontFamily.body,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  clubTag: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  clubDot: { width: 7, height: 7, borderRadius: 4 },
  clubTagText: { fontSize: 11, fontFamily: Typography.fontFamily.bodyMedium, flexShrink: 1 },
  date: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.4,
  },
  pinned: {
    position: 'absolute',
    top: 20,
    right: 8,
  },
  stickies: {
    position: 'absolute',
    right: -4,
    bottom: -10,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  more: {
    marginLeft: 4,
    paddingHorizontal: 6,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { fontSize: 11, fontFamily: Typography.fontFamily.bodyBold },
});

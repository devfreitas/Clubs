import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { noteExcerpt, noteStats } from '../../lib/noteText';
import type { Note } from '../../types';

export function usePaperColor() {
  const { colors, isDark } = useTheme();
  return isDark ? colors.surfaceElevated : '#FFFDF8';
}

interface Props {
  note: Note;
  width?: number;
  /** Cartão destacado das notas fixadas no carrossel superior. */
  hero?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

/**
 * Cartão editorial de anotação do Cenaculum.
 * Segue a hierarquia tonal do app: superfície + borda de 1px + faixa lateral na cor do clube.
 */
export default function NotePaperCard({
  note,
  width,
  hero,
  onPress,
  onLongPress,
}: Props) {
  const { colors } = useTheme();
  const [scale] = useState(() => new Animated.Value(1));

  const stickies = note.stickies ?? [];
  const excerpt = noteExcerpt(note.content, hero ? 160 : 180);
  const { words, readingMinutes } = noteStats(note.content);
  const accentBar = note.club?.color ?? colors.accent;

  const animateTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  };

  return (
    <Animated.View style={[width ? { width } : undefined, { transform: [{ scale }] }]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={() => animateTo(0.98)}
        onPressOut={() => animateTo(1)}
        delayLongPress={320}
        accessibilityRole="button"
        accessibilityLabel={`Anotação ${note.title || 'sem título'}. Segure para mais opções.`}
        style={({ pressed }) => [
          styles.card,
          hero ? styles.heroCard : styles.listCard,
          {
            backgroundColor: hero ? colors.surfaceElevated : colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={[styles.accentBar, { backgroundColor: accentBar }]} />

        <View style={styles.body}>
          {/* Linha superior: clube + pin + data */}
          <View style={styles.topRow}>
            {note.club ? (
              <View
                style={[
                  styles.clubBadge,
                  { backgroundColor: `${accentBar}18` },
                ]}
              >
                <View style={[styles.clubDot, { backgroundColor: accentBar }]} />
                <Text
                  numberOfLines={1}
                  style={[styles.clubName, { color: colors.textSecondary }]}
                >
                  {note.club.name}
                </Text>
              </View>
            ) : (
              <Text style={[styles.personalTag, { color: colors.textDisabled }]}>
                Pessoal
              </Text>
            )}

            <View style={styles.topRight}>
              {note.pinned ? (
                <Ionicons name="pin" size={13} color={colors.accent} />
              ) : null}
              <Text style={[styles.date, { color: colors.textDisabled }]}>
                {format(parseISO(note.updated_at), "d 'de' MMM", { locale: ptBR })}
              </Text>
            </View>
          </View>

          {/* Título em Lora */}
          <Text
            numberOfLines={hero ? 2 : 1}
            style={[
              styles.title,
              {
                color: colors.text,
                fontSize: hero ? Typography.size.xl : Typography.size.lg,
              },
            ]}
          >
            {note.title || 'Sem título'}
          </Text>

          {/* Prévia do conteúdo */}
          <Text
            numberOfLines={hero ? 3 : 2}
            style={[styles.excerpt, { color: colors.textSecondary }]}
          >
            {excerpt || 'Anotação em branco — toque para escrever'}
          </Text>

          {/* Rodapé: post-its compactos + contagem */}
          <View style={styles.footer}>
            {stickies.length > 0 ? (
              <View style={styles.stickiesRow}>
                {stickies.slice(0, 2).map((s) => (
                  <View
                    key={s.id}
                    style={[
                      styles.stickyPill,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[styles.stickyDot, { backgroundColor: s.color }]}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.stickyText, { color: colors.textSecondary }]}
                    >
                      {s.text}
                    </Text>
                  </View>
                ))}
                {stickies.length > 2 ? (
                  <Text
                    style={[styles.stickyMore, { color: colors.textDisabled }]}
                  >
                    +{stickies.length - 2}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View />
            )}

            {words > 0 ? (
              <Text style={[styles.meta, { color: colors.textDisabled }]}>
                {words} {words === 1 ? 'palavra' : 'palavras'} · {readingMinutes} min
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  heroCard: {
    minHeight: 168,
  },
  listCard: {
    minHeight: 112,
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  clubBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    maxWidth: '65%',
  },
  clubDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  clubName: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodyMedium,
    flexShrink: 1,
  },
  personalTag: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodyMedium,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  date: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  title: {
    fontFamily: Typography.fontFamily.display,
    lineHeight: 24,
  },
  excerpt: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.45,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 'auto',
    paddingTop: 4,
  },
  stickiesRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stickyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 110,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  stickyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  stickyText: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.body,
    flexShrink: 1,
  },
  stickyMore: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  meta: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.body,
  },
});

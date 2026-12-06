import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, Image, StyleSheet, Animated, Easing } from 'react-native';
import { format, parseISO } from 'date-fns';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Motion } from '../../constants/theme';
import { useT } from '../../i18n';
import Avatar from '../ui/Avatar';
import type { ClubMessage } from '../../types';
import { useDateLocale, useReduceMotion, type ReactionGroup } from './chatUtils';

export const AVATAR = 28;
const IMAGE_W = 220;

interface Props {
  msg: ClubMessage;
  isMine: boolean;
  isFirst: boolean;
  isLast: boolean;
  authorName: string;
  clubColor: string;
  myInk: string;
  quote?: { author: string; excerpt: string; onPress?: () => void } | null;
  reactions: ReactionGroup[];
  /** Muda a cada vez que a mensagem deve piscar (ex.: depois de tocar na citação). */
  highlightToken?: number;
  /** Cartão (encontro/votação) no lugar do balão de texto. */
  card?: React.ReactNode;
  onLongPress: () => void;
  onAvatarPress: () => void;
  onImagePress: (uri: string) => void;
  onReactionPress: (emoji: string) => void;
  onRetry: () => void;
}

export default function MessageBubble({
  msg, isMine, isFirst, isLast, authorName, clubColor, myInk, quote, reactions,
  highlightToken, card, onLongPress, onAvatarPress, onImagePress, onReactionPress, onRetry,
}: Props) {
  const { colors } = useTheme();
  const t = useT();
  const locale = useDateLocale();
  const reduce = useReduceMotion();
  const flash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!highlightToken) return;
    flash.setValue(1);
    Animated.timing(flash, {
      toValue: 0,
      duration: reduce ? 200 : Motion.duration.emphasized * 3,
      easing: Easing.bezier(...Motion.easing.standard),
      useNativeDriver: true,
    }).start();
  }, [highlightToken, reduce, flash]);

  const at = parseISO(msg.created_at);
  const failed = msg._status === 'failed';
  const sending = msg._status === 'sending';
  const text = (msg.content ?? '').replace(/^> [^\n]+\n\n/, '');
  const hasText = text.trim().length > 0;
  const ink = isMine ? myInk : colors.text;

  const corner = (on: boolean) => (on ? 4 : 8);
  const shape = isMine
    ? { borderTopRightRadius: isFirst ? Radius.lg : 8, borderBottomRightRadius: corner(isLast) }
    : { borderTopLeftRadius: isFirst ? Radius.lg : 8, borderBottomLeftRadius: corner(isLast) };

  return (
    <View
      style={[
        styles.row,
        isMine ? styles.myRow : styles.otherRow,
        { marginBottom: isLast && reactions.length === 0 ? Spacing.md : 2 },
      ]}
    >
      {!isMine ? (
        <View style={styles.avatarSlot}>
          {isLast ? (
            <Pressable onPress={onAvatarPress} accessibilityRole="button" accessibilityLabel={t('chat.a11yProfile', { name: authorName })}>
              <Avatar uri={msg.user?.avatar_url} name={msg.user?.full_name} size={AVATAR} color={clubColor} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.col, isMine ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' }]}>
        {card ? (
          <View style={{ gap: 2 }}>
            {!isMine && isFirst ? (
              <Text style={[styles.authorName, { color: colors.textSecondary }]}>{authorName}</Text>
            ) : null}
            {card}
          </View>
        ) : (
          <Pressable
            onLongPress={failed ? onRetry : onLongPress}
            onPress={failed ? onRetry : undefined}
            delayLongPress={280}
            accessibilityRole="button"
            accessibilityHint={t('chat.reactions')}
            accessibilityLabel={`${authorName}: ${hasText ? text : msg.image_url ? t('chat.photo') : ''}`}
            style={[
              styles.bubble,
              shape,
              isMine
                ? { backgroundColor: clubColor }
                : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
              msg.image_url && !hasText && !quote ? styles.bubbleImageOnly : null,
              sending ? { opacity: 0.72 } : null,
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { borderRadius: Radius.lg, backgroundColor: colors.accent, opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }) }]}
            />
            {!isMine && isFirst ? (
              <Text style={[styles.authorName, { color: colors.textSecondary }]}>{authorName}</Text>
            ) : null}

            {quote ? (
              <Pressable
                onPress={quote.onPress}
                accessibilityRole="button"
                style={[
                  styles.quoteBox,
                  {
                    borderLeftColor: isMine ? myInk : clubColor,
                    backgroundColor: isMine ? 'rgba(0,0,0,0.12)' : colors.surfaceElevated,
                  },
                ]}
              >
                <Text style={[styles.quoteAuthor, { color: isMine ? myInk : colors.text }]} numberOfLines={1}>
                  {quote.author}
                </Text>
                <Text numberOfLines={2} style={[styles.quoteText, { color: isMine ? myInk : colors.textSecondary }]}>
                  {quote.excerpt}
                </Text>
              </Pressable>
            ) : null}

            {msg.image_url ? (
              <Pressable
                onPress={() => onImagePress(msg.image_url!)}
                accessibilityRole="imagebutton"
                accessibilityLabel={t('chat.imageA11y', { name: authorName })}
              >
                <Image source={{ uri: msg.image_url }} style={[styles.image, { backgroundColor: colors.surfaceElevated }]} resizeMode="cover" />
              </Pressable>
            ) : null}

            {hasText ? <Text style={[styles.messageText, { color: ink }]}>{text}</Text> : null}

            {isLast || sending || failed ? (
              <Text
                style={[
                  styles.timeText,
                  { color: failed ? colors.error : isMine ? `${myInk}B3` : colors.textDisabled },
                ]}
              >
                {failed ? t('chat.failed') : sending ? t('chat.sending') : format(at, 'HH:mm', { locale })}
              </Text>
            ) : null}
          </Pressable>
        )}

        {reactions.length > 0 ? (
          <View style={[styles.reactRow, isMine ? { justifyContent: 'flex-end' } : null]}>
            {reactions.map((r) => (
              <Pressable
                key={r.emoji}
                onPress={() => onReactionPress(r.emoji)}
                accessibilityRole="button"
                accessibilityState={{ selected: r.mine }}
                accessibilityLabel={t('chat.reactA11y', { emoji: r.emoji, n: r.count })}
                style={[
                  styles.chip,
                  {
                    backgroundColor: r.mine ? colors.accentMuted : colors.surface,
                    borderColor: r.mine ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text style={styles.chipEmoji}>{r.emoji}</Text>
                {r.count > 1 ? <Text style={[styles.chipCount, { color: colors.text }]}>{r.count}</Text> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
        {reactions.length > 0 && isLast ? <View style={{ height: Spacing.sm }} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  myRow: { justifyContent: 'flex-end' },
  otherRow: { justifyContent: 'flex-start' },
  avatarSlot: { width: AVATAR, marginRight: Spacing.sm },
  col: { maxWidth: '82%', flexShrink: 1 },
  bubble: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.lg,
    gap: 2,
    overflow: 'hidden',
  },
  bubbleImageOnly: { padding: 3 },
  authorName: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
  quoteBox: { borderLeftWidth: 3, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: Radius.sm, marginVertical: 2 },
  quoteAuthor: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
  quoteText: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
  image: { width: IMAGE_W, height: IMAGE_W * 0.75, borderRadius: Radius.md, marginVertical: 2 },
  messageText: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.body, lineHeight: Typography.size.md * 1.4 },
  timeText: { fontSize: Typography.size.xs - 1, fontFamily: Typography.fontFamily.body, alignSelf: 'flex-end' },
  reactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: -4, paddingHorizontal: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 24,
    paddingHorizontal: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipEmoji: { fontSize: 13 },
  chipCount: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
});

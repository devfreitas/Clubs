import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { readableOn } from '../../lib/colorUtils';
import { useT } from '../../i18n';
import type { RsvpStatus } from '../../types';
import { useDateLocale } from './chatUtils';

interface Props {
  eventId: string;
  color: string;
  refreshKey?: number;
  onOpen: () => void;
  onLongPress?: () => void;
}

interface EventRow {
  id: string;
  title: string;
  date: string;
  location: string | null;
}

/** Encontro como cartão dentro da conversa, com os botões de presença ali mesmo. */
export default function EventCard({ eventId, color, refreshKey, onOpen, onLongPress }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const locale = useDateLocale();
  const userId = useAuthStore((s) => s.user?.id);
  const [event, setEvent] = useState<EventRow | null | undefined>(undefined);
  const [going, setGoing] = useState(0);
  const [mine, setMine] = useState<RsvpStatus | null>(null);

  const load = useCallback(async () => {
    const [ev, rs] = await Promise.all([
      supabase.from('events').select('id, title, date, location').eq('id', eventId).maybeSingle(),
      supabase.from('rsvps').select('user_id, status').eq('event_id', eventId),
    ]);
    setEvent((ev.data as EventRow | null) ?? null);
    const rows = (rs.data ?? []) as { user_id: string; status: RsvpStatus }[];
    setGoing(rows.filter((r) => r.status === 'going').length);
    setMine(rows.find((r) => r.user_id === userId)?.status ?? null);
  }, [eventId, userId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  async function rsvp(status: RsvpStatus) {
    if (!userId || mine === status) return;
    const prev = mine;
    setMine(status);
    setGoing((g) => g + (status === 'going' ? 1 : 0) - (prev === 'going' ? 1 : 0));
    const { error } = await supabase.from('rsvps').upsert({
      event_id: eventId,
      user_id: userId,
      status,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      Alert.alert(t('common.error'), t('chat.rsvpFail'));
      void load();
    }
  }

  const onInk = readableOn(color, '#262D28', '#FFFFFF');
  const date = event ? parseISO(event.date) : null;
  const over = !!date && date.getTime() < Date.now();

  const options: { key: RsvpStatus; label: string }[] = [
    { key: 'going', label: t('chat.going') },
    { key: 'maybe', label: t('chat.maybe') },
    { key: 'not_going', label: t('chat.notGoing') },
  ];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        onPress={onOpen}
        onLongPress={onLongPress}
        delayLongPress={280}
        accessibilityRole="button"
        accessibilityLabel={`${t('chat.event')}: ${event?.title ?? ''}. ${t('chat.openDetail')}`}
        style={styles.head}
      >
        <View style={[styles.dateBlock, { backgroundColor: color }]}>
          {date ? (
            <>
              <Text style={[styles.dateDay, { color: onInk }]}>{format(date, 'd')}</Text>
              <Text style={[styles.dateMon, { color: onInk }]}>{format(date, 'MMM', { locale }).toUpperCase()}</Text>
            </>
          ) : (
            <Ionicons name="calendar" size={22} color={onInk} />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>{t('chat.event').toUpperCase()}</Text>
          {event === undefined ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{t('chat.loadingCard')}</Text>
          ) : event === null ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{t('chat.eventGone')}</Text>
          ) : (
            <>
              <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>{event.title}</Text>
              <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>
                {format(date!, 'EEE · HH:mm', { locale })}
                {event.location ? ` · ${event.location}` : ''}
              </Text>
            </>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>

      {event ? (
        over ? (
          <Text style={[styles.over, { color: colors.textSecondary, borderTopColor: colors.border }]}>
            {t('chat.eventOver')} · {t('chat.goingCount', { n: going })}
          </Text>
        ) : (
          <View style={[styles.foot, { borderTopColor: colors.border }]}>
            <View style={styles.segs} accessibilityRole="radiogroup">
              {options.map((o) => {
                const on = mine === o.key;
                return (
                  <Pressable
                    key={o.key}
                    onPress={() => rsvp(o.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.seg,
                      { backgroundColor: on ? colors.accent : colors.surfaceElevated, borderColor: on ? colors.accent : colors.border },
                    ]}
                  >
                    <Text style={[styles.segText, { color: on ? colors.onAccent : colors.text }]}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.count, { color: colors.textSecondary }]}>{t('chat.goingCount', { n: going })}</Text>
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 280, borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  dateBlock: { width: 52, height: 56, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  dateDay: { fontSize: Typography.size.xl, fontFamily: Typography.fontFamily.display, lineHeight: 24 },
  dateMon: { fontSize: Typography.size.xs - 1, fontFamily: Typography.fontFamily.bodyBold, letterSpacing: 0.6 },
  eyebrow: { fontSize: Typography.size.xs - 1, fontFamily: Typography.fontFamily.bodyBold, letterSpacing: 0.8 },
  title: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.display },
  meta: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body, textTransform: 'capitalize' },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  segs: { flexDirection: 'row', gap: Spacing.xs },
  seg: { flex: 1, minHeight: 36, borderRadius: Radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
  count: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
  over: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.md, fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
});

import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { readableOn } from '../../lib/colorUtils';
import { useT } from '../../i18n';

interface Props {
  pollId: string;
  color: string;
  refreshKey?: number;
  onOpen: () => void;
  onLongPress?: () => void;
}

interface Poll { id: string; question: string; closes_at: string | null }
interface Opt { id: string; text: string; position: number }
interface Vote { user_id: string; option_id: string }

/** Votação como cartão dentro da conversa: vote ali mesmo. */
export default function PollCard({ pollId, color, refreshKey, onOpen, onLongPress }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const userId = useAuthStore((s) => s.user?.id);
  const [poll, setPoll] = useState<Poll | null | undefined>(undefined);
  const [opts, setOpts] = useState<Opt[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, o, v] = await Promise.all([
      supabase.from('polls').select('id, question, closes_at').eq('id', pollId).maybeSingle(),
      supabase.from('poll_options').select('id, text, position').eq('poll_id', pollId).order('position'),
      supabase.from('poll_votes').select('user_id, option_id').eq('poll_id', pollId),
    ]);
    setPoll((p.data as Poll | null) ?? null);
    setOpts((o.data ?? []) as Opt[]);
    setVotes((v.data ?? []) as Vote[]);
  }, [pollId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const closed = !!poll?.closes_at && new Date(poll.closes_at).getTime() < Date.now();
  const myVote = votes.find((v) => v.user_id === userId)?.option_id ?? null;
  const showResults = closed || !!myVote;

  async function vote(optionId: string) {
    if (!userId || busy || myVote || closed) return;
    setBusy(true);
    setVotes((v) => [...v, { user_id: userId, option_id: optionId }]);
    const { error } = await supabase.from('poll_votes').insert({ poll_id: pollId, user_id: userId, option_id: optionId });
    setBusy(false);
    if (error) {
      Alert.alert(t('common.error'), t('chat.voteFail'));
      void load();
    }
  }

  const total = votes.length;
  const onInk = readableOn(color, '#262D28', '#FFFFFF');

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        onPress={onOpen}
        onLongPress={onLongPress}
        delayLongPress={280}
        accessibilityRole="button"
        accessibilityLabel={`${t('chat.poll')}: ${poll?.question ?? ''}. ${t('chat.openDetail')}`}
        style={styles.head}
      >
        <View style={[styles.icon, { backgroundColor: color }]}>
          <Ionicons name="stats-chart" size={20} color={onInk} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>{t('chat.poll').toUpperCase()}</Text>
          {poll === undefined ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{t('chat.loadingCard')}</Text>
          ) : poll === null ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{t('chat.pollGone')}</Text>
          ) : (
            <Text numberOfLines={3} style={[styles.title, { color: colors.text }]}>{poll.question}</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>

      {poll ? (
        <View style={[styles.body, { borderTopColor: colors.border }]}>
          {opts.map((o) => {
            const n = votes.filter((v) => v.option_id === o.id).length;
            const pct = total ? n / total : 0;
            const mine = myVote === o.id;
            return (
              <Pressable
                key={o.id}
                disabled={showResults}
                onPress={() => vote(o.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: mine, disabled: showResults }}
                accessibilityLabel={showResults ? `${o.text}, ${n === 1 ? t('chat.pollVote1') : t('chat.pollVotes', { n })}` : o.text}
                style={[styles.opt, { borderColor: mine ? colors.accent : colors.border, backgroundColor: colors.surfaceElevated }]}
              >
                {showResults ? (
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { width: `${Math.round(pct * 100)}%`, backgroundColor: mine ? colors.accentMuted : `${color}22` },
                    ]}
                  />
                ) : null}
                <Text numberOfLines={2} style={[styles.optText, { color: colors.text }]}>{o.text}</Text>
                {showResults ? (
                  <Text style={[styles.optPct, { color: colors.textSecondary }]}>{Math.round(pct * 100)}%</Text>
                ) : null}
                {mine ? <Ionicons name="checkmark-circle" size={16} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {closed ? t('chat.pollClosed') : myVote ? '' : t('chat.pollOpen')}
            {closed || myVote ? (total === 1 ? t('chat.pollVote1') : t('chat.pollVotes', { n: total })) : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 280, borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  icon: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: Typography.size.xs - 1, fontFamily: Typography.fontFamily.bodyBold, letterSpacing: 0.8 },
  title: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.display },
  meta: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
  body: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.xs },
  opt: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  optText: { flex: 1, fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium },
  optPct: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold },
});

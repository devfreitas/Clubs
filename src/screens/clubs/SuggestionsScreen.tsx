import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, WorkSuggestion, ClubCycle } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import {
  Card,
  EmptyHint,
  SectionTitle,
  displayName,
  rotationOrder,
  useClubPeople,
} from '../../components/clubs/ClubUi';

type Props = NativeStackScreenProps<ClubsStackParamList, 'Suggestions'>;

export default function SuggestionsScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { isAdmin, members, color, userId } = useClubPeople(clubId);
  const accent = color ?? colors.accent;

  const [items, setItems] = useState<WorkSuggestion[]>([]);
  const [votes, setVotes] = useState<{ suggestion_id: string; user_id: string }[]>([]);
  const [cycles, setCycles] = useState<ClubCycle[]>([]);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [{ data: s }, { data: cy }] = await Promise.all([
      supabase
        .from('work_suggestions')
        .select('*')
        .eq('club_id', clubId)
        .eq('status', 'open')
        .order('created_at', { ascending: false }),
      supabase.from('club_cycles').select('*').eq('club_id', clubId),
    ]);
    const list = (s as WorkSuggestion[]) ?? [];
    setItems(list);
    setCycles((cy as ClubCycle[]) ?? []);
    if (list.length) {
      const { data: v } = await supabase
        .from('suggestion_votes')
        .select('suggestion_id, user_id')
        .in('suggestion_id', list.map((x) => x.id));
      setVotes(v ?? []);
    } else setVotes([]);
  }, [clubId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const count = (id: string) => votes.filter((v) => v.suggestion_id === id).length;
  const mine = (id: string) => votes.some((v) => v.suggestion_id === id && v.user_id === userId);
  const sorted = [...items].sort((a, b) => count(b.id) - count(a.id));

  // Rodízio de quem escolhe: último ciclo escolhido por cada membro
  const lastPick: Record<string, string | undefined> = {};
  cycles.forEach((c) => {
    if (c.picked_by && (!lastPick[c.picked_by] || c.started_at > lastPick[c.picked_by]!)) {
      lastPick[c.picked_by] = c.started_at;
    }
  });
  const order = rotationOrder(members, lastPick);
  const turn = members.find((m) => m.user_id === order[0]?.user_id);

  async function add() {
    if (!title.trim() || !userId) return;
    setBusy(true);
    const { error } = await supabase.from('work_suggestions').insert({
      club_id: clubId,
      title: title.trim(),
      creator: creator.trim() || null,
      note: note.trim() || null,
      suggested_by: userId,
    });
    setBusy(false);
    if (error) return Alert.alert(t('common.error'), error.message);
    setTitle('');
    setCreator('');
    setNote('');
    void load();
  }

  async function toggleVote(id: string) {
    if (!userId) return;
    const had = mine(id);
    setVotes((v) =>
      had
        ? v.filter((x) => !(x.suggestion_id === id && x.user_id === userId))
        : [...v, { suggestion_id: id, user_id: userId }]
    );
    if (had) {
      await supabase.from('suggestion_votes').delete().eq('suggestion_id', id).eq('user_id', userId);
    } else {
      await supabase.from('suggestion_votes').insert({ suggestion_id: id, user_id: userId });
    }
  }

  async function remove(id: string) {
    await supabase.from('work_suggestions').delete().eq('id', id);
    void load();
  }

  async function openPoll() {
    const top = sorted.slice(0, 5);
    if (top.length < 2) return Alert.alert(t('club.sug.needTwo'));
    setBusy(true);
    try {
      const closes = new Date();
      closes.setDate(closes.getDate() + 3);
      const { data: poll, error } = await supabase
        .from('polls')
        .insert({
          club_id: clubId,
          question: t('club.sug.pollQuestion'),
          closes_at: closes.toISOString(),
          created_by: userId,
        })
        .select('id')
        .single();
      if (error) throw error;
      const { error: e2 } = await supabase.from('poll_options').insert(
        top.map((s, position) => ({
          poll_id: poll.id,
          text: s.creator ? `${s.title} — ${s.creator}` : s.title,
          position,
        }))
      );
      if (e2) throw e2;
      navigation.navigate('PollDetail', { pollId: poll.id, clubId });
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    } finally {
      setBusy(false);
    }
  }

  function choose(s: WorkSuggestion) {
    const current = cycles.find((c) => c.status === 'current');
    Alert.alert(
      t('club.sug.chooseTitle', { title: s.title }),
      current ? t('club.sug.chooseBodyCurrent', { title: current.title }) : t('club.sug.chooseBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('club.sug.choose'),
          onPress: async () => {
            if (current) {
              await supabase
                .from('club_cycles')
                .update({ status: 'done', finished_at: new Date().toISOString() })
                .eq('id', current.id);
            }
            const { data, error } = await supabase
              .from('club_cycles')
              .insert({
                club_id: clubId,
                title: s.title,
                creator: s.creator,
                kind: 'book',
                status: 'current',
                unit_label: 'páginas',
                picked_by: s.suggested_by,
              })
              .select('id')
              .single();
            if (error) return Alert.alert(t('common.error'), error.message);
            await supabase.from('work_suggestions').update({ status: 'chosen' }).eq('id', s.id);
            navigation.navigate('CycleDetail', { cycleId: data.id, clubId });
          },
        },
      ]
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: topInset,
        paddingBottom: tabInset,
        paddingHorizontal: Spacing.lg,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.h1, { color: colors.text }]}>{t('club.sug.title')}</Text>

      {turn ? (
        <Card style={{ marginTop: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
          <Avatar uri={turn.user?.avatar_url} name={displayName(turn.user)} size={36} color={accent} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.small, { color: colors.textSecondary }]}>{t('club.sug.turn')}</Text>
            <Text style={[styles.name, { color: colors.text }]}>
              {turn.user_id === userId ? t('common.you') : displayName(turn.user)}
            </Text>
          </View>
        </Card>
      ) : null}

      <SectionTitle>{t('club.sug.add')}</SectionTitle>
      <Card>
        <Input label={t('club.sug.work')} value={title} onChangeText={setTitle} />
        <Input label={t('club.sug.creator')} value={creator} onChangeText={setCreator} />
        <Input label={t('club.sug.note')} value={note} onChangeText={setNote} multiline />
        <Button label={t('club.sug.send')} onPress={add} loading={busy} disabled={!title.trim()} />
      </Card>

      <SectionTitle>{t('club.sug.open')}</SectionTitle>
      {sorted.length === 0 ? <EmptyHint text={t('club.sug.empty')} /> : null}
      {sorted.map((s) => {
        const author = members.find((m) => m.user_id === s.suggested_by);
        const voted = mine(s.id);
        return (
          <Card key={s.id} style={{ marginBottom: Spacing.sm }}>
            <View style={styles.rowTop}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.text }]}>{s.title}</Text>
                {s.creator ? <Text style={[styles.small, { color: colors.textSecondary }]}>{s.creator}</Text> : null}
                {s.note ? <Text style={[styles.small, { color: colors.text }]}>{s.note}</Text> : null}
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  {t('club.sug.by', { name: displayName(author?.user) })}
                </Text>
              </View>
              <Pressable
                onPress={() => toggleVote(s.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: voted }}
                accessibilityLabel={t('club.sug.vote', { n: count(s.id) })}
                style={[
                  styles.vote,
                  {
                    backgroundColor: voted ? accent : colors.accentMuted,
                    borderColor: voted ? accent : colors.border,
                  },
                ]}
              >
                <Ionicons name={voted ? 'heart' : 'heart-outline'} size={18} color={voted ? colors.onAccent : colors.text} />
                <Text style={{ color: voted ? colors.onAccent : colors.text, fontFamily: Typography.fontFamily.bodySemiBold }}>
                  {count(s.id)}
                </Text>
              </Pressable>
            </View>
            {isAdmin || s.suggested_by === userId ? (
              <View style={styles.actions}>
                {isAdmin ? (
                  <Button label={t('club.sug.choose')} size="sm" variant="secondary" onPress={() => choose(s)} />
                ) : null}
                <Button label={t('common.delete')} size="sm" variant="ghost" onPress={() => remove(s.id)} />
              </View>
            ) : null}
          </Card>
        );
      })}

      {isAdmin && sorted.length >= 2 ? (
        <Button
          label={t('club.sug.openPoll')}
          onPress={openPoll}
          loading={busy}
          style={{ marginTop: Spacing.md }}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  small: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  name: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodySemiBold },
  rowTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  vote: {
    minWidth: 56,
    height: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
  },
  actions: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end' },
});

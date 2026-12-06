import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { navigateInTab } from '../../navigation/navigationRef';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { noteExcerpt } from '../../lib/noteText';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubCycle, CycleProgress } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import {
  Card,
  EmptyHint,
  ProgressBar,
  SectionTitle,
  displayName,
  useClubPeople,
} from '../../components/clubs/ClubUi';

type Props = NativeStackScreenProps<ClubsStackParamList, 'CycleDetail'>;

interface SharedNote {
  id: string;
  title: string | null;
  content: string;
  user_id: string;
  updated_at: string;
}

export default function CycleDetailScreen({ route }: Props) {
  const { cycleId, clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { members, color, userId } = useClubPeople(clubId);
  const accent = color ?? colors.accent;

  const [cycle, setCycle] = useState<ClubCycle | null>(null);
  const [progress, setProgress] = useState<CycleProgress[]>([]);
  const [notes, setNotes] = useState<SharedNote[]>([]);
  const [value, setValue] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [{ data: c }, { data: pr }, { data: ns }] = await Promise.all([
      supabase.from('club_cycles').select('*').eq('id', cycleId).single(),
      supabase.from('cycle_progress').select('*').eq('cycle_id', cycleId),
      supabase
        .from('user_notes')
        .select('id, title, content, user_id, updated_at')
        .eq('cycle_id', cycleId)
        .eq('shared', true)
        .order('updated_at', { ascending: false }),
    ]);
    setCycle((c as ClubCycle) ?? null);
    const prog = (pr as CycleProgress[]) ?? [];
    setProgress(prog);
    setNotes((ns as SharedNote[]) ?? []);
    const mine = prog.find((p) => p.user_id === userId);
    setValue(mine ? String(mine.current) : '');
  }, [cycleId, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (!cycle) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  const total = cycle.total_units;
  const cur = parseInt(value || '0', 10) || 0;
  const picker = members.find((m) => m.user_id === cycle.picked_by);
  const memberOf = (id: string) => members.find((m) => m.user_id === id);

  async function save(next: number) {
    if (!cycle || !userId) return;
    const clamped = Math.max(0, total ? Math.min(total, next) : next);
    setValue(String(clamped));
    setSaving(true);
    const { error } = await supabase.from('cycle_progress').upsert({
      cycle_id: cycle.id,
      user_id: userId,
      current: clamped,
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) Alert.alert(t('common.error'), error.message);
    else
      setProgress((prev) => [
        ...prev.filter((p) => p.user_id !== userId),
        { cycle_id: cycle.id, user_id: userId, current: clamped, updated_at: new Date().toISOString() },
      ]);
  }

  const step = total ? Math.max(1, Math.round(total / 50)) : 10;
  const pctOf = (uid: string) => {
    const p = progress.find((x) => x.user_id === uid);
    return p && total ? Math.min(1, p.current / total) : 0;
  };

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
      <Text style={[styles.kind, { color: accent }]}>
        {cycle.status === 'done' ? t('club.cycles.done') : t('club.cycles.current')}
      </Text>
      <Text style={[styles.title, { color: colors.text }]}>{cycle.title}</Text>
      {cycle.creator ? (
        <Text style={[styles.meta, { color: colors.textSecondary }]}>{cycle.creator}</Text>
      ) : null}
      {picker ? (
        <View style={styles.pickRow}>
          <Avatar uri={picker.user?.avatar_url} name={displayName(picker.user)} size={24} color={accent} />
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {t('club.cycles.pickedByName', { name: displayName(picker.user) })}
          </Text>
        </View>
      ) : null}

      <SectionTitle>{t('club.cycle.mine')}</SectionTitle>
      {cycle.status === 'done' ? null : total ? (
        <Card>
          <ProgressBar value={cur / total} color={accent} height={10} />
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {t('club.cycle.mineOf', { cur, total, unit: cycle.unit_label })}
          </Text>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => save(cur - step)}
              accessibilityRole="button"
              accessibilityLabel={t('club.cycle.minus', { n: step })}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="remove" size={20} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Input
                value={value}
                keyboardType="number-pad"
                onChangeText={(v) => setValue(v.replace(/\D/g, ''))}
                onEndEditing={() => save(parseInt(value || '0', 10) || 0)}
                accessibilityLabel={t('club.cycle.mine')}
              />
            </View>
            <Pressable
              onPress={() => save(cur + step)}
              accessibilityRole="button"
              accessibilityLabel={t('club.cycle.plus', { n: step })}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="add" size={20} color={colors.text} />
            </Pressable>
          </View>
          <Button
            label={t('club.cycle.finishedMine')}
            variant="secondary"
            size="sm"
            loading={saving}
            onPress={() => save(total)}
          />
        </Card>
      ) : (
        <Card>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>{t('club.cycle.noTotal')}</Text>
        </Card>
      )}

      <SectionTitle>{t('club.cycle.others')}</SectionTitle>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('club.cycle.noSpoilers')}</Text>
      {members
        .filter((m) => m.user_id !== userId)
        .map((m) => (
          <View key={m.user_id} style={styles.memberRow}>
            <Avatar uri={m.user?.avatar_url} name={displayName(m.user)} size={30} color={accent} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.meta, { color: colors.text }]}>{displayName(m.user)}</Text>
              {total ? <ProgressBar value={pctOf(m.user_id)} color={accent} height={6} /> : null}
            </View>
            {total ? (
              <Text style={[styles.pct, { color: colors.textSecondary }]}>
                {Math.round(pctOf(m.user_id) * 100)}%
              </Text>
            ) : null}
          </View>
        ))}

      <Button
        label={t('club.cycle.annotate')}
        variant="secondary"
        onPress={() => navigateInTab('Profile', 'NoteEditor', { clubId, cycleId })}
        style={{ marginTop: Spacing.lg }}
      />

      <SectionTitle>{t('club.cycle.notes')}</SectionTitle>
      {notes.length === 0 ? (
        <EmptyHint text={t('club.cycle.noNotes')} />
      ) : (
        notes.map((n) => {
          const author = memberOf(n.user_id);
          const open = revealed[n.id];
          return (
            <Card key={n.id} style={{ marginBottom: Spacing.sm }}>
              <View style={styles.pickRow}>
                <Avatar uri={author?.user?.avatar_url} name={displayName(author?.user)} size={24} color={accent} />
                <Text style={[styles.meta, { color: colors.textSecondary, flex: 1 }]}>
                  {displayName(author?.user)}
                </Text>
              </View>
              {n.title ? <Text style={[styles.noteTitle, { color: colors.text }]}>{n.title}</Text> : null}
              {open ? (
                <Text style={[styles.noteBody, { color: colors.text }]}>
                  {noteExcerpt(n.content, 1500)}
                </Text>
              ) : (
                <Pressable
                  onPress={() => setRevealed((r) => ({ ...r, [n.id]: true }))}
                  accessibilityRole="button"
                >
                  <Text style={[styles.reveal, { color: accent }]}>{t('club.cycle.reveal')}</Text>
                </Pressable>
              )}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kind: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  meta: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  hint: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body, marginBottom: Spacing.sm },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  pct: { width: 40, textAlign: 'right', fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium },
  noteTitle: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodySemiBold },
  noteBody: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body, lineHeight: 20 },
  reveal: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodySemiBold },
});

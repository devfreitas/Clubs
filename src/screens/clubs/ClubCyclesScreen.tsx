import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  Pressable,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { format, parseISO } from 'date-fns';
import { ptBR, enUS } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubCycle, CycleProgress, CycleKind } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT, useLang } from '../../i18n';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Avatar from '../../components/ui/Avatar';
import {
  Card,
  Chip,
  EmptyHint,
  ProgressBar,
  SectionTitle,
  displayName,
  useClubPeople,
} from '../../components/clubs/ClubUi';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubCycles'>;

const KIND_UNIT: Record<CycleKind, string> = { book: 'páginas', film: 'minutos', other: 'unidades' };

export default function ClubCyclesScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const lang = useLang();
  const locale = lang === 'en' ? enUS : ptBR;
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { isAdmin, members, color } = useClubPeople(clubId);
  const accent = color ?? colors.accent;

  const [cycles, setCycles] = useState<ClubCycle[]>([]);
  const [progress, setProgress] = useState<CycleProgress[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [kind, setKind] = useState<CycleKind>('book');
  const [total, setTotal] = useState('');
  const [pickedBy, setPickedBy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('club_cycles')
      .select('*')
      .eq('club_id', clubId)
      .order('started_at', { ascending: false });
    const list = (data as ClubCycle[]) ?? [];
    setCycles(list);
    if (list.length) {
      const { data: pr } = await supabase
        .from('cycle_progress')
        .select('*')
        .in('cycle_id', list.map((c) => c.id));
      setProgress((pr as CycleProgress[]) ?? []);
    }
  }, [clubId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const current = cycles.find((c) => c.status === 'current');
  const history = cycles.filter((c) => c.status === 'done');

  function percent(c: ClubCycle, userId: string) {
    const p = progress.find((x) => x.cycle_id === c.id && x.user_id === userId);
    if (!p || !c.total_units) return p ? null : 0;
    return Math.min(1, p.current / c.total_units);
  }

  function clubPercent(c: ClubCycle) {
    if (!c.total_units || !members.length) return 0;
    const sum = members.reduce((a, m) => a + (percent(c, m.user_id) ?? 0), 0);
    return sum / members.length;
  }

  async function create() {
    if (!title.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('club_cycles').insert({
      club_id: clubId,
      title: title.trim(),
      creator: creator.trim() || null,
      kind,
      status: 'current',
      total_units: total ? parseInt(total, 10) || null : null,
      unit_label: KIND_UNIT[kind],
      picked_by: pickedBy,
    });
    setSaving(false);
    if (error) {
      Alert.alert(t('common.error'), error.message);
      return;
    }
    setCreating(false);
    setTitle('');
    setCreator('');
    setTotal('');
    setPickedBy(null);
    void load();
  }

  function finish(c: ClubCycle) {
    Alert.alert(t('club.cycles.finishTitle'), t('club.cycles.finishBody', { title: c.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('club.cycles.finish'),
        onPress: async () => {
          await supabase
            .from('club_cycles')
            .update({ status: 'done', finished_at: new Date().toISOString() })
            .eq('id', c.id);
          void load();
        },
      },
    ]);
  }

  const kindLabel = (k: CycleKind) =>
    k === 'film' ? t('club.cycles.film') : k === 'book' ? t('club.cycles.book') : t('club.cycles.other');

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: topInset,
        paddingBottom: tabInset,
        paddingHorizontal: Spacing.lg,
      }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={[styles.h1, { color: colors.text }]}>{t('club.cycles.title')}</Text>

      <SectionTitle>{t('club.cycles.current')}</SectionTitle>
      {current ? (
        <Card
          onPress={() => navigation.navigate('CycleDetail', { cycleId: current.id, clubId })}
          accessibilityLabel={current.title}
        >
          <Text style={[styles.kind, { color: accent }]}>{kindLabel(current.kind)}</Text>
          <Text style={[styles.cycleTitle, { color: colors.text }]}>{current.title}</Text>
          {current.creator ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>{current.creator}</Text>
          ) : null}
          {current.total_units ? (
            <View style={{ gap: 6, marginTop: Spacing.sm }}>
              <ProgressBar value={clubPercent(current)} color={accent} />
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {t('club.cycles.clubProgress', { pct: Math.round(clubPercent(current) * 100) })}
              </Text>
            </View>
          ) : null}
          <View style={styles.avatars}>
            {members.slice(0, 8).map((m) => (
              <Avatar
                key={m.user_id}
                uri={m.user?.avatar_url}
                name={displayName(m.user)}
                size={28}
                color={accent}
              />
            ))}
          </View>
          {isAdmin ? (
            <Button
              label={t('club.cycles.finish')}
              variant="secondary"
              size="sm"
              onPress={() => finish(current)}
            />
          ) : null}
        </Card>
      ) : (
        <EmptyHint text={t('club.cycles.none')} />
      )}

      {isAdmin && !creating ? (
        <Button
          label={current ? t('club.cycles.newNext') : t('club.cycles.new')}
          variant={current ? 'ghost' : 'primary'}
          onPress={() => setCreating(true)}
          style={{ marginTop: Spacing.md }}
        />
      ) : null}

      {isAdmin && creating ? (
        <Card style={{ marginTop: Spacing.md }}>
          <Input label={t('club.cycles.titleField')} value={title} onChangeText={setTitle} />
          <Input
            label={kind === 'film' ? t('club.cycles.director') : t('club.cycles.author')}
            value={creator}
            onChangeText={setCreator}
          />
          <View style={styles.row}>
            {(['book', 'film', 'other'] as CycleKind[]).map((k) => (
              <Chip key={k} label={kindLabel(k)} active={kind === k} onPress={() => setKind(k)} />
            ))}
          </View>
          <Input
            label={t('club.cycles.total', { unit: KIND_UNIT[kind] })}
            keyboardType="number-pad"
            value={total}
            onChangeText={(v) => setTotal(v.replace(/\D/g, ''))}
          />
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {t('club.cycles.pickedBy')}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {members.map((m) => (
              <Chip
                key={m.user_id}
                label={displayName(m.user)}
                active={pickedBy === m.user_id}
                onPress={() => setPickedBy(pickedBy === m.user_id ? null : m.user_id)}
              />
            ))}
          </ScrollView>
          <View style={styles.row}>
            <Button label={t('common.cancel')} variant="ghost" onPress={() => setCreating(false)} />
            <Button
              label={t('club.cycles.start')}
              onPress={create}
              loading={saving}
              disabled={!title.trim()}
            />
          </View>
        </Card>
      ) : null}

      <SectionTitle>{t('club.cycles.history')}</SectionTitle>
      {history.length === 0 ? (
        <EmptyHint text={t('club.cycles.noHistory')} />
      ) : (
        history.map((c, i) => {
          const picker = members.find((m) => m.user_id === c.picked_by);
          return (
            <Pressable
              key={c.id}
              onPress={() => navigation.navigate('CycleDetail', { cycleId: c.id, clubId })}
              accessibilityRole="button"
              accessibilityLabel={c.title}
              style={styles.timelineRow}
            >
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: accent }]} />
                {i < history.length - 1 ? (
                  <View style={[styles.line, { backgroundColor: colors.border }]} />
                ) : null}
              </View>
              <View style={{ flex: 1, paddingBottom: Spacing.lg }}>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {format(parseISO(c.finished_at ?? c.started_at), 'MMM yyyy', { locale })}
                  {' · '}
                  {kindLabel(c.kind)}
                </Text>
                <Text style={[styles.histTitle, { color: colors.text }]}>{c.title}</Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {[c.creator, picker ? t('club.cycles.pickedByName', { name: displayName(picker.user) }) : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  kind: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cycleTitle: { fontSize: Typography.size.xl, fontFamily: Typography.fontFamily.display },
  meta: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  avatars: { flexDirection: 'row', gap: -6, marginTop: Spacing.sm, flexWrap: 'wrap' },
  row: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap', alignItems: 'center' },
  timelineRow: { flexDirection: 'row', gap: Spacing.md },
  rail: { alignItems: 'center', width: 14, paddingTop: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  line: { flex: 1, width: 2, marginTop: 4, borderRadius: Radius.full },
  histTitle: { fontSize: Typography.size.lg, fontFamily: Typography.fontFamily.display },
});

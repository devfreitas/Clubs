import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { useT } from '../../i18n';
import type { ClubCycle } from '../../types';
import { ProgressBar } from './ClubUi';

interface Props {
  clubId: string;
  color: string;
  navigation: any;
  /** Avisa o hub se existe ciclo atual (o card antigo "Em pauta" some). */
  onLoaded?: (hasCycle: boolean) => void;
}

/** Card do ciclo atual (progresso do clube) + atalhos: ciclos, pauta e convite. */
export default function ClubCycleSection({ clubId, color, navigation, onLoaded }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const [cycle, setCycle] = useState<ClubCycle | null>(null);
  const [pct, setPct] = useState(0);
  const [nextEventId, setNextEventId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: c } = await supabase
      .from('club_cycles')
      .select('*')
      .eq('club_id', clubId)
      .eq('status', 'current')
      .maybeSingle();
    setCycle((c as ClubCycle) ?? null);
    onLoaded?.(!!c);
    if (c?.total_units) {
      const [{ data: pr }, { count }] = await Promise.all([
        supabase.from('cycle_progress').select('current').eq('cycle_id', c.id),
        supabase.from('club_members').select('user_id', { count: 'exact', head: true }).eq('club_id', clubId),
      ]);
      const sum = (pr ?? []).reduce((a: number, p: any) => a + Math.min(1, p.current / c.total_units), 0);
      setPct(count ? sum / count : 0);
    } else setPct(0);
    const { data: ev } = await supabase
      .from('events')
      .select('id')
      .eq('club_id', clubId)
      .gte('date', new Date().toISOString())
      .order('date', { ascending: true })
      .limit(1)
      .maybeSingle();
    setNextEventId(ev?.id ?? null);
  }, [clubId, onLoaded]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const shortcut = (
    icon: React.ComponentProps<typeof Ionicons>['name'],
    label: string,
    onPress: () => void
  ) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ gap: Spacing.md }}>
      {cycle ? (
        <Pressable
          onPress={() => navigation.navigate('CycleDetail', { cycleId: cycle.id, clubId })}
          accessibilityRole="button"
          accessibilityLabel={cycle.title}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>{t('club.hub.reading')}</Text>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {cycle.title}
          </Text>
          {cycle.creator ? (
            <Text style={[styles.sub, { color: colors.textSecondary }]}>{cycle.creator}</Text>
          ) : null}
          {cycle.total_units ? (
            <View style={{ gap: 4, marginTop: Spacing.xs }}>
              <ProgressBar value={pct} color={color} />
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                {t('club.cycles.clubProgress', { pct: Math.round(pct * 100) })}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
      <View style={styles.row}>
        {shortcut('library-outline', t('club.hub.cycles'), () => navigation.navigate('ClubCycles', { clubId }))}
        {nextEventId
          ? shortcut('list-outline', t('club.hub.agenda'), () =>
              navigation.navigate('EventAgenda', { eventId: nextEventId, clubId })
            )
          : null}
        {shortcut('qr-code-outline', t('club.hub.invite'), () => navigation.navigate('InviteShare', { clubId }))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 1, padding: Spacing.lg, gap: 4 },
  eyebrow: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold, letterSpacing: 1.2 },
  title: { fontSize: Typography.size.xl, fontFamily: Typography.fontFamily.display },
  sub: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  row: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    minHeight: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillText: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium, maxWidth: 140 },
});

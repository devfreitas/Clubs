import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, Alert, TextInput } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { format, parseISO } from 'date-fns';
import { ptBR, enUS } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { noteExcerpt } from '../../lib/noteText';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT, useLang } from '../../i18n';
import Button from '../../components/ui/Button';
import { displayName, useClubPeople } from '../../components/clubs/ClubUi';

type Props = NativeStackScreenProps<ClubsStackParamList, 'EventMinutes'>;

export default function EventMinutesScreen({ route }: Props) {
  const { eventId, clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const lang = useLang();
  const locale = lang === 'en' ? enUS : ptBR;
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { isAdmin, members, userId } = useClubPeople(clubId);

  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('event_minutes')
      .select('content')
      .eq('event_id', eventId)
      .maybeSingle();
    setText(data?.content ?? '');
    setSaved(!!data);
    setLoaded(true);
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function generate() {
    const { data: ev } = await supabase.from('events').select('*').eq('id', eventId).single();
    if (!ev) return;
    const [{ data: agenda }, { data: rs }, { data: next }] = await Promise.all([
      supabase
        .from('event_agenda')
        .select('text')
        .eq('event_id', eventId)
        .eq('approved', true)
        .order('position'),
      supabase.from('rsvps').select('user_id, status').eq('event_id', eventId),
      supabase
        .from('events')
        .select('title, date')
        .eq('club_id', clubId)
        .gt('date', ev.date)
        .order('date')
        .limit(1)
        .maybeSingle(),
    ]);
    let notesBlock = '';
    if (ev.cycle_id) {
      const { data: ns } = await supabase
        .from('user_notes')
        .select('title, content, user_id')
        .eq('cycle_id', ev.cycle_id)
        .eq('shared', true);
      notesBlock = (ns ?? [])
        .map((n: any) => {
          const who = displayName(members.find((m) => m.user_id === n.user_id)?.user);
          const ex = noteExcerpt(n.content, 160).replace(/\n/g, ' ');
          return `• ${who}${n.title ? ` — ${n.title}` : ''}${ex ? `: ${ex}` : ''}`;
        })
        .join('\n');
    }
    const going = (rs ?? [])
      .filter((r: any) => r.status === 'going')
      .map((r: any) => displayName(members.find((m) => m.user_id === r.user_id)?.user));
    const dt = format(parseISO(ev.date), lang === 'en' ? "PPP 'at' p" : "d 'de' MMMM 'de' yyyy, HH:mm", { locale });
    const lines = [
      `${t('club.minutes.heading')} — ${ev.title}`,
      dt + (ev.location ? ` · ${ev.location}` : ''),
      '',
      `${t('club.minutes.present')}: ${going.length ? going.join(', ') : '—'}`,
      '',
      `${t('club.minutes.agenda')}:`,
      ...((agenda ?? []).length ? (agenda ?? []).map((a: any, i: number) => `${i + 1}. ${a.text}`) : ['—']),
    ];
    if (notesBlock) lines.push('', `${t('club.minutes.notes')}:`, notesBlock);
    lines.push(
      '',
      `${t('club.minutes.decisions')}:`,
      '• ',
      '',
      `${t('club.minutes.next')}: ${
        next
          ? `${next.title} — ${format(parseISO(next.date), lang === 'en' ? 'PPP p' : "d 'de' MMMM, HH:mm", { locale })}`
          : '—'
      }`
    );
    setText(lines.join('\n'));
  }

  async function save() {
    setSaving(true);
    const { error } = await supabase.from('event_minutes').upsert({
      event_id: eventId,
      club_id: clubId,
      content: text,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) return Alert.alert(t('common.error'), error.message);
    setSaved(true);
  }

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: topInset,
        paddingBottom: tabInset,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.md,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.h1, { color: colors.text }]}>{t('club.minutes.title')}</Text>

      {isAdmin ? (
        <>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            textAlignVertical="top"
            placeholder={t('club.minutes.placeholder')}
            placeholderTextColor={colors.textDisabled}
            accessibilityLabel={t('club.minutes.title')}
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          />
          <View style={styles.row}>
            <Button label={t('club.minutes.generate')} variant="secondary" onPress={generate} />
            <Button label={saved ? t('club.minutes.update') : t('common.save')} onPress={save} loading={saving} />
          </View>
        </>
      ) : text ? (
        <Text
          selectable
          style={[styles.body, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          {text}
        </Text>
      ) : (
        <Text style={[styles.body2, { color: colors.textSecondary }]}>{t('club.minutes.empty')}</Text>
      )}

      {text ? (
        <Button
          label={t('common.share')}
          variant="ghost"
          onPress={() => Share.share({ message: text })}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  input: {
    minHeight: 320,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: 21,
  },
  body: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    overflow: 'hidden',
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: 21,
  },
  body2: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  row: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end' },
});

import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, AgendaItem } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import {
  Card,
  EmptyHint,
  SectionTitle,
  displayName,
  useClubPeople,
} from '../../components/clubs/ClubUi';

type Props = NativeStackScreenProps<ClubsStackParamList, 'EventAgenda'>;

export default function EventAgendaScreen({ route }: Props) {
  const { eventId, clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { isAdmin, members, color, userId } = useClubPeople(clubId);
  const accent = color ?? colors.accent;

  const [items, setItems] = useState<AgendaItem[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('event_agenda')
      .select('*')
      .eq('event_id', eventId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    setItems((data as AgendaItem[]) ?? []);
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const official = items.filter((i) => i.approved);
  const suggested = items.filter((i) => !i.approved);

  async function add() {
    const v = text.trim();
    if (!v || !userId) return;
    setBusy(true);
    const { error } = await supabase.from('event_agenda').insert({
      event_id: eventId,
      club_id: clubId,
      text: v,
      suggested_by: userId,
      approved: isAdmin,
      position: isAdmin ? (official[official.length - 1]?.position ?? -1) + 1 : 0,
    });
    setBusy(false);
    if (error) return Alert.alert(t('common.error'), error.message);
    setText('');
    void load();
  }

  async function approve(i: AgendaItem) {
    await supabase
      .from('event_agenda')
      .update({ approved: true, position: (official[official.length - 1]?.position ?? -1) + 1 })
      .eq('id', i.id);
    void load();
  }

  async function remove(i: AgendaItem) {
    await supabase.from('event_agenda').delete().eq('id', i.id);
    void load();
  }

  async function move(index: number, dir: -1 | 1) {
    const a = official[index];
    const b = official[index + dir];
    if (!a || !b) return;
    // Normaliza posições para evitar empate
    const next = [...official];
    next[index] = b;
    next[index + dir] = a;
    setItems([...next.map((x, p) => ({ ...x, position: p })), ...suggested]);
    await Promise.all(
      next.map((x, p) => supabase.from('event_agenda').update({ position: p }).eq('id', x.id))
    );
  }

  const who = (id: string | null) => displayName(members.find((m) => m.user_id === id)?.user);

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
      <Text style={[styles.h1, { color: colors.text }]}>{t('club.agenda.title')}</Text>

      <SectionTitle>{t('club.agenda.official')}</SectionTitle>
      {official.length === 0 ? <EmptyHint text={t('club.agenda.emptyOfficial')} /> : null}
      {official.map((i, idx) => (
        <Card key={i.id} style={styles.item}>
          <Text style={[styles.num, { color: accent }]}>{idx + 1}</Text>
          <Text style={[styles.text, { color: colors.text }]}>{i.text}</Text>
          {isAdmin ? (
            <View style={styles.tools}>
              <IconBtn name="chevron-up" label={t('club.agenda.up')} onPress={() => move(idx, -1)} disabled={idx === 0} />
              <IconBtn
                name="chevron-down"
                label={t('club.agenda.down')}
                onPress={() => move(idx, 1)}
                disabled={idx === official.length - 1}
              />
              <IconBtn name="trash-outline" label={t('common.delete')} onPress={() => remove(i)} />
            </View>
          ) : null}
        </Card>
      ))}

      <SectionTitle>{t('club.agenda.suggested')}</SectionTitle>
      {suggested.length === 0 ? <EmptyHint text={t('club.agenda.emptySuggested')} /> : null}
      {suggested.map((i) => (
        <Card key={i.id} style={styles.item}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { color: colors.text }]}>{i.text}</Text>
            <Text style={[styles.by, { color: colors.textSecondary }]}>
              {t('club.sug.by', { name: who(i.suggested_by) })}
            </Text>
          </View>
          <View style={styles.tools}>
            {isAdmin ? <IconBtn name="checkmark" label={t('club.agenda.approve')} onPress={() => approve(i)} /> : null}
            {isAdmin || i.suggested_by === userId ? (
              <IconBtn name="close" label={t('common.delete')} onPress={() => remove(i)} />
            ) : null}
          </View>
        </Card>
      ))}

      <SectionTitle>{isAdmin ? t('club.agenda.addOfficial') : t('club.agenda.suggest')}</SectionTitle>
      <Input
        value={text}
        onChangeText={setText}
        placeholder={t('club.agenda.placeholder')}
        multiline
      />
      <Button
        label={isAdmin ? t('common.add') : t('club.agenda.send')}
        onPress={add}
        loading={busy}
        disabled={!text.trim()}
        style={{ marginTop: Spacing.sm }}
      />
    </ScrollView>
  );
}

function IconBtn({
  name,
  label,
  onPress,
  disabled,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={[styles.iconBtn, { opacity: disabled ? 0.3 : 1 }]}
    >
      <Ionicons name={name} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.sm, padding: Spacing.md },
  num: { width: 22, fontSize: Typography.size.lg, fontFamily: Typography.fontFamily.display },
  text: { flex: 1, fontSize: Typography.size.md, fontFamily: Typography.fontFamily.body },
  by: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body, marginTop: 2 },
  tools: { flexDirection: 'row', gap: 2 },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.full },
});

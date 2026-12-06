import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useT, useLang, t } from '../../i18n';
import { Chip, displayName, rotationOrder } from '../../components/clubs/ClubUi';

const makeSchema = () =>
  z.object({
    title: z.string().min(3, t('c.event.errTitleMin')).max(80, t('c.event.errTitleMax')),
    dateStr: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/, t('c.event.errDate')),
    timeStr: z.string().regex(/^\d{2}:\d{2}$/, t('c.event.errTime')),
    location: z.string().optional(),
    description: z.string().optional(),
  });

type FormData = z.infer<ReturnType<typeof makeSchema>>;
type Props = NativeStackScreenProps<ClubsStackParamList, 'CreateEvent'>;

export default function CreateEventScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [serverError, setServerError] = useState<string | null>(null);
  const tt = useT();
  const lang = useLang();
  const schema = React.useMemo(() => makeSchema(), [lang]);
  const [hostMembers, setHostMembers] = useState<
    { user_id: string; label: string }[]
  >([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [linkCycle, setLinkCycle] = useState(true);
  const [cycleTitle, setCycleTitle] = useState<string | null>(null);

  // Rodízio: sugere quem anfitriou há mais tempo (ou nunca)
  useEffect(() => {
    (async () => {
      const [{ data: ms }, { data: evs }, { data: cy }] = await Promise.all([
        supabase
          .from('club_members')
          .select('user_id, joined_at, user:users(full_name, nickname)')
          .eq('club_id', clubId),
        supabase.from('events').select('host_id, date').eq('club_id', clubId).not('host_id', 'is', null),
        supabase
          .from('club_cycles')
          .select('id, title')
          .eq('club_id', clubId)
          .eq('status', 'current')
          .maybeSingle(),
      ]);
      const last: Record<string, string | undefined> = {};
      (evs ?? []).forEach((e: any) => {
        if (!last[e.host_id] || e.date > last[e.host_id]!) last[e.host_id] = e.date;
      });
      const list = ((ms as any[]) ?? []).map((m) => ({
        user_id: m.user_id as string,
        joined_at: m.joined_at as string,
        user: Array.isArray(m.user) ? m.user[0] : m.user,
      }));
      const ordered = rotationOrder(list, last);
      setHostMembers(
        ordered.map((m: any) => ({ user_id: m.user_id, label: displayName(m.user) }))
      );
      setHostId(ordered[0]?.user_id ?? null);
      setCycleId(cy?.id ?? null);
      setCycleTitle(cy?.title ?? null);
    })();
  }, [clubId]);

  // Sugestão de data padrão: hoje + 7 dias
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 7);
  const defaultDateStr = `${String(defaultDate.getDate()).padStart(2, '0')}/${String(
    defaultDate.getMonth() + 1
  ).padStart(2, '0')}/${defaultDate.getFullYear()}`;

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      dateStr: defaultDateStr,
      timeStr: '19:00',
    },
  });

  async function onSubmit(data: FormData) {
    setServerError(null);

    // Converte DD/MM/AAAA e HH:MM para ISO string
    const [day, month, year] = data.dateStr.split('/').map(Number);
    const [hours, minutes] = data.timeStr.split(':').map(Number);
    const eventDate = new Date(year, month - 1, day, hours, minutes);

    if (isNaN(eventDate.getTime())) {
      setServerError(t('c.event.errInvalid'));
      return;
    }

    try {
      const { data: createdEvent, error } = await supabase
        .from('events')
        .insert({
          club_id: clubId,
          title: data.title.trim(),
          date: eventDate.toISOString(),
          location: data.location?.trim() || null,
          description: data.description?.trim() || null,
          created_by: user?.id,
          host_id: hostId,
          cycle_id: linkCycle ? cycleId : null,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Adiciona o criador automaticamente com presença confirmada
      if (user && createdEvent) {
        await supabase.from('rsvps').insert({
          event_id: createdEvent.id,
          user_id: user.id,
          status: 'going',
        });
      }

      // Aparece como cartão na conversa do clube (falha aqui não impede o encontro)
      if (user && createdEvent) {
        await supabase.from('messages').insert({
          club_id: clubId,
          user_id: user.id,
          content: '',
          kind: 'event',
          ref_id: createdEvent.id,
        });
      }

      navigation.goBack();
    } catch (err: any) {
      setServerError(err.message || t('c.event.errCreate'));
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            {tt('c.event.newTitle')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {tt('c.event.newSub')}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Título */}
          <Controller
            control={control}
            name="title"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={tt('c.event.fTitle')}
                placeholder={tt('c.event.fTitlePh')}
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.title?.message}
              />
            )}
          />

          {/* Data e Hora em linha */}
          <View style={styles.dateTimeRow}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="dateStr"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={tt('c.event.fDate')}
                    placeholder={tt('c.event.fDatePh')}
                    keyboardType="numeric"
                    returnKeyType="next"
                    onChangeText={onChange}
                    onBlur={onBlur}
                    value={value}
                    error={errors.dateStr?.message}
                  />
                )}
              />
            </View>

            <View style={{ width: 120 }}>
              <Controller
                control={control}
                name="timeStr"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={tt('c.event.fTime')}
                    placeholder="19:30"
                    keyboardType="numeric"
                    returnKeyType="next"
                    onChangeText={onChange}
                    onBlur={onBlur}
                    value={value}
                    error={errors.timeStr?.message}
                  />
                )}
              />
            </View>
          </View>

          {/* Local */}
          <Controller
            control={control}
            name="location"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={tt('c.event.fLocation')}
                placeholder={tt('c.event.fLocationPh')}
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
              />
            )}
          />

          {/* Descrição / Pauta */}
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={tt('c.event.fDesc')}
                placeholder={tt('c.event.fDescPh')}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={{ height: 80, paddingTop: Spacing.sm }}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
              />
            )}
          />

          {hostMembers.length > 0 ? (
            <View style={{ gap: Spacing.sm }}>
              <Text style={{ color: colors.textSecondary, fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium }}>
                {tt('club.event.hostPick')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
                {hostMembers.map((m, i) => (
                  <Chip
                    key={m.user_id}
                    label={i === 0 ? `${m.label} · ${tt('club.event.hostTurn')}` : m.label}
                    active={hostId === m.user_id}
                    onPress={() => setHostId(hostId === m.user_id ? null : m.user_id)}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {cycleId ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' }}>
              <Chip
                label={tt('club.event.linkCycle', { title: cycleTitle ?? '' })}
                active={linkCycle}
                onPress={() => setLinkCycle(!linkCycle)}
              />
            </View>
          ) : null}

          {serverError && (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: `${colors.error}18`,
                  borderColor: `${colors.error}44`,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.error }]}>
                {serverError}
              </Text>
            </View>
          )}

          <Button
            label={tt('c.event.confirm')}
            onPress={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.xs,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
  },
  subtitle: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.5,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  errorBox: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  submitBtn: {
    marginTop: Spacing.xs,
  },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubFeatures } from '../../hooks/useClubFeatures';
import { supabase } from '../../lib/supabase';
import { addEventToDeviceCalendar } from '../../lib/calendar';
import { readableOn } from '../../lib/colorUtils';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type {
  ClubsStackParamList,
  ClubEvent,
  RsvpStatus,
  User,
} from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';

interface MemberRsvp {
  status: RsvpStatus;
  user: User;
}

type Props = NativeStackScreenProps<ClubsStackParamList, 'EventDetail'>;

export default function EventDetailScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { eventId, clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const t = useT();
  const features = useClubFeatures(clubId);
  const [hostName, setHostName] = useState<string | null>(null);
  const [agendaCount, setAgendaCount] = useState(0);
  const [hasMinutes, setHasMinutes] = useState(false);

  const [event, setEvent] = useState<ClubEvent | null>(null);
  const [clubName, setClubName] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [myRsvp, setMyRsvp] = useState<RsvpStatus | null>(null);
  const [rsvps, setRsvps] = useState<MemberRsvp[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadEvent = useCallback(async () => {
    try {
      // 1. Evento e Clube
      const { data: eventData, error } = await supabase
        .from('events')
        .select(`
          *,
          club:clubs (name, color)
        `)
        .eq('id', eventId)
        .single();

      if (error) throw error;
      setEvent(eventData);
      if (eventData.club) {
        setClubName(eventData.club.name);
        setClubColor(eventData.club.color || colors.accent);
      }

      // 2. Verifica se o usuário atual é admin do clube
      if (user) {
        const { data: memberData } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', user.id)
          .single();

        setIsAdmin(memberData?.role === 'admin' || eventData.created_by === user.id);
      }

      // 2b. Anfitrião, pauta e ata
      if ((eventData as any).host_id) {
        const { data: host } = await supabase
          .from('users')
          .select('full_name, nickname')
          .eq('id', (eventData as any).host_id)
          .single();
        setHostName(host?.nickname || host?.full_name || null);
      } else setHostName(null);
      const { count: ag } = await supabase
        .from('event_agenda')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', eventId)
        .eq('approved', true);
      setAgendaCount(ag ?? 0);
      const { data: mi } = await supabase
        .from('event_minutes')
        .select('event_id')
        .eq('event_id', eventId)
        .maybeSingle();
      setHasMinutes(!!mi);

      // 3. RSVPs do evento
      const { data: rsvpsData } = await supabase
        .from('rsvps')
        .select(`
          status,
          user:users (id, full_name, nickname, avatar_url)
        `)
        .eq('event_id', eventId);

      const parsedRsvps = (rsvpsData as unknown as MemberRsvp[]) || [];
      setRsvps(parsedRsvps);

      // Encontra meu próprio RSVP
      if (user) {
        const mine = parsedRsvps.find((r) => r.user?.id === user.id);
        setMyRsvp(mine?.status ?? null);
      }
    } catch (err) {
      console.error('Erro ao carregar evento:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventId, clubId, user, colors.accent]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadEvent();
  }, [loadEvent]);

  const onRefresh = () => {
    setRefreshing(true);
    loadEvent();
  };

  async function handleRsvp(status: RsvpStatus) {
    if (!user) return;
    try {
      setMyRsvp(status);
      const { error } = await supabase.from('rsvps').upsert({
        event_id: eventId,
        user_id: user.id,
        status,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      loadEvent();
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar sua resposta.');
    }
  }

  async function handleDeleteEvent() {
    Alert.alert(
      'Cancelar Encontro',
      'Tem certeza que deseja cancelar este encontro? Todos os membros serão desmarcados.',
      [
        { text: 'Não', style: 'cancel' },
        {
          text: 'Sim, cancelar',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.from('events').delete().eq('id', eventId);
              navigation.goBack();
            } catch {
              Alert.alert('Erro', 'Não foi possível cancelar o encontro.');
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (!event) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Encontro não encontrado.
        </Text>
      </View>
    );
  }

  const goingMembers = rsvps.filter((r) => r.status === 'going');
  const maybeMembers = rsvps.filter((r) => r.status === 'maybe');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topInset, paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={clubColor}
            colors={[clubColor]}
          />
        }
      >
        {/* ── Card Principal do Encontro ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Tag do clube */}
          <View
            style={[
              styles.clubTag,
              {
                backgroundColor: `${clubColor}15`,
                borderColor: `${clubColor}40`,
              },
            ]}
          >
            <Text style={[styles.clubTagText, { color: clubColor }]}>
              {clubName.toUpperCase()}
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>
            {event.title}
          </Text>

          {/* Horário */}
          <View style={styles.detailRow}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <Ionicons name="calendar-outline" size={18} color={clubColor} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.detailLabel, { color: colors.textSecondary }]}
              >
                Data e horário
              </Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {format(
                  parseISO(event.date),
                  "EEEE, d 'de' MMMM 'de' yyyy 'às' HH:mm",
                  { locale: ptBR }
                )}
              </Text>
            </View>
          </View>

          {/* Local */}
          {event.location ? (
            <View style={styles.detailRow}>
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="location-outline"
                  size={18}
                  color={clubColor}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.detailLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Local do encontro
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {event.location}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Exportar para o calendário do celular */}
          <Pressable
            onPress={() => addEventToDeviceCalendar(event, clubName)}
            accessibilityRole="button"
            accessibilityLabel="Adicionar encontro ao calendário do celular"
            style={({ pressed }) => [
              styles.calendarBtn,
              { backgroundColor: clubColor, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Ionicons name="calendar-outline" size={20} color={readableOn(clubColor)} />
            <Text style={[styles.calendarBtnText, { color: readableOn(clubColor) }]}>
              Adicionar ao calendário
            </Text>
          </Pressable>

          {/* Anfitrião, pauta e ata */}
          {hostName ? (
            <View style={styles.detailRow}>
              <Ionicons name="home-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {t('club.event.host', { name: hostName })}
              </Text>
            </View>
          ) : null}
          {features.agenda ? (
          <>
          <Pressable
            onPress={() => navigation.navigate('EventAgenda', { eventId, clubId })}
            accessibilityRole="button"
            style={[styles.descBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }]}
          >
            <Ionicons name="list-outline" size={20} color={clubColor} />
            <Text style={[styles.detailValue, { color: colors.text, flex: 1 }]}>
              {agendaCount > 0 ? t('club.event.agendaN', { n: agendaCount }) : t('club.event.agenda')}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
          {hasMinutes || isAdmin ? (
            <Pressable
              onPress={() => navigation.navigate('EventMinutes', { eventId, clubId })}
              accessibilityRole="button"
              style={[styles.descBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }]}
            >
              <Ionicons name="document-text-outline" size={20} color={clubColor} />
              <Text style={[styles.detailValue, { color: colors.text, flex: 1 }]}>
                {hasMinutes ? t('club.event.minutes') : t('club.event.minutesCreate')}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          </>
          ) : null}

          {/* Pauta / Descrição */}
          {event.description ? (
            <View
              style={[
                styles.descBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[styles.detailLabel, { color: colors.textSecondary }]}
              >
                Pauta / Observações:
              </Text>
              <Text style={[styles.descText, { color: colors.text }]}>
                {event.description}
              </Text>
            </View>
          ) : null}

          {/* ── Seleção de Presença (RSVP) ── */}
          <View
            style={[
              styles.rsvpSection,
              { borderTopColor: colors.border },
            ]}
          >
            <Text style={[styles.rsvpTitle, { color: colors.text }]}>
              Você vai comparecer?
            </Text>

            <View style={styles.rsvpBtnRow}>
              <Pressable
                onPress={() => handleRsvp('going')}
                style={[
                  styles.rsvpOption,
                  myRsvp === 'going'
                    ? {
                        backgroundColor: colors.success,
                        borderColor: colors.success,
                      }
                    : {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={myRsvp === 'going' ? '#FFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.rsvpOptionText,
                    { color: myRsvp === 'going' ? '#FFF' : colors.text },
                  ]}
                >
                  Vou
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleRsvp('maybe')}
                style={[
                  styles.rsvpOption,
                  myRsvp === 'maybe'
                    ? {
                        backgroundColor: colors.accent,
                        borderColor: colors.accent,
                      }
                    : {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                ]}
              >
                <Ionicons
                  name="help-circle"
                  size={18}
                  color={myRsvp === 'maybe' ? colors.onAccent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.rsvpOptionText,
                    {
                      color: myRsvp === 'maybe' ? colors.onAccent : colors.text,
                    },
                  ]}
                >
                  Talvez
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleRsvp('not_going')}
                style={[
                  styles.rsvpOption,
                  myRsvp === 'not_going'
                    ? {
                        backgroundColor: colors.error,
                        borderColor: colors.error,
                      }
                    : {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                ]}
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={myRsvp === 'not_going' ? '#FFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.rsvpOptionText,
                    { color: myRsvp === 'not_going' ? '#FFF' : colors.text },
                  ]}
                >
                  Não vou
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* ── Lista de Confirmados ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            Confirmados ({goingMembers.length})
          </Text>

          {goingMembers.length > 0 ? (
            <View style={styles.membersList}>
              {goingMembers.map((m) => (
                <Pressable
                  key={m.user.id}
                  onPress={() =>
                    navigation.navigate('MemberProfile', {
                      clubId,
                      userId: m.user.id,
                    })
                  }
                  style={({ pressed }) => [
                    styles.memberTag,
                    { opacity: pressed ? 0.75 : 1 },
                  ]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver perfil de ${m.user.full_name || 'Membro'}`}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={colors.success}
                  />
                  <Text
                    style={[styles.memberTagName, { color: colors.text }]}
                  >
                    {m.user.full_name || 'Membro'}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={12}
                    color={colors.textDisabled}
                  />
                </Pressable>
              ))}
            </View>
          ) : (
            <Text
              style={[
                styles.emptyMembersText,
                { color: colors.textSecondary },
              ]}
            >
              Nenhum membro confirmou presença ainda. Seja o primeiro!
            </Text>
          )}

          {maybeMembers.length > 0 && (
            <View style={{ marginTop: Spacing.md }}>
              <Text
                style={[
                  styles.subHeading,
                  { color: colors.textSecondary },
                ]}
              >
                Talvez ({maybeMembers.length})
              </Text>
              <View style={styles.membersList}>
                {maybeMembers.map((m) => (
                  <Pressable
                    key={m.user.id}
                    onPress={() =>
                      navigation.navigate('MemberProfile', {
                        clubId,
                        userId: m.user.id,
                      })
                    }
                    style={({ pressed }) => [
                      styles.memberTag,
                      { opacity: pressed ? 0.75 : 1 },
                    ]}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver perfil de ${m.user.full_name || 'Membro'}`}
                  >
                    <Ionicons
                      name="help-circle"
                      size={14}
                      color={colors.accent}
                    />
                    <Text
                      style={[
                        styles.memberTagName,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {m.user.full_name || 'Membro'}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={12}
                      color={colors.textDisabled}
                    />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Se for Admin/Criador: Botão de Cancelar Encontro */}
        {isAdmin && (
          <Pressable
            onPress={handleDeleteEvent}
            style={({ pressed }) => [
              styles.deleteBtn,
              {
                borderColor: colors.error,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.error} />
            <Text style={[styles.deleteBtnText, { color: colors.error }]}>
              Cancelar este encontro
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  calendarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    borderRadius: Radius.full,
  },
  calendarBtnText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  clubTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  clubTagText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * 1.3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  detailValue: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'capitalize',
  },
  descBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 4,
    marginTop: Spacing.xs,
  },
  descText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.5,
  },
  rsvpSection: {
    paddingTop: Spacing.lg,
    marginTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.md,
  },
  rsvpTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textAlign: 'center',
  },
  rsvpBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  rsvpOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  rsvpOptionText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  sectionHeading: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  subHeading: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  membersList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  memberTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  memberTagName: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  emptyMembersText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  deleteBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, isFuture } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { AgendaStackParamList, ClubEvent, RsvpStatus } from '../../types';

interface AgendaEventItem extends ClubEvent {
  club_name: string;
  club_color: string;
  my_rsvp: RsvpStatus | null;
}

type Props = NativeStackScreenProps<AgendaStackParamList, 'AgendaList'>;

export default function AgendaListScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [events, setEvents] = useState<AgendaEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAgenda = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;
      if (!currentUserId) return;

      // 1. Busca todos os eventos dos clubes do usuário (graças à política RLS de events)
      const { data: eventsData, error } = await supabase
        .from('events')
        .select(`
          *,
          club:clubs (name, color),
          rsvps (status, user_id)
        `)
        .order('date', { ascending: tab === 'upcoming' });

      if (error) throw error;

      const formatted: AgendaEventItem[] = (eventsData || []).map((e: any) => {
        const myRsvpObj = e.rsvps?.find((r: any) => r.user_id === currentUserId);
        return {
          id: e.id,
          club_id: e.club_id,
          title: e.title,
          description: e.description,
          date: e.date,
          location: e.location,
          created_by: e.created_by,
          created_at: e.created_at,
          club_name: e.club?.name || 'Clube',
          club_color: e.club?.color || colors.accent,
          my_rsvp: (myRsvpObj?.status as RsvpStatus) ?? null,
        };
      });

      setEvents(formatted);
    } catch (err) {
      console.error('Erro ao carregar agenda:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, colors.accent]);

  useEffect(() => {
    loadAgenda();
  }, [loadAgenda]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAgenda();
  };

  const filteredEvents = events.filter((e) => {
    const isEventFuture = isFuture(parseISO(e.date));
    return tab === 'upcoming' ? isEventFuture : !isEventFuture;
  });

  const renderEmptyState = () => {
    if (loading) return null;

    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.emptyIconCircle,
            { backgroundColor: `${colors.accent}15` },
          ]}
        >
          <Ionicons
            name={tab === 'upcoming' ? 'calendar-outline' : 'time-outline'}
            size={36}
            color={colors.accent}
          />
        </View>

        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {tab === 'upcoming'
            ? 'Nenhum encontro agendado'
            : 'Nenhum encontro passado'}
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          {tab === 'upcoming'
            ? 'Quando um organizador marcar uma reunião em qualquer um dos seus clubes, ela aparecerá aqui.'
            : 'O histórico dos encontros já realizados ficará salvo aqui.'}
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredEvents}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>
              Sua Agenda
            </Text>

            {/* Abas de Filtro: Próximos vs Passados */}
            <View
              style={[
                styles.tabContainer,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Pressable
                onPress={() => setTab('upcoming')}
                style={[
                  styles.tabButton,
                  tab === 'upcoming' && {
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    {
                      color:
                        tab === 'upcoming'
                          ? colors.accent
                          : colors.textSecondary,
                      fontFamily:
                        tab === 'upcoming'
                          ? Typography.fontFamily.bodyBold
                          : Typography.fontFamily.bodyMedium,
                    },
                  ]}
                >
                  Próximos
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('past')}
                style={[
                  styles.tabButton,
                  tab === 'past' && {
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    {
                      color:
                        tab === 'past'
                          ? colors.accent
                          : colors.textSecondary,
                      fontFamily:
                        tab === 'past'
                          ? Typography.fontFamily.bodyBold
                          : Typography.fontFamily.bodyMedium,
                    },
                  ]}
                >
                  Passados
                </Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const parsedDate = parseISO(item.date);
          const dayNumber = format(parsedDate, 'dd');
          const monthStr = format(parsedDate, 'MMM', { locale: ptBR }).toUpperCase();
          const timeStr = format(parsedDate, 'HH:mm');

          return (
            <Pressable
              onPress={() =>
                navigation.navigate('EventDetail', {
                  eventId: item.id,
                  clubId: item.club_id,
                })
              }
              style={({ pressed }) => [
                styles.eventCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              {/* Bloco de Data Lateral */}
              <View
                style={[
                  styles.dateBlock,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.dayText, { color: item.club_color }]}>
                  {dayNumber}
                </Text>
                <Text
                  style={[styles.monthText, { color: colors.textSecondary }]}
                >
                  {monthStr}
                </Text>
                <Text
                  style={[styles.timeText, { color: colors.textSecondary }]}
                >
                  {timeStr}
                </Text>
              </View>

              {/* Informações Centrais do Encontro */}
              <View style={styles.eventDetails}>
                {/* Tag com cor do clube */}
                <View style={styles.clubRow}>
                  <View
                    style={[
                      styles.clubDot,
                      { backgroundColor: item.club_color },
                    ]}
                  />
                  <Text
                    style={[
                      styles.clubName,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {item.club_name}
                  </Text>
                </View>

                <Text
                  style={[styles.eventTitle, { color: colors.text }]}
                  numberOfLines={2}
                >
                  {item.title}
                </Text>

                {item.location && (
                  <View style={styles.locationRow}>
                    <Ionicons
                      name="location-outline"
                      size={12}
                      color={colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.locationText,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {item.location}
                    </Text>
                  </View>
                )}

                {/* Badge de RSVP */}
                <View style={styles.rsvpBadgeRow}>
                  {item.my_rsvp === 'going' && (
                    <View
                      style={[
                        styles.rsvpBadge,
                        { backgroundColor: `${colors.success}20` },
                      ]}
                    >
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={colors.success}
                      />
                      <Text
                        style={[styles.rsvpText, { color: colors.success }]}
                      >
                        Presença confirmada
                      </Text>
                    </View>
                  )}
                  {item.my_rsvp === 'maybe' && (
                    <View
                      style={[
                        styles.rsvpBadge,
                        { backgroundColor: `${colors.accent}20` },
                      ]}
                    >
                      <Ionicons
                        name="help"
                        size={12}
                        color={colors.accent}
                      />
                      <Text
                        style={[styles.rsvpText, { color: colors.accent }]}
                      >
                        Talvez
                      </Text>
                    </View>
                  )}
                  {!item.my_rsvp && (
                    <Text
                      style={[
                        styles.rsvpPendingText,
                        { color: colors.textDisabled },
                      ]}
                    >
                      Resposta pendente
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={renderEmptyState}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.md,
  },
  header: {
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonText: {
    fontSize: Typography.size.sm,
  },
  eventCard: {
    flexDirection: 'row',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  dateBlock: {
    width: 64,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
  },
  dayText: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * 1.1,
  },
  monthText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.5,
  },
  timeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.body,
    marginTop: 2,
  },
  eventDetails: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  clubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clubDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  clubName: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  eventTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
    lineHeight: Typography.size.md * 1.3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  rsvpBadgeRow: {
    marginTop: 4,
  },
  rsvpBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  rsvpText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  rsvpPendingText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.5,
    paddingHorizontal: Spacing.sm,
  },
});

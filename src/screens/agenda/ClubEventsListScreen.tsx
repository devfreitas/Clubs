import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, isFuture } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubEvent } from '../../types';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubEventsList'>;

export default function ClubEventsListScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [clubName, setClubName] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadClubEvents = useCallback(async () => {
    try {
      // 1. Clube
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color, created_by')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
      }

      // 2. Papel
      if (user) {
        const { data: member } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', user.id)
          .single();

        setIsAdmin(member?.role === 'admin' || club?.created_by === user.id);
      }

      // 3. Eventos
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('club_id', clubId)
        .order('date', { ascending: false });

      if (error) throw error;
      setEvents((data as ClubEvent[]) || []);
    } catch (err) {
      console.error('Erro ao carregar encontros do clube:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadClubEvents();
  }, [loadClubEvents]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadClubEvents();
    });
    return unsubscribe;
  }, [navigation, loadClubEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    loadClubEvents();
  };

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
            { backgroundColor: `${clubColor}15` },
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={36}
            color={clubColor}
          />
        </View>

        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          Nenhum encontro agendado
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Marque discussões regulares para debater capítulos e manter o ritmo do
          clube.
        </Text>

        {isAdmin && (
          <Button
            label="Agendar primeiro encontro"
            onPress={() => navigation.navigate('CreateEvent', { clubId })}
            leftIcon={<Ionicons name="add" size={18} color={colors.onAccent} />}
            style={{ width: '100%', marginTop: Spacing.sm }}
          />
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingTop: topInset, paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={clubColor}
            colors={[clubColor]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                {clubName}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                Encontros
              </Text>
            </View>

            {isAdmin && (
              <Pressable
                onPress={() => navigation.navigate('CreateEvent', { clubId })}
                style={({ pressed }) => [
                  styles.createBtn,
                  {
                    backgroundColor: clubColor,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={20} color={colors.onAccent} />
                <Text style={[styles.createBtnText, { color: colors.onAccent }]}>Agendar</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const parsed = parseISO(item.date);
          const isUpcoming = isFuture(parsed);

          return (
            <Pressable
              onPress={() =>
                navigation.navigate('EventDetail', {
                  eventId: item.id,
                  clubId,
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
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isUpcoming
                        ? `${colors.accent}18`
                        : `${colors.textDisabled}18`,
                      borderColor: isUpcoming ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      {
                        color: isUpcoming ? colors.accent : colors.textDisabled,
                      },
                    ]}
                  >
                    {isUpcoming ? 'PRÓXIMO' : 'REALIZADO'}
                  </Text>
                </View>
              </View>

              <Text
                style={[styles.eventTitle, { color: colors.text }]}
                numberOfLines={2}
              >
                {item.title}
              </Text>

              <View style={styles.infoRow}>
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={colors.accent}
                />
                <Text
                  style={[styles.infoText, { color: colors.textSecondary }]}
                >
                  {format(
                    parsed,
                    "EEEE, d 'de' MMMM 'às' HH:mm",
                    { locale: ptBR }
                  )}
                </Text>
              </View>

              {item.location && (
                <View style={styles.infoRow}>
                  <Ionicons
                    name="location-outline"
                    size={14}
                    color={colors.textSecondary}
                  />
                  <Text
                    style={[styles.infoText, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.location}
                  </Text>
                </View>
              )}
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
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  subtitle: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    justifyContent: 'center',
  },
  createBtnText: {
    fontFamily: Typography.fontFamily.bodySemiBold,
    fontSize: Typography.size.sm,
  },
  eventCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  eventTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.bodySemiBold,
    lineHeight: Typography.size.lg * 1.3,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  infoText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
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
    marginBottom: Spacing.md,
  },
});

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
import { format, parseISO, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubFeatures } from '../../hooks/useClubFeatures';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, Poll } from '../../types';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';

interface PollWithMeta extends Poll {
  votes_count: number;
}

type Props = NativeStackScreenProps<ClubsStackParamList, 'PollsList'>;

export default function PollsListScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { clubId } = route.params;
  const features = useClubFeatures(clubId);
  const { colors } = useTheme();
  const t = useT();
  const { user } = useAuthStore();

  const [polls, setPolls] = useState<PollWithMeta[]>([]);
  const [clubName, setClubName] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPolls = useCallback(async () => {
    try {
      // 1. Dados do clube
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color, created_by')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
      }

      // 2. Papel do usuário
      if (user) {
        const { data: member } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', user.id)
          .single();

        setIsAdmin(member?.role === 'admin' || club?.created_by === user.id);
      }

      // 3. Votações do clube com contagem de votos
      const { data, error } = await supabase
        .from('polls')
        .select(`
          *,
          poll_votes (user_id)
        `)
        .eq('club_id', clubId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formatted: PollWithMeta[] = (data || []).map((p: any) => ({
        id: p.id,
        club_id: p.club_id,
        question: p.question,
        closes_at: p.closes_at,
        created_by: p.created_by,
        created_at: p.created_at,
        is_closed: p.closes_at ? isPast(parseISO(p.closes_at)) : false,
        options: [],
        votes_count: p.poll_votes?.length || 0,
      }));

      setPolls(formatted);
    } catch (err) {
      console.error('Erro ao carregar votações:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadPolls();
  }, [loadPolls]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadPolls();
    });
    return unsubscribe;
  }, [navigation, loadPolls]);

  const onRefresh = () => {
    setRefreshing(true);
    loadPolls();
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
            name="stats-chart-outline"
            size={36}
            color={clubColor}
          />
        </View>

        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          Nenhuma votação realizada
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Votações ajudam o clube a decidir democraticamente qual será o
          próximo livro, filme ou tema de discussão.
        </Text>

        {isAdmin && (
          <Button
            label="Criar primeira votação"
            onPress={() => navigation.navigate('CreatePoll', { clubId })}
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
        data={polls}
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
          <>
          <View style={styles.header}>
            <View>
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                {clubName}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                Votações do Clube
              </Text>
            </View>

            {isAdmin && (
              <Pressable
                onPress={() => navigation.navigate('CreatePoll', { clubId })}
                style={({ pressed }) => [
                  styles.createBtn,
                  {
                    backgroundColor: clubColor,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={20} color={colors.onAccent} />
                <Text style={[styles.createBtnText, { color: colors.onAccent }]}>Criar</Text>
              </Pressable>
            )}
          </View>
          {features.cycles ? (
          <Pressable
            onPress={() => navigation.navigate('Suggestions', { clubId })}
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.sm,
              padding: Spacing.md,
              marginBottom: Spacing.md,
              borderRadius: Radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <Ionicons name="bulb-outline" size={20} color={clubColor} />
            <Text style={{ flex: 1, color: colors.text, fontFamily: Typography.fontFamily.bodyMedium, fontSize: Typography.size.md }}>
              {t('club.sug.shortcut')}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
          ) : null}
          </>
        }
        renderItem={({ item }) => {
          const isClosed = item.is_closed;

          return (
            <Pressable
              onPress={() =>
                navigation.navigate('PollDetail', {
                  pollId: item.id,
                  clubId,
                })
              }
              style={({ pressed }) => [
                styles.pollCard,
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
                      backgroundColor: isClosed
                        ? `${colors.textDisabled}18`
                        : `${colors.success}18`,
                      borderColor: isClosed ? colors.border : colors.success,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: isClosed ? colors.textDisabled : colors.success },
                    ]}
                  >
                    {isClosed ? 'ENCERRADA' : 'VOTAÇÃO ATIVA'}
                  </Text>
                </View>

                <Text
                  style={[styles.votesCount, { color: colors.textSecondary }]}
                >
                  {item.votes_count} {item.votes_count === 1 ? 'voto' : 'votos'}
                </Text>
              </View>

              <Text
                style={[styles.pollQuestion, { color: colors.text }]}
                numberOfLines={2}
              >
                {item.question}
              </Text>

              {item.closes_at && (
                <View style={styles.dateRow}>
                  <Ionicons
                    name="time-outline"
                    size={13}
                    color={colors.textSecondary}
                  />
                  <Text
                    style={[styles.dateText, { color: colors.textSecondary }]}
                  >
                    {isClosed
                      ? `Encerrou em ${format(
                          parseISO(item.closes_at),
                          "d 'de' MMM",
                          { locale: ptBR }
                        )}`
                      : `Encerra em ${format(
                          parseISO(item.closes_at),
                          "d 'de' MMMM",
                          { locale: ptBR }
                        )}`}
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
  pollCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  votesCount: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  pollQuestion: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.bodySemiBold,
    lineHeight: Typography.size.lg * 1.3,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dateText: {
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

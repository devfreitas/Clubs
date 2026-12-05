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
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, Poll, PollOption } from '../../types';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';

interface OptionWithVotes extends PollOption {
  voteCount: number;
  percentage: number;
}

function AnimatedProgressBar({
  percentage,
  color,
}: {
  percentage: number;
  color: string;
}) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: percentage,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, percentage]);

  const width = anim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.progressBar,
        {
          width,
          backgroundColor: color,
        },
      ]}
    />
  );
}

type Props = NativeStackScreenProps<ClubsStackParamList, 'PollDetail'>;

export default function PollDetailScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { pollId, clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [poll, setPoll] = useState<Poll | null>(null);
  const [options, setOptions] = useState<OptionWithVotes[]>([]);
  const [myVotedOptionId, setMyVotedOptionId] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [totalVotes, setTotalVotes] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadPollData = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      // 1. Dados da votação
      const { data: pollData, error: pollError } = await supabase
        .from('polls')
        .select('*')
        .eq('id', pollId)
        .single();

      if (pollError) throw pollError;
      setPoll(pollData);

      // 2. Opções da votação
      const { data: optionsData, error: optError } = await supabase
        .from('poll_options')
        .select('*')
        .eq('poll_id', pollId)
        .order('position', { ascending: true });

      if (optError) throw optError;

      // 3. Votos
      const { data: votesData, error: voteError } = await supabase
        .from('poll_votes')
        .select('*')
        .eq('poll_id', pollId);

      if (voteError) throw voteError;

      const votesList = votesData || [];
      const total = votesList.length;
      setTotalVotes(total);

      // Verifica meu próprio voto
      if (currentUserId) {
        const myVote = votesList.find((v: any) => v.user_id === currentUserId);
        if (myVote) {
          setMyVotedOptionId(myVote.option_id);
          setSelectedOptionId(myVote.option_id);
        }
      }

      // Calcula a contagem e porcentagem por opção
      const calculated: OptionWithVotes[] = (optionsData || []).map((opt: any) => {
        const count = votesList.filter(
          (v: any) => v.option_id === opt.id
        ).length;
        const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
        return {
          id: opt.id,
          text: opt.text,
          voteCount: count,
          percentage,
        };
      });

      setOptions(calculated);

      // 4. Verifica se o usuário atual é admin do clube
      if (currentUserId) {
        const { data: memberData } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', currentUserId)
          .single();

        setIsAdmin(memberData?.role === 'admin' || pollData.created_by === currentUserId);
      }
    } catch (err) {
      console.error('Erro ao carregar votação:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [pollId, clubId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/param change
    loadPollData();
  }, [loadPollData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadPollData();
  };

  async function handleCastVote() {
    if (!selectedOptionId || !user) return;
    setSubmittingVote(true);
    try {
      const { error } = await supabase.from('poll_votes').insert({
        poll_id: pollId,
        user_id: user.id,
        option_id: selectedOptionId,
      });

      if (error) throw error;
      setMyVotedOptionId(selectedOptionId);
      loadPollData();
    } catch (err: any) {
      Alert.alert('Erro', err.message || 'Não foi possível registrar seu voto.');
    } finally {
      setSubmittingVote(false);
    }
  }

  async function handleClosePoll() {
    Alert.alert(
      'Encerrar Votação',
      'Tem certeza que deseja encerrar esta votação agora? Novos votos não serão permitidos.',
      [
        { text: 'Não', style: 'cancel' },
        {
          text: 'Sim, encerrar',
          onPress: async () => {
            try {
              await supabase
                .from('polls')
                .update({ closes_at: new Date().toISOString() })
                .eq('id', pollId);
              loadPollData();
            } catch {
              Alert.alert('Erro', 'Não foi possível encerrar a votação.');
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

  if (!poll) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Votação não encontrada.
        </Text>
      </View>
    );
  }

  const isClosed = poll.closes_at ? isPast(parseISO(poll.closes_at)) : false;
  const hasUserVoted = !!myVotedOptionId;
  const showResults = hasUserVoted || isClosed;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topInset, paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        {/* ── Card da Pergunta ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Status Badge */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isClosed
                    ? `${colors.textDisabled}20`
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

            <Text style={[styles.votesCount, { color: colors.textSecondary }]}>
              {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'}
            </Text>
          </View>

          <Text style={[styles.questionText, { color: colors.text }]}>
            {poll.question}
          </Text>

          {poll.closes_at && (
            <View style={styles.deadlineRow}>
              <Ionicons
                name="time-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text
                style={[styles.deadlineText, { color: colors.textSecondary }]}
              >
                {isClosed
                  ? `Encerrada em ${format(
                      parseISO(poll.closes_at),
                      "d 'de' MMMM",
                      { locale: ptBR }
                    )}`
                  : `Encerra em ${format(
                      parseISO(poll.closes_at),
                      "d 'de' MMMM 'às' HH:mm",
                      { locale: ptBR }
                    )}`}
              </Text>
            </View>
          )}

          {/* ── Opções de Votação ── */}
          <View style={styles.optionsList}>
            {options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isMyVote = myVotedOptionId === opt.id;

              if (showResults) {
                // Modo Exibição de Resultados (com barras de porcentagem)
                return (
                  <View
                    key={opt.id}
                    style={[
                      styles.resultCard,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: isMyVote ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    {/* Barra de progresso animada */}
                    <AnimatedProgressBar
                      percentage={opt.percentage}
                      color={isMyVote ? `${colors.accent}30` : `${colors.border}`}
                    />

                    <View style={styles.resultContent}>
                      <View style={styles.resultTextRow}>
                        <Text
                          style={[
                            styles.resultOptionText,
                            {
                              color: colors.text,
                              fontFamily: isMyVote
                                ? Typography.fontFamily.bodyBold
                                : Typography.fontFamily.bodyMedium,
                            },
                          ]}
                        >
                          {opt.text}
                        </Text>

                        {isMyVote && (
                          <View
                            style={[
                              styles.myVoteBadge,
                              { backgroundColor: colors.accent },
                            ]}
                          >
                            <Text style={[styles.myVoteText, { color: colors.onAccent }]}>Seu voto</Text>
                          </View>
                        )}
                      </View>

                      <Text
                        style={[
                          styles.percentageText,
                          {
                            color: isMyVote
                              ? colors.accent
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {opt.percentage}% ({opt.voteCount})
                      </Text>
                    </View>
                  </View>
                );
              }

              // Modo Votação Interativa
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setSelectedOptionId(opt.id)}
                  style={({ pressed }) => [
                    styles.selectableOption,
                    {
                      backgroundColor: isSelected
                        ? `${colors.accent}15`
                        : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      {
                        borderColor: isSelected
                          ? colors.accent
                          : colors.textDisabled,
                      },
                    ]}
                  >
                    {isSelected && (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.accent },
                        ]}
                      />
                    )}
                  </View>

                  <Text
                    style={[
                      styles.selectableText,
                      {
                        color: colors.text,
                        fontFamily: isSelected
                          ? Typography.fontFamily.bodyBold
                          : Typography.fontFamily.bodyMedium,
                      },
                    ]}
                  >
                    {opt.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Botão de Enviar Voto */}
          {!showResults && !isClosed && (
            <Button
              label="Confirmar Voto"
              onPress={handleCastVote}
              loading={submittingVote}
              disabled={!selectedOptionId}
              style={styles.voteBtn}
            />
          )}

          {hasUserVoted && !isClosed && (
            <Text
              style={[styles.votedNote, { color: colors.textSecondary }]}
            >
              Seu voto foi registrado com sucesso.
            </Text>
          )}
        </View>

        {/* Se for Admin e estiver aberta: Encerrar Votação */}
        {isAdmin && !isClosed && (
          <Pressable
            onPress={handleClosePoll}
            style={({ pressed }) => [
              styles.adminActionBtn,
              {
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons
              name="stop-circle-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text
              style={[
                styles.adminActionText,
                { color: colors.textSecondary },
              ]}
            >
              Encerrar votação agora
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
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
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  questionText: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * 1.3,
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  deadlineText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  optionsList: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  selectableOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  selectableText: {
    fontSize: Typography.size.md,
    flex: 1,
  },
  resultCard: {
    position: 'relative',
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    padding: Spacing.lg,
  },
  progressBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  resultContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  resultTextRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  resultOptionText: {
    fontSize: Typography.size.md,
    flexShrink: 1,
  },
  myVoteBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  myVoteText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.bodyBold,
    textTransform: 'uppercase',
  },
  percentageText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  voteBtn: {
    marginTop: Spacing.sm,
  },
  votedNote: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  adminActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  adminActionText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
});

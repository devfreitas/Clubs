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
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { USER_PUBLIC_COLUMNS } from '../../lib/userColumns';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, User, ClubRole } from '../../types';
import Avatar from '../../components/ui/Avatar';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';

type Props = NativeStackScreenProps<ClubsStackParamList, 'MemberProfile'>;

type TabKey = 'encontros' | 'debates' | 'votacoes';

interface AttendedEventItem {
  id: string;
  title: string;
  date: string;
  location: string | null;
}

interface MemberMessageItem {
  id: string;
  content: string;
  created_at: string;
}

interface MemberVotedItem {
  pollId: string;
  question: string;
  optionText: string;
  votedAt: string;
}

export default function MemberProfileScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { clubId, userId } = route.params;
  const { colors } = useTheme();
  const { user: currentUser } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('encontros');

  // Dados do Membro e Clube
  const [memberUser, setMemberUser] = useState<User | null>(null);
  const [membershipRole, setMembershipRole] = useState<ClubRole>('member');
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [clubName, setClubName] = useState<string>('Clube');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isViewerAdmin, setIsViewerAdmin] = useState<boolean>(false);

  // Atividades do Membro no Clube
  const [attendedEvents, setAttendedEvents] = useState<AttendedEventItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<MemberMessageItem[]>([]);
  const [votedPolls, setVotedPolls] = useState<MemberVotedItem[]>([]);

  const isMe = currentUser?.id === userId;

  const loadMemberData = useCallback(async () => {
    try {
      // 1. Dados do clube
      const { data: clubData } = await supabase
        .from('clubs')
        .select('id, name, color, created_by')
        .eq('id', clubId)
        .single();

      if (clubData) {
        setClubName(clubData.name);
        if (clubData.color) setClubColor(clubData.color);
      }

      // 2. Dados do perfil do usuário
      const { data: userData } = await supabase
        .from('users')
        .select(USER_PUBLIC_COLUMNS)
        .eq('id', userId)
        .single();

      if (userData) {
        setMemberUser(userData as User);
      }

      // 3. Filiação do membro no clube
      const { data: memberData } = await supabase
        .from('club_members')
        .select('role, joined_at')
        .eq('club_id', clubId)
        .eq('user_id', userId)
        .single();

      if (memberData) {
        setMembershipRole(memberData.role as ClubRole);
        setJoinedAt(memberData.joined_at);
      }

      // 4. Checa se quem está visualizando é admin do clube
      if (currentUser) {
        const { data: myMemberData } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', currentUser.id)
          .single();

        setIsViewerAdmin(
          myMemberData?.role === 'admin' || clubData?.created_by === currentUser.id
        );
      }

      // 5. Encontros do clube em que o membro esteve presente
      const { data: clubEvents } = await supabase
        .from('events')
        .select('id, title, date, location')
        .eq('club_id', clubId)
        .order('date', { ascending: false });

      if (clubEvents && clubEvents.length > 0) {
        const eventIds = clubEvents.map((e) => e.id);
        const { data: rsvps } = await supabase
          .from('rsvps')
          .select('event_id, status')
          .eq('user_id', userId)
          .eq('status', 'going')
          .in('event_id', eventIds);

        const attendedEventIds = new Set((rsvps || []).map((r) => r.event_id));
        const filteredAttended = clubEvents.filter((e) => attendedEventIds.has(e.id));
        setAttendedEvents(filteredAttended);
      } else {
        setAttendedEvents([]);
      }

      // 6. Últimas mensagens enviadas no chat deste clube
      const { data: messagesData } = await supabase
        .from('messages')
        .select('id, content, created_at')
        .eq('club_id', clubId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (messagesData) {
        setRecentMessages(messagesData);
      }

      // 7. Enquetes e votos deste membro no clube
      const { data: clubPolls } = await supabase
        .from('polls')
        .select('id, question')
        .eq('club_id', clubId);

      if (clubPolls && clubPolls.length > 0) {
        const pollIds = clubPolls.map((p) => p.id);
        const { data: votes } = await supabase
          .from('poll_votes')
          .select('poll_id, option_id, created_at')
          .eq('user_id', userId)
          .in('poll_id', pollIds)
          .order('created_at', { ascending: false });

        if (votes && votes.length > 0) {
          const optionIds = votes.map((v) => v.option_id);
          const { data: options } = await supabase
            .from('poll_options')
            .select('id, text')
            .in('id', optionIds);

          const optionMap = new Map((options || []).map((o) => [o.id, o.text]));
          const pollMap = new Map(clubPolls.map((p) => [p.id, p.question]));

          const formattedVotes: MemberVotedItem[] = votes.map((v) => ({
            pollId: v.poll_id,
            question: pollMap.get(v.poll_id) || 'Enquete do clube',
            optionText: optionMap.get(v.option_id) || 'Opção selecionada',
            votedAt: v.created_at,
          }));

          setVotedPolls(formattedVotes);
        } else {
          setVotedPolls([]);
        }
      } else {
        setVotedPolls([]);
      }
    } catch (err) {
      console.error('Erro ao carregar dados do membro:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, userId, currentUser]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadMemberData();
  }, [loadMemberData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadMemberData();
  };

  function handleAdminAction() {
    if (!isViewerAdmin || isMe) return;

    const memberName = memberUser?.full_name || 'este membro';
    const isTargetAdmin = membershipRole === 'admin';

    Alert.alert(
      'Gerenciar Participação',
      `O que deseja definir para ${memberName} em ${clubName}?`,
      [
        {
          text: isTargetAdmin ? 'Tornar Membro Comum' : 'Promover a Organizador',
          onPress: async () => {
            try {
              const newRole: ClubRole = isTargetAdmin ? 'member' : 'admin';
              const { error } = await supabase
                .from('club_members')
                .update({ role: newRole })
                .eq('club_id', clubId)
                .eq('user_id', userId);

              if (error) throw error;
              setMembershipRole(newRole);
              Alert.alert('Sucesso', `${memberName} agora é ${newRole === 'admin' ? 'organizador' : 'membro'}.`);
            } catch {
              Alert.alert('Erro', 'Não foi possível alterar o cargo.');
            }
          },
        },
        {
          text: 'Remover do Clube',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirmar Remoção',
              `Tem certeza de que deseja remover ${memberName} deste clube? A pessoa deixará de ter acesso aos encontros e debates.`,
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Sim, remover',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      const { error } = await supabase
                        .from('club_members')
                        .delete()
                        .eq('club_id', clubId)
                        .eq('user_id', userId);

                      if (error) throw error;
                      Alert.alert('Removido', `${memberName} foi removido do clube.`);
                      navigation.goBack();
                    } catch {
                      Alert.alert('Erro', 'Não foi possível remover o membro.');
                    }
                  },
                },
              ]
            );
          },
        },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  }

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={clubColor} />
      </View>
    );
  }

  const memberName = memberUser?.full_name || 'Membro do Clube';
  const formattedJoined = joinedAt
    ? format(parseISO(joinedAt), "MMMM 'de' yyyy", { locale: ptBR })
    : null;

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
        {/* ── Contexto do Clube no Topo ── */}
        <View style={styles.clubContextRow}>
          <View
            style={[
              styles.clubContextBadge,
              { backgroundColor: `${clubColor}18`, borderColor: `${clubColor}35` },
            ]}
          >
            <Ionicons name="people" size={12} color={clubColor} />
            <Text style={[styles.clubContextText, { color: clubColor }]}>
              {clubName.toUpperCase()}
            </Text>
          </View>

          {isViewerAdmin && !isMe && (
            <Pressable
              onPress={handleAdminAction}
              style={({ pressed }) => [
                styles.adminActionBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
              hitSlop={8}
            >
              <Ionicons name="settings-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.adminActionText, { color: colors.textSecondary }]}>
                Gerenciar
              </Text>
            </Pressable>
          )}
        </View>

        {/* ── Cartão de Identidade do Membro ── */}
        <View
          style={[
            styles.identityCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {memberUser?.background_url ? (
            <View style={styles.memberBg}>
              <Image
                source={{ uri: memberUser.background_url }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            </View>
          ) : null}

          <View style={styles.identityHeader}>
            <Avatar
              uri={memberUser?.avatar_url}
              name={memberUser?.full_name}
              size={68}
              color={clubColor}
              borderWidth={2}
            />

            <View style={styles.identityInfo}>
              <View style={styles.nameBadgeRow}>
                <Text
                  style={[styles.memberName, { color: colors.text }]}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {memberName}
                </Text>
              </View>

              <View style={styles.badgesRow}>
                <View
                  style={[
                    styles.roleBadge,
                    membershipRole === 'admin'
                      ? {
                          backgroundColor: `${colors.accent}18`,
                          borderColor: `${colors.accent}40`,
                        }
                      : {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                  ]}
                >
                  <Ionicons
                    name={membershipRole === 'admin' ? 'shield-checkmark' : 'person-outline'}
                    size={12}
                    color={membershipRole === 'admin' ? colors.accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.roleText,
                      {
                        color:
                          membershipRole === 'admin'
                            ? colors.accent
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {membershipRole === 'admin' ? 'Organizador' : 'Membro'}
                  </Text>
                </View>

                {isMe && (
                  <View
                    style={[
                      styles.meBadge,
                      { backgroundColor: `${clubColor}25`, borderColor: clubColor },
                    ]}
                  >
                    <Text style={[styles.meBadgeText, { color: clubColor }]}>Você</Text>
                  </View>
                )}
              </View>

              {formattedJoined && (
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    No clube desde {formattedJoined}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Bio / Apresentação do Membro */}
          {memberUser?.bio ? (
            <View
              style={[
                styles.bioContainer,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.bioQuoteIcon, { color: clubColor }]}>“</Text>
              <Text style={[styles.bioText, { color: colors.text }]}>
                {memberUser.bio}
              </Text>
            </View>
          ) : isMe ? (
            <Pressable
              onPress={() =>
                navigation
                  .getParent()
                  ?.getParent()
                  ?.navigate('Profile', { screen: 'EditProfile' })
              }
              style={[
                styles.emptyBioPrompt,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Ionicons name="create-outline" size={14} color={colors.accent} />
              <Text style={[styles.emptyBioPromptText, { color: colors.textSecondary }]}>
                Adicione sua biografia e seus interesses em Editar perfil.
              </Text>
            </Pressable>
          ) : null}

          {/* Interesses em clubes */}
          {memberUser?.club_interests && memberUser.club_interests.length > 0 && (
            <View style={styles.genresRow}>
              {memberUser.club_interests.map((interest) => (
                <View
                  key={interest}
                  style={[
                    styles.genreTag,
                    { backgroundColor: `${clubColor}15`, borderColor: `${clubColor}30` },
                  ]}
                >
                  <Text style={[styles.genreText, { color: clubColor }]}>
                    {interest}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Tags de Gêneros / Assuntos favoritos */}
          {memberUser?.favorite_genres && memberUser.favorite_genres.length > 0 && (
            <View style={styles.genresRow}>
              {memberUser.favorite_genres.map((genre, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.genreTag,
                    { backgroundColor: `${clubColor}15`, borderColor: `${clubColor}30` },
                  ]}
                >
                  <Text style={[styles.genreText, { color: clubColor }]}>
                    {genre}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* ── Métricas de Participação no Clube ── */}
          <View
            style={[
              styles.metricsRow,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <View style={styles.metricItem}>
              <Text style={[styles.metricNumber, { color: clubColor }]}>
                {attendedEvents.length}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                {attendedEvents.length === 1 ? 'Encontro' : 'Encontros'}
              </Text>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

            <View style={styles.metricItem}>
              <Text style={[styles.metricNumber, { color: colors.accent }]}>
                {recentMessages.length}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                {recentMessages.length === 1 ? 'Reflexão' : 'Reflexões'}
              </Text>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

            <View style={styles.metricItem}>
              <Text style={[styles.metricNumber, { color: colors.text }]}>
                {votedPolls.length}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                {votedPolls.length === 1 ? 'Votação' : 'Votações'}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Seletor de Abas de Atividades no Clube ── */}
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => setActiveTab('encontros')}
            style={({ pressed }) => [
              styles.tabBtn,
              activeTab === 'encontros'
                ? [
                    styles.tabBtnActive,
                    { backgroundColor: clubColor, borderColor: clubColor },
                  ]
                : [
                    styles.tabBtnInactive,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ],
            ]}
            hitSlop={6}
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={activeTab === 'encontros' ? colors.onAccent : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabBtnText,
                {
                  color:
                    activeTab === 'encontros' ? colors.onAccent : colors.textSecondary,
                },
              ]}
            >
              Encontros ({attendedEvents.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('debates')}
            style={({ pressed }) => [
              styles.tabBtn,
              activeTab === 'debates'
                ? [
                    styles.tabBtnActive,
                    { backgroundColor: clubColor, borderColor: clubColor },
                  ]
                : [
                    styles.tabBtnInactive,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ],
            ]}
            hitSlop={6}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={14}
              color={activeTab === 'debates' ? colors.onAccent : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabBtnText,
                {
                  color:
                    activeTab === 'debates' ? colors.onAccent : colors.textSecondary,
                },
              ]}
            >
              Debates ({recentMessages.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('votacoes')}
            style={({ pressed }) => [
              styles.tabBtn,
              activeTab === 'votacoes'
                ? [
                    styles.tabBtnActive,
                    { backgroundColor: clubColor, borderColor: clubColor },
                  ]
                : [
                    styles.tabBtnInactive,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ],
            ]}
            hitSlop={6}
          >
            <Ionicons
              name="stats-chart-outline"
              size={14}
              color={activeTab === 'votacoes' ? colors.onAccent : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabBtnText,
                {
                  color:
                    activeTab === 'votacoes' ? colors.onAccent : colors.textSecondary,
                },
              ]}
            >
              Votos ({votedPolls.length})
            </Text>
          </Pressable>
        </View>

        {/* ── Conteúdo da Aba Ativa ── */}
        <View style={styles.tabContentArea}>
          {/* ABA 1: Encontros Participados */}
          {activeTab === 'encontros' && (
            <View style={styles.sectionStack}>
              {attendedEvents.length > 0 ? (
                attendedEvents.map((ev) => (
                  <Pressable
                    key={ev.id}
                    onPress={() =>
                      navigation.navigate('EventDetail', {
                        eventId: ev.id,
                        clubId,
                      })
                    }
                    style={({ pressed }) => [
                      styles.activityCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View style={styles.activityCardHeader}>
                      <View style={styles.badgePresence}>
                        <Ionicons name="checkmark-circle" size={13} color={colors.success} />
                        <Text style={[styles.badgePresenceText, { color: colors.success }]}>
                          Presença Confirmada
                        </Text>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.textDisabled}
                      />
                    </View>

                    <Text
                      style={[styles.activityTitle, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {ev.title}
                    </Text>

                    <View style={styles.activityMetaRow}>
                      <Ionicons name="time-outline" size={13} color={colors.accent} />
                      <Text style={[styles.activityMetaText, { color: colors.textSecondary }]}>
                        {format(parseISO(ev.date), "EEEE, d 'de' MMMM 'às' HH:mm", {
                          locale: ptBR,
                        })}
                      </Text>
                    </View>

                    {ev.location && (
                      <View style={styles.activityMetaRow}>
                        <Ionicons name="location-outline" size={13} color={colors.accent} />
                        <Text
                          style={[styles.activityMetaText, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {ev.location}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                ))
              ) : (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="calendar-clear-outline"
                    size={28}
                    color={colors.textDisabled}
                  />
                  <Text style={[styles.emptyBoxTitle, { color: colors.text }]}>
                    Nenhum encontro marcado
                  </Text>
                  <Text style={[styles.emptyBoxDesc, { color: colors.textSecondary }]}>
                    {isMe
                      ? 'Você ainda não confirmou presença em encontros deste clube.'
                      : `${memberName} ainda não participou de encontros neste clube.`}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* ABA 2: Debates e Últimas Mensagens */}
          {activeTab === 'debates' && (
            <View style={styles.sectionStack}>
              {recentMessages.length > 0 ? (
                recentMessages.map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.activityCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.activityCardHeader}>
                      <View style={styles.messageBubbleIconRow}>
                        <Ionicons name="chatbubble" size={12} color={clubColor} />
                        <Text style={[styles.messageBubbleDate, { color: colors.textSecondary }]}>
                          {format(parseISO(msg.created_at), "d 'de' MMM 'às' HH:mm", {
                            locale: ptBR,
                          })}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.messageContentText, { color: colors.text }]}>
                      {`“${msg.content}”`}
                    </Text>
                  </View>
                ))
              ) : (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="chatbubbles-outline"
                    size={28}
                    color={colors.textDisabled}
                  />
                  <Text style={[styles.emptyBoxTitle, { color: colors.text }]}>
                    Nenhuma reflexão registrada
                  </Text>
                  <Text style={[styles.emptyBoxDesc, { color: colors.textSecondary }]}>
                    {isMe
                      ? 'Você ainda não enviou mensagens no chat do clube.'
                      : `${memberName} ainda não enviou comentários nas discussões do clube.`}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* ABA 3: Votos e Escolhas */}
          {activeTab === 'votacoes' && (
            <View style={styles.sectionStack}>
              {votedPolls.length > 0 ? (
                votedPolls.map((vote, idx) => (
                  <Pressable
                    key={`${vote.pollId}-${idx}`}
                    onPress={() =>
                      navigation.navigate('PollDetail', {
                        pollId: vote.pollId,
                        clubId,
                      })
                    }
                    style={({ pressed }) => [
                      styles.activityCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View style={styles.activityCardHeader}>
                      <View style={styles.badgePresence}>
                        <Ionicons name="checkbox-outline" size={13} color={colors.accent} />
                        <Text style={[styles.badgePresenceText, { color: colors.accent }]}>
                          Opção Votada
                        </Text>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.textDisabled}
                      />
                    </View>

                    <Text
                      style={[styles.pollQuestionTitle, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {vote.question}
                    </Text>

                    <View
                      style={[
                        styles.votedChoiceBox,
                        {
                          backgroundColor: `${colors.accent}12`,
                          borderColor: `${colors.accent}30`,
                        },
                      ]}
                    >
                      <Ionicons name="radio-button-on" size={14} color={colors.accent} />
                      <Text
                        style={[styles.votedChoiceText, { color: colors.text }]}
                        numberOfLines={2}
                      >
                        {vote.optionText}
                      </Text>
                    </View>
                  </Pressable>
                ))
              ) : (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="stats-chart-outline"
                    size={28}
                    color={colors.textDisabled}
                  />
                  <Text style={[styles.emptyBoxTitle, { color: colors.text }]}>
                    Nenhuma votação
                  </Text>
                  <Text style={[styles.emptyBoxDesc, { color: colors.textSecondary }]}>
                    {isMe
                      ? 'Você ainda não participou das enquetes de escolha deste clube.'
                      : `${memberName} ainda não registrou votos em enquetes deste clube.`}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* ── Botão de Ação Rápida no Rodapé ── */}
        <Pressable
          onPress={() => navigation.navigate('ClubChat', { clubId })}
          style={({ pressed }) => [
            styles.chatCtaBtn,
            {
              backgroundColor: clubColor,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
          hitSlop={8}
        >
          <Ionicons name="chatbubbles" size={18} color={colors.onAccent} />
          <Text style={[styles.chatCtaText, { color: colors.onAccent }]}>
            Abrir Chat do Clube
          </Text>
        </Pressable>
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
  },
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.xl,
  },
  clubContextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clubContextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  clubContextText: {
    fontSize: 10,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  adminActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  adminActionText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  identityCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
    overflow: 'hidden',
  },
  memberBg: {
    height: 96,
    marginHorizontal: -Spacing.xl,
    marginTop: -Spacing.xl,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  identityInfo: {
    flex: 1,
    gap: 5,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  memberName: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.xl * 1.25,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  roleText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  meBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  meBadgeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  metaText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  bioContainer: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    position: 'relative',
    paddingLeft: Spacing.lg,
  },
  bioQuoteIcon: {
    position: 'absolute',
    top: 2,
    left: 6,
    fontSize: 20,
    fontFamily: Typography.fontFamily.displayRegular,
    opacity: 0.6,
  },
  bioText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.displayRegular,
    fontStyle: 'italic',
    lineHeight: Typography.size.sm * 1.5,
  },
  emptyBioPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  emptyBioPromptText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    flex: 1,
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  genreTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  genreText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  metricItem: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  metricNumber: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  metricLabel: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.body,
  },
  metricDivider: {
    width: 1,
    height: 28,
  },
  tabBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    minHeight: 44,
  },
  tabBtnActive: {
    borderWidth: 1,
  },
  tabBtnInactive: {
    borderWidth: 1,
  },
  tabBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  tabContentArea: {
    gap: Spacing.md,
  },
  sectionStack: {
    gap: Spacing.md,
  },
  activityCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  activityCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePresence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  badgePresenceText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  activityTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.md * 1.3,
  },
  activityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activityMetaText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  messageBubbleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  messageBubbleDate: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  messageContentText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.45,
    fontStyle: 'italic',
  },
  pollQuestionTitle: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.sm * 1.35,
  },
  votedChoiceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  votedChoiceText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
    flex: 1,
  },
  emptyBox: {
    padding: Spacing['2xl'],
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  emptyBoxTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.display,
    marginTop: Spacing.xs,
  },
  emptyBoxDesc: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.xs * 1.4,
  },
  chatCtaBtn: {
    minHeight: 52,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.sm,
  },
  chatCtaText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyBold,
  },
});

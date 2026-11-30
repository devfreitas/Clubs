import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Alert,
  TextInput,
  Image,
  Platform,
  UIManager,
  LayoutAnimation,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { readableOn } from '../../lib/colorUtils';
import type {
  ClubsStackParamList,
  ClubWithMeta,
  ClubEvent,
  RsvpStatus,
  Poll,
  User,
} from '../../types';
import Avatar from '../../components/ui/Avatar';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function formatSafeEventDate(dateString: string): string {
  try {
    const parsed = parseISO(dateString);
    if (isNaN(parsed.getTime())) return dateString;
    return format(parsed, "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR });
  } catch {
    return dateString;
  }
}

function getEventCountdown(dateString: string): string | null {
  try {
    const eventTime = parseISO(dateString).getTime();
    if (isNaN(eventTime)) return null;
    const eventDate = new Date(eventTime);
    eventDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return 'É hoje!';
    if (diffDays === 1) return 'Amanhã';
    if (diffDays > 1 && diffDays <= 7) return `Em ${diffDays} dias`;
    return null;
  } catch {
    return null;
  }
}

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubHub'>;

export default function ClubHubScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [club, setClub] = useState<ClubWithMeta | null>(null);
  const [memberPreview, setMemberPreview] = useState<
    { user_id: string; role: string; user?: User }[]
  >([]);
  const [lastMessage, setLastMessage] = useState<{ author: string; content: string } | null>(null);
  const [nextEvent, setNextEvent] = useState<ClubEvent | null>(null);
  const [myRsvp, setMyRsvp] = useState<RsvpStatus | null>(null);
  const [activePoll, setActivePoll] = useState<Poll | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Timer para evitar vazamento de memória do feedback de cópia
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  // Edição rápida do material atual
  const [isEditingMaterial, setIsEditingMaterial] = useState(false);
  const [materialInput, setMaterialInput] = useState('');
  const [savingMaterial, setSavingMaterial] = useState(false);

  const loadClubData = useCallback(async () => {
    try {
      setLoadError(null);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      // 1. Dados do clube e membros
      const { data: clubData, error: clubError } = await supabase
        .from('clubs')
        .select(`
          *,
          club_members (role, user_id, user:users (id, full_name, avatar_url)),
          member_count:club_members(count)
        `)
        .eq('id', clubId)
        .single();

      if (clubError) throw clubError;

      const myMembership = clubData.club_members?.find(
        (m: any) => m.user_id === currentUserId
      );

      const formattedClub: ClubWithMeta = {
        id: clubData.id,
        name: clubData.name,
        description: clubData.description,
        type: clubData.type || 'Livre',
        cover_url: clubData.cover_url,
        color: clubData.color || colors.accent,
        invite_code: clubData.invite_code,
        created_by: clubData.created_by,
        created_at: clubData.created_at,
        current_material: clubData.current_material,
        member_count:
          clubData.member_count?.[0]?.count ??
          clubData.club_members?.length ??
          1,
        my_role: myMembership?.role ?? 'member',
      };
      setClub(formattedClub);
      setMemberPreview(
        // organizadores primeiro, depois o resto
        [...(clubData.club_members ?? [])].sort((a: any, b: any) =>
          a.role === b.role ? 0 : a.role === 'admin' ? -1 : 1
        )
      );
      setMaterialInput(clubData.current_material || '');

      // 2. Próximo evento futuro
      const { data: eventsData } = await supabase
        .from('events')
        .select('*')
        .eq('club_id', clubId)
        .gte('date', new Date().toISOString())
        .order('date', { ascending: true })
        .limit(1);

      if (eventsData && eventsData.length > 0) {
        const evt = eventsData[0];
        setNextEvent(evt);

        // Busca meu RSVP do evento
        if (currentUserId) {
          const { data: rsvpData } = await supabase
            .from('rsvps')
            .select('status')
            .eq('event_id', evt.id)
            .eq('user_id', currentUserId)
            .maybeSingle();

          setMyRsvp((rsvpData?.status as RsvpStatus) ?? null);
        }
      } else {
        setNextEvent(null);
        setMyRsvp(null);
      }

      // 2b. Última mensagem do chat (prévia no cartão de chat)
      const { data: lastMsg } = await supabase
        .from('messages')
        .select('content, author:users (full_name, nickname)')
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (lastMsg && lastMsg.length > 0) {
        const m: any = lastMsg[0];
        const a = Array.isArray(m.author) ? m.author[0] : m.author;
        setLastMessage({
          author: (a?.nickname?.trim() || a?.full_name || 'Membro').split(' ')[0],
          content: m.content,
        });
      } else {
        setLastMessage(null);
      }

      // 3. Votação ativa
      const { data: pollsData } = await supabase
        .from('polls')
        .select('*')
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (pollsData && pollsData.length > 0) {
        setActivePoll(pollsData[0]);
      } else {
        setActivePoll(null);
      }
    } catch (err: any) {
      console.error('Erro ao carregar dados do hub:', err);
      setLoadError(err?.message || 'Falha ao carregar as informações do clube.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, colors.accent]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadClubData();
  }, [loadClubData]);

  // Recarrega sempre que volta da tela de configurações ou edição
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadClubData();
    });
    return unsubscribe;
  }, [navigation, loadClubData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadClubData();
  };

  async function handleCopyInviteCode() {
    if (!club?.invite_code) return;
    await Clipboard.setStringAsync(club.invite_code);
    setCopiedCode(true);
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = setTimeout(() => setCopiedCode(false), 2500);
  }

  async function handleRsvp(status: RsvpStatus) {
    if (!nextEvent || !user || rsvpLoading) return;
    try {
      setRsvpLoading(true);
      setMyRsvp(status);
      const { error } = await supabase.from('rsvps').upsert({
        event_id: nextEvent.id,
        user_id: user.id,
        status,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    } catch {
      Alert.alert('Erro', 'Não foi possível confirmar presença.');
      loadClubData();
    } finally {
      setRsvpLoading(false);
    }
  }

  function toggleEditingMaterial(open: boolean) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEditingMaterial(open);
    if (!open) {
      setMaterialInput(club?.current_material || '');
    }
  }

  async function handleSaveMaterial() {
    setSavingMaterial(true);
    try {
      const clean = materialInput.trim().slice(0, 120);
      const { error } = await supabase
        .from('clubs')
        .update({ current_material: clean || null })
        .eq('id', clubId);

      if (error) throw error;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setClub((prev) => (prev ? { ...prev, current_material: clean || null } : null));
      setIsEditingMaterial(false);
    } catch {
      Alert.alert('Erro', 'Não foi possível atualizar o material do clube.');
    } finally {
      setSavingMaterial(false);
    }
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

  if (!club) {
    if (loadError) {
      return (
        <View
          style={[
            styles.centerContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={48}
            color={colors.textSecondary}
            style={{ marginBottom: Spacing.sm }}
          />
          <Text style={[styles.errorTitle, { color: colors.text }]}>
            Falha na conexão
          </Text>
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>
            Não foi possível carregar os dados do clube. Verifique sua conexão e tente novamente.
          </Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              loadClubData();
            }}
            style={[styles.retryBtn, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
            accessibilityLabel="Tentar carregar os dados novamente"
          >
            <Text style={[styles.retryBtnText, { color: colors.onAccent }]}>Tentar novamente</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={colors.textSecondary}
          style={{ marginBottom: Spacing.sm }}
        />
        <Text style={[styles.errorTitle, { color: colors.text }]}>
          Clube não encontrado
        </Text>
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Este clube não existe ou seu acesso foi revogado.
        </Text>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[
            styles.retryBtn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Voltar para a lista de clubes"
        >
          <Text style={[styles.retryBtnText, { color: colors.onAccent }, { color: colors.text }]}>
            Voltar
          </Text>
        </Pressable>
      </View>
    );
  }

  const clubColor = club.color || colors.accent;
  const isAdmin = club.my_role === 'admin';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={clubColor}
            colors={[clubColor]}
          />
        }
      >
        {/* ── Banner Superior do Clube ── */}
        <View
          style={[
            styles.bannerCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Top strip com cor personalizada */}
          {club.cover_url ? (
            <Image
              source={{ uri: club.cover_url }}
              style={styles.bannerCover}
              resizeMode="cover"
            />
          ) : null}
          <View
            style={[styles.bannerHeaderColor, { backgroundColor: clubColor }]}
          />

          <View style={styles.bannerContent}>
            <View style={styles.badgeRow}>
              <View style={styles.badgeGroup}>
                <View
                  style={[
                    styles.typeBadge,
                    {
                      backgroundColor: `${clubColor}20`,
                      borderColor: `${clubColor}50`,
                    },
                  ]}
                >
                  <Text style={[styles.typeText, { color: clubColor }]}>
                    {club.type.toUpperCase()}
                  </Text>
                </View>

                {isAdmin && (
                  <View
                    style={[
                      styles.adminBadge,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="shield-checkmark" size={12} color={clubColor} />
                    <Text style={[styles.adminText, { color: clubColor }]}>
                      Organizador
                    </Text>
                  </View>
                )}
              </View>

              {/* Botão de Configurações do Clube */}
              <Pressable
                onPress={() =>
                  navigation.navigate('EditClub', { clubId: club.id })
                }
                style={({ pressed }) => [
                  styles.settingsBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
                hitSlop={8}
                accessibilityLabel="Configurações do clube"
              >
                <Ionicons
                  name="settings-outline"
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            <Text
              style={[styles.clubName, { color: colors.text }]}
              numberOfLines={3}
              ellipsizeMode="tail"
            >
              {club.name}
            </Text>

            {club.description ? (
              <Text
                style={[styles.clubDescription, { color: colors.textSecondary }]}
                numberOfLines={4}
                ellipsizeMode="tail"
              >
                {club.description}
              </Text>
            ) : null}

            {/* Ações de convite e membros */}
            <View style={styles.inviteRow}>
              <Pressable
                onPress={handleCopyInviteCode}
                style={({ pressed }) => [
                  styles.inviteCodeBadge,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={copiedCode ? 'checkmark' : 'key-outline'}
                  size={14}
                  color={copiedCode ? colors.success : colors.accent}
                />
                <Text
                  style={[
                    styles.inviteCodeText,
                    {
                      color: copiedCode ? colors.success : colors.text,
                    },
                  ]}
                >
                  {copiedCode ? 'Copiado!' : `Código: ${club.invite_code}`}
                </Text>
              </Pressable>

            </View>
          </View>
        </View>

        {/* ── Chat do clube: entrada principal ── */}
        <Pressable
          onPress={() => navigation.navigate('ClubChat', { clubId: club.id })}
          accessibilityRole="button"
          accessibilityLabel="Abrir o chat do clube"
          style={({ pressed }) => [
            styles.chatCard,
            { backgroundColor: clubColor, opacity: pressed ? 0.92 : 1 },
          ]}
        >
          <View
            style={[
              styles.chatCardIcon,
              { backgroundColor: `${readableOn(clubColor)}22` },
            ]}
          >
            <Ionicons name="chatbubbles" size={28} color={readableOn(clubColor)} />
          </View>
          <View style={styles.chatCardText}>
            <Text style={[styles.chatCardTitle, { color: readableOn(clubColor) }]}>
              Chat do clube
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.chatCardSub, { color: readableOn(clubColor) }]}
            >
              {lastMessage
                ? `${lastMessage.author}: ${lastMessage.content}`
                : 'Comece a conversa com o grupo'}
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={22} color={readableOn(clubColor)} />
        </Pressable>

        {/* ── Membros: entrada principal para a lista de participantes ── */}
        <Pressable
          onPress={() => navigation.navigate('ClubMembers', { clubId: club.id })}
          accessibilityRole="button"
          accessibilityLabel={`Membros do clube, ${club.member_count} ${
            club.member_count === 1 ? 'participante' : 'participantes'
          }. Ver todos`}
          style={({ pressed }) => [
            styles.membersCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={styles.avatarStack}>
            {memberPreview.slice(0, 3).map((m, i) => (
              <View
                key={m.user_id}
                style={[
                  styles.stackItem,
                  {
                    marginLeft: i === 0 ? 0 : -12,
                    backgroundColor: colors.surface,
                    zIndex: 10 - i,
                  },
                ]}
              >
                <Avatar
                  uri={m.user?.avatar_url}
                  name={m.user?.full_name}
                  size={38}
                  color={clubColor}
                />
              </View>
            ))}
            {club.member_count > 3 ? (
              <View
                style={[
                  styles.stackItem,
                  styles.stackMore,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.surface,
                  },
                ]}
              >
                <Text style={[styles.stackMoreText, { color: colors.textSecondary }]}>
                  +{club.member_count - 3}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.membersCardText}>
            <Text style={[styles.membersCardTitle, { color: colors.text }]}>
              Membros
            </Text>
            <Text
              style={[styles.membersCardSub, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {club.member_count}{' '}
              {club.member_count === 1 ? 'membro' : 'membros'}
            </Text>
          </View>

          <View
            style={[
              styles.membersCardChevron,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </View>
        </Pressable>

        {/* ── Material Atual em Foco (Livro, Filme, Tema) ── */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Ionicons name="bookmark-outline" size={18} color={clubColor} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Tema / Material Atual
              </Text>
            </View>

            {isAdmin && !isEditingMaterial && (
              <Pressable
                onPress={() => toggleEditingMaterial(true)}
                style={({ pressed }) => [
                  styles.smallActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                hitSlop={8}
                accessibilityLabel="Alterar material atual"
              >
                <Ionicons name="pencil-outline" size={14} color={clubColor} />
                <Text style={[styles.smallActionText, { color: clubColor }]}>
                  Alterar
                </Text>
              </Pressable>
            )}
          </View>

          {isEditingMaterial ? (
            <View style={styles.editMaterialBox}>
              <TextInput
                placeholder="Ex: Dom Casmurro — Machado de Assis"
                placeholderTextColor={colors.textDisabled}
                value={materialInput}
                onChangeText={setMaterialInput}
                maxLength={120}
                returnKeyType="done"
                onSubmitEditing={handleSaveMaterial}
                style={[
                  styles.materialInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
                autoFocus
              />
              <View style={styles.materialActions}>
                <Pressable
                  onPress={() => toggleEditingMaterial(false)}
                  style={styles.cancelBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
                    Cancelar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSaveMaterial}
                  disabled={savingMaterial}
                  style={[styles.saveBtn, { backgroundColor: clubColor }]}
                  hitSlop={8}
                >
                  {savingMaterial ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                  ) : (
                    <Text style={[styles.saveBtnText, { color: colors.onAccent }]}>Salvar</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : club.current_material ? (
            <View
              style={[
                styles.materialBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.materialHeaderRow}>
                <View
                  style={[
                    styles.readingPill,
                    {
                      backgroundColor: `${clubColor}15`,
                      borderColor: `${clubColor}35`,
                    },
                  ]}
                >
                  <Ionicons name="bookmark" size={10} color={clubColor} />
                  <Text style={[styles.readingPillText, { color: clubColor }]}>
                    OBRA EM PAUTA
                  </Text>
                </View>
                <Text style={[styles.readingHint, { color: colors.textSecondary }]}>
                  Ciclo ativo
                </Text>
              </View>

              <Text
                style={[styles.materialTitle, { color: colors.text }]}
                numberOfLines={3}
                ellipsizeMode="tail"
              >
                {`“${club.current_material}”`}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.emptyContainer,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="book-outline"
                size={24}
                color={colors.textDisabled}
                style={{ marginBottom: 2 }}
              />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Nenhum livro ou obra em debate no momento.
              </Text>
              {isAdmin && (
                <Pressable
                  onPress={() => toggleEditingMaterial(true)}
                  style={[styles.emptyActionBtn, { borderColor: clubColor }]}
                  hitSlop={8}
                >
                  <Ionicons name="add" size={14} color={clubColor} />
                  <Text style={[styles.emptyActionText, { color: clubColor }]}>
                    Definir obra da vez
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {/* ── Próximo Encontro ── */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Ionicons name="calendar-outline" size={18} color={clubColor} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Próximo Encontro
              </Text>
            </View>

            {isAdmin && (
              <Pressable
                onPress={() =>
                  navigation.navigate('CreateEvent', { clubId: club.id })
                }
                style={({ pressed }) => [
                  styles.smallActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                hitSlop={8}
                accessibilityLabel="Agendar novo encontro"
              >
                <Ionicons name="add-circle-outline" size={16} color={clubColor} />
                <Text style={[styles.smallActionText, { color: clubColor }]}>
                  Agendar
                </Text>
              </Pressable>
            )}
          </View>

          {nextEvent ? (
            <View
              style={[
                styles.eventCard,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Pressable
                onPress={() =>
                  navigation.navigate('EventDetail', {
                    eventId: nextEvent.id,
                    clubId: club.id,
                  })
                }
              >
                <View style={styles.eventHeaderRow}>
                  <Text
                    style={[styles.eventTitle, { color: colors.text }]}
                    numberOfLines={3}
                    ellipsizeMode="tail"
                  >
                    {nextEvent.title}
                  </Text>
                  {getEventCountdown(nextEvent.date) ? (
                    <View
                      style={[
                        styles.countdownBadge,
                        {
                          backgroundColor: `${colors.accent}18`,
                          borderColor: `${colors.accent}40`,
                        },
                      ]}
                    >
                      <Ionicons name="sparkles" size={11} color={colors.accent} />
                      <Text
                        style={[
                          styles.countdownText,
                          { color: colors.accent },
                        ]}
                      >
                        {getEventCountdown(nextEvent.date)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.eventInfoRow}>
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={colors.accent}
                  />
                  <Text
                    style={[styles.eventInfoText, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {formatSafeEventDate(nextEvent.date)}
                  </Text>
                </View>

                {nextEvent.location && (
                  <View style={styles.eventInfoRow}>
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={colors.accent}
                    />
                    <Text
                      style={[
                        styles.eventInfoText,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={2}
                      ellipsizeMode="tail"
                    >
                      {nextEvent.location}
                    </Text>
                  </View>
                )}
              </Pressable>

              {/* RSVP Rápido */}
              <View
                style={[
                  styles.rsvpContainer,
                  { borderTopColor: colors.border },
                ]}
              >
                <Text
                  style={[styles.rsvpLabel, { color: colors.textSecondary }]}
                >
                  Sua presença:
                </Text>
                <View style={styles.rsvpButtons}>
                  <Pressable
                    onPress={() => handleRsvp('going')}
                    disabled={rsvpLoading}
                    style={({ pressed }) => [
                      styles.rsvpBtn,
                      myRsvp === 'going'
                        ? {
                            backgroundColor: colors.success,
                            borderColor: colors.success,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                      { opacity: pressed || rsvpLoading ? 0.75 : 1 },
                    ]}
                    hitSlop={4}
                    accessibilityLabel="Confirmar presença: Vou"
                  >
                    {rsvpLoading && myRsvp === 'going' ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <>
                        <Ionicons
                          name="checkmark"
                          size={15}
                          color={myRsvp === 'going' ? '#FFF' : colors.text}
                        />
                        <Text
                          style={[
                            styles.rsvpBtnText,
                            {
                              color: myRsvp === 'going' ? '#FFF' : colors.text,
                            },
                          ]}
                        >
                          Vou
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => handleRsvp('maybe')}
                    disabled={rsvpLoading}
                    style={({ pressed }) => [
                      styles.rsvpBtn,
                      myRsvp === 'maybe'
                        ? {
                            backgroundColor: `${colors.accent}25`,
                            borderColor: colors.accent,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                      { opacity: pressed || rsvpLoading ? 0.75 : 1 },
                    ]}
                    hitSlop={4}
                    accessibilityLabel="Confirmar presença: Talvez"
                  >
                    {rsvpLoading && myRsvp === 'maybe' ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : (
                      <>
                        <Ionicons
                          name="help-circle-outline"
                          size={15}
                          color={
                            myRsvp === 'maybe'
                              ? colors.accent
                              : colors.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.rsvpBtnText,
                            {
                              color:
                                myRsvp === 'maybe'
                                  ? colors.accent
                                  : colors.textSecondary,
                            },
                          ]}
                        >
                          Talvez
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => handleRsvp('not_going')}
                    disabled={rsvpLoading}
                    style={({ pressed }) => [
                      styles.rsvpBtn,
                      myRsvp === 'not_going'
                        ? {
                            backgroundColor: colors.error,
                            borderColor: colors.error,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                      { opacity: pressed || rsvpLoading ? 0.75 : 1 },
                    ]}
                    hitSlop={4}
                    accessibilityLabel="Confirmar presença: Não vou"
                  >
                    {rsvpLoading && myRsvp === 'not_going' ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <>
                        <Ionicons
                          name="close"
                          size={15}
                          color={myRsvp === 'not_going' ? '#FFF' : colors.text}
                        />
                        <Text
                          style={[
                            styles.rsvpBtnText,
                            {
                              color:
                                myRsvp === 'not_going' ? '#FFF' : colors.text,
                            },
                          ]}
                        >
                          Não vou
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.emptyContainer,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={24}
                color={colors.textDisabled}
                style={{ marginBottom: 2 }}
              />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Nenhum encontro agendado no momento.
              </Text>
              {isAdmin && (
                <Pressable
                  onPress={() =>
                    navigation.navigate('CreateEvent', { clubId: club.id })
                  }
                  style={[styles.emptyActionBtn, { borderColor: clubColor }]}
                  hitSlop={8}
                >
                  <Ionicons name="add" size={14} color={clubColor} />
                  <Text style={[styles.emptyActionText, { color: clubColor }]}>
                    Agendar primeiro encontro
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Link para ver todos os encontros do clube */}
          <Pressable
            onPress={() =>
              navigation.navigate('ClubEventsList', { clubId: club.id })
            }
            style={styles.viewAllEventsBtn}
            hitSlop={8}
          >
            <Text style={[styles.viewAllEventsText, { color: clubColor }]}>
              Ver histórico de encontros do clube →
            </Text>
          </Pressable>
        </View>

        {/* ── Atalhos de Rituais do Clube ── */}
        <View style={styles.shortcutsGrid}>
          {/* Anotações Pessoais */}
          <Pressable
            onPress={() =>
              // As anotações moram no Perfil; abre já filtrado por este clube.
              (navigation as any).navigate('Profile', {
                screen: 'NotesList',
                params: { clubId: club.id },
              })
            }
            style={({ pressed }) => [
              styles.shortcutCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                opacity: pressed ? 0.88 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Minhas Anotações do clube"
          >
            <View
              style={[
                styles.shortcutIconWrap,
                { backgroundColor: `${clubColor}18` },
              ]}
            >
              <Ionicons name="document-text-outline" size={22} color={clubColor} />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>
              Anotações
            </Text>
            <Text
              style={[
                styles.shortcutDesc,
                { color: colors.textSecondary },
              ]}
              numberOfLines={2}
            >
              Registros e reflexões para o debate
            </Text>
          </Pressable>

          {/* Votações */}
          <Pressable
            onPress={() =>
              navigation.navigate('PollsList', { clubId: club.id })
            }
            style={({ pressed }) => [
              styles.shortcutCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                opacity: pressed ? 0.88 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Votações e enquetes do clube"
          >
            <View style={styles.shortcutHeaderRow}>
              <View
                style={[
                  styles.shortcutIconWrap,
                  { backgroundColor: `${colors.accent}18` },
                ]}
              >
                <Ionicons
                  name="stats-chart-outline"
                  size={22}
                  color={colors.accent}
                />
              </View>
              {activePoll ? (
                <View style={[styles.activePollDotWrap, { backgroundColor: colors.accentMuted }]}>
                  <View style={[styles.activePollDot, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.activePollBadgeText, { color: colors.accent }]}>Ativa</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>
              Votações
            </Text>
            <Text
              style={[
                styles.shortcutDesc,
                { color: colors.textSecondary },
              ]}
              numberOfLines={2}
            >
              {activePoll
                ? activePoll.question
                : 'Decida o próximo livro ou tema'}
            </Text>
          </Pressable>
        </View>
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
  errorTitle: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  errorText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.sm * 1.5,
    maxWidth: 320,
    marginBottom: Spacing.lg,
  },
  retryBtn: {
    paddingVertical: 12,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  retryBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  bannerCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bannerCover: {
    width: '100%',
    height: 150,
  },
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 96,
    padding: Spacing.xl,
    borderRadius: Radius.lg,
  },
  chatCardIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatCardText: {
    flex: 1,
    gap: 2,
  },
  chatCardTitle: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  chatCardSub: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    opacity: 0.85,
  },
  bannerHeaderColor: {
    height: 4,
    width: '100%',
  },
  bannerContent: {
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  typeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  adminText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  clubName: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['3xl'] * 1.25,
    marginTop: 2,
  },
  clubDescription: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.5,
  },
  inviteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  inviteCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  inviteCodeText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  membersCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 72,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackItem: {
    padding: 2,
    borderRadius: Radius.full,
  },
  stackMore: {
    width: 42,
    height: 42,
    marginLeft: -12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackMoreText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  membersCardText: {
    flex: 1,
    gap: 2,
  },
  membersCardTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  membersCardSub: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  membersCardChevron: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  smallActionText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  materialBox: {
    padding: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  materialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  readingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  readingPillText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  readingHint: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  materialTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.displayRegular,
    lineHeight: Typography.size.lg * 1.35,
  },
  emptyMaterialText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  editMaterialBox: {
    gap: Spacing.sm,
  },
  materialInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.size.md,
  },
  materialActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  cancelBtn: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  saveBtn: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  eventCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  eventHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  countdownText: {
    fontSize: 10,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 0.2,
  },
  eventTitle: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.xl * 1.3,
    marginBottom: 4,
  },
  eventInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  eventInfoText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  rsvpContainer: {
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rsvpLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  rsvpButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  rsvpBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  rsvpBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  emptyContainer: {
    padding: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  emptyText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
    marginTop: Spacing.xs,
  },
  emptyActionText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  viewAllEventsBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingTop: Spacing.xs,
  },
  viewAllEventsText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  shortcutsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  shortcutCard: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  shortcutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  activePollDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  activePollDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  activePollBadgeText: {
    fontSize: 10,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  shortcutIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  shortcutTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  shortcutDesc: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.xs * 1.4,
  },
  chatBtnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chatBtnBadgeText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
});

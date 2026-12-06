import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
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
import ClubCycleSection from '../../components/clubs/ClubCycleSection';
import { FloatingIconButton } from '../../components/ui/FloatingHeader';
import { resolveFeatures } from '../../lib/clubFeatures';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderHeight } from '@react-navigation/elements';
import { useClubUnread } from '../../store/unreadStore';
import { useT } from '../../i18n';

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
  const tabInset = useTabBarInset();
  const headerHeight = useHeaderHeight();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const chatUnread = useClubUnread(clubId);
  const tr = useT();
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
  const features = resolveFeatures(club?.type, club?.features);

  // Engrenagem no cabeçalho (a área do cabeçalho captura o toque, então não pode ficar na capa)
  useLayoutEffect(() => {
    if (!club) return;
    navigation.setOptions({
      headerRight: () => (
        <FloatingIconButton
          icon="settings-outline"
          label="Configurações do clube"
          onPress={() => navigation.navigate('EditClub', { clubId: club.id })}
        />
      ),
    });
  }, [navigation, club?.id]);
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
  const [hasCycle, setHasCycle] = useState(false);
  const [isEditingMaterial, setIsEditingMaterial] = useState(false);
  const [materialInput, setMaterialInput] = useState('');
  const [savingMaterial, setSavingMaterial] = useState(false);

  // Cada clube tem seu próprio estado: ao trocar de clube, nada do anterior permanece
  useEffect(() => {
    setClub(null);
    setLastMessage(null);
    setNextEvent(null);
    setMyRsvp(null);
    setActivePoll(null);
    setMemberPreview([]);
    setHasCycle(false);
    setLoading(true);
  }, [clubId]);

  const loadSeq = useRef(0);
  const loadClubData = useCallback(async () => {
    const seq = ++loadSeq.current;
    const stale = () => seq !== loadSeq.current;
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
        features: clubData.features ?? null,
        member_count:
          clubData.member_count?.[0]?.count ??
          clubData.club_members?.length ??
          1,
        my_role: myMembership?.role ?? 'member',
      };
      if (stale()) return;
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
        .select('content, author:users!messages_user_id_fkey (full_name, nickname)')
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (stale()) return;
      if (lastMsg && lastMsg.length > 0) {
        const m: any = lastMsg[0];
        const a = Array.isArray(m.author) ? m.author[0] : m.author;
        setLastMessage({
          author: (a?.nickname?.trim() || a?.full_name || 'Membro').split(' ')[0],
          content: m.content ?? '',
        });
      } else {
        setLastMessage(null);
      }

      if (stale()) return;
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


  const onClub = readableOn(clubColor);
  const memberLabel = `${club.member_count} ${
    club.member_count === 1 ? 'membro' : 'membros'
  }`;
  const eventDate = nextEvent ? parseISO(nextEvent.date) : null;
  const eventValid = !!eventDate && !isNaN(eventDate.getTime());
  const countdown = nextEvent ? getEventCountdown(nextEvent.date) : null;

  const rsvpOptions: {
    key: RsvpStatus;
    label: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    fill: string;
    ink: string;
  }[] = [
    { key: 'going', label: 'Vou', icon: 'checkmark', fill: colors.success, ink: '#FFFFFF' },
    { key: 'maybe', label: 'Talvez', icon: 'help', fill: colors.accent, ink: colors.onAccent },
    { key: 'not_going', label: 'Não vou', icon: 'close', fill: colors.error, ink: '#FFFFFF' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={clubColor}
            colors={[clubColor]}
          />
        }
      >
        {/* ── Capa ── */}
        <View style={[styles.cover, { height: 148 + headerHeight, backgroundColor: clubColor }]}>
          {club.cover_url ? (
            <Image
              source={{ uri: club.cover_url }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <Text
              style={[styles.coverInitial, { color: onClub }]}
              accessible={false}
            >
              {club.name.trim().charAt(0).toUpperCase()}
            </Text>
          )}
        </View>

        {/* ── Identidade ── */}
        <View style={styles.identity}>
          <View style={styles.pillRow}>
            <View
              style={[
                styles.pill,
                { backgroundColor: `${clubColor}22`, borderColor: `${clubColor}55` },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.text }]}>
                {club.type.toUpperCase()}
              </Text>
            </View>
            {isAdmin ? (
              <View style={[styles.pill, { borderColor: colors.border }]}>
                <Ionicons name="shield-checkmark" size={11} color={colors.textSecondary} />
                <Text style={[styles.pillText, { color: colors.textSecondary }]}>
                  Organizador
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.clubName, { color: colors.text }]} numberOfLines={3}>
            {club.name}
          </Text>

          {club.description ? (
            <Text
              style={[styles.clubDescription, { color: colors.textSecondary }]}
              numberOfLines={3}
            >
              {club.description}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <Pressable
              onPress={() => navigation.navigate('ClubMembers', { clubId: club.id })}
              accessibilityRole="button"
              accessibilityLabel={`Membros do clube, ${memberLabel}. Ver todos`}
              style={({ pressed }) => [styles.membersBtn, { opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={styles.avatarStack}>
                {memberPreview.slice(0, 4).map((m, i) => (
                  <View
                    key={m.user_id}
                    style={[
                      styles.stackItem,
                      {
                        marginLeft: i === 0 ? 0 : -10,
                        backgroundColor: colors.background,
                        zIndex: 10 - i,
                      },
                    ]}
                  >
                    <Avatar
                      uri={m.user?.avatar_url}
                      name={m.user?.full_name}
                      size={30}
                      color={clubColor}
                    />
                  </View>
                ))}
              </View>
              <Text style={[styles.membersText, { color: colors.text }]}>{memberLabel}</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={handleCopyInviteCode}
              accessibilityRole="button"
              accessibilityLabel="Copiar código de convite"
              style={({ pressed }) => [
                styles.codeBtn,
                { borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Ionicons
                name={copiedCode ? 'checkmark' : 'copy-outline'}
                size={14}
                color={copiedCode ? colors.success : colors.textSecondary}
              />
              <Text
                style={[
                  styles.codeText,
                  { color: copiedCode ? colors.success : colors.text },
                ]}
              >
                {copiedCode ? 'Copiado!' : club.invite_code}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('InviteShare', { clubId: club.id })}
              accessibilityRole="button"
              accessibilityLabel={tr('club.invite.btn')}
              style={({ pressed }) => [
                styles.codeBtn,
                { borderColor: colors.border, opacity: pressed ? 0.75 : 1, minHeight: 36, paddingHorizontal: Spacing.sm, justifyContent: 'center' },
              ]}
            >
              <Ionicons name="qr-code-outline" size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          {/* ── Próximo encontro ── */}
          {features.events ? (
            <>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>
                PRÓXIMO ENCONTRO
              </Text>
              {isAdmin ? (
                <Pressable
                  onPress={() => navigation.navigate('CreateEvent', { clubId: club.id })}
                  hitSlop={8}
                  accessibilityLabel="Agendar novo encontro"
                  style={styles.linkBtn}
                >
                  <Ionicons name="add" size={16} color={colors.accent} />
                  <Text style={[styles.linkText, { color: colors.accent }]}>Agendar</Text>
                </Pressable>
              ) : null}
            </View>

            {nextEvent && eventValid && eventDate ? (
              <>
                <Pressable
                  onPress={() =>
                    navigation.navigate('EventDetail', {
                      eventId: nextEvent.id,
                      clubId: club.id,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${nextEvent.title}, ${formatSafeEventDate(nextEvent.date)}`}
                  style={({ pressed }) => [styles.eventRow, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <View style={[styles.dateBlock, { backgroundColor: clubColor }]}>
                    <Text style={[styles.dateDay, { color: onClub }]}>
                      {format(eventDate, 'dd')}
                    </Text>
                    <Text style={[styles.dateMonth, { color: onClub }]}>
                      {format(eventDate, 'MMM', { locale: ptBR }).replace('.', '').toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.eventText}>
                    <Text style={[styles.eventTitle, { color: colors.text }]} numberOfLines={2}>
                      {nextEvent.title}
                    </Text>
                    <Text
                      style={[styles.eventMeta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {(() => {
                        const wd = format(eventDate, 'EEEE', { locale: ptBR });
                        return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${format(eventDate, 'HH:mm')}`;
                      })()}
                      {countdown ? `  ·  ${countdown}` : ''}
                    </Text>
                    {nextEvent.location ? (
                      <Text
                        style={[styles.eventMeta, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {nextEvent.location}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textDisabled} />
                </Pressable>

                {/* Presença: uma escolha só, em três segmentos */}
                <View
                  style={[styles.segmented, { borderColor: colors.border }]}
                  accessibilityRole="radiogroup"
                >
                  {rsvpOptions.map((o, i) => {
                    const active = myRsvp === o.key;
                    return (
                      <Pressable
                        key={o.key}
                        onPress={() => handleRsvp(o.key)}
                        disabled={rsvpLoading}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Presença: ${o.label}`}
                        style={[
                          styles.segment,
                          i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
                          active && { backgroundColor: o.fill },
                        ]}
                      >
                        <Ionicons
                          name={o.icon}
                          size={15}
                          color={active ? o.ink : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.segmentText,
                            { color: active ? o.ink : colors.text },
                          ]}
                        >
                          {o.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <Text style={[styles.emptyLine, { color: colors.textSecondary }]}>
                {isAdmin
                  ? 'Nada marcado ainda. Que tal agendar o primeiro encontro?'
                  : 'Nenhum encontro marcado por enquanto.'}
              </Text>
            )}

            <Pressable
              onPress={() => navigation.navigate('ClubEventsList', { clubId: club.id })}
              hitSlop={8}
              style={[styles.cardFooter, { borderTopColor: colors.border }]}
            >
              <Text style={[styles.linkText, { color: colors.textSecondary }]}>
                Todos os encontros
              </Text>
              <Ionicons name="arrow-forward" size={14} color={colors.textSecondary} />
            </Pressable>
          </View>
            </>
          ) : null}

          {/* ── Chat ── */}
          {features.chat ? (
            <>
          <Pressable
            onPress={() => navigation.navigate('ClubChat', { clubId: club.id })}
            accessibilityRole="button"
            accessibilityLabel="Abrir o chat do clube"
            style={({ pressed }) => [
              styles.chatCard,
              { backgroundColor: clubColor, opacity: pressed ? 0.92 : 1 },
            ]}
          >
            <View style={[styles.chatIcon, { backgroundColor: `${onClub}22` }]}>
              <Ionicons name="chatbubbles" size={22} color={onClub} />
            </View>
            <View style={styles.chatText}>
              <Text style={[styles.chatTitle, { color: onClub }]}>Conversa do clube</Text>
              <Text numberOfLines={1} style={[styles.chatSub, { color: onClub }]}>
                {lastMessage
                  ? `${lastMessage.author}: ${lastMessage.content.replace(/^> [^\n]+\n\n/, '') || '📷'}`
                  : 'Comece a conversa com o grupo'}
              </Text>
            </View>
            {chatUnread > 0 ? (
              <View style={[styles.chatBadge, { backgroundColor: onClub }]}>
                <Text style={[styles.chatBadgeText, { color: clubColor }]}>
                  {chatUnread > 99 ? '99+' : chatUnread}
                </Text>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={20} color={onClub} />
          </Pressable>
            </>
          ) : null}

          {/* ── Ciclo atual + atalhos ── */}
          {features.cycles ? (
            <ClubCycleSection
              clubId={club.id}
              color={clubColor}
              navigation={navigation}
              onLoaded={setHasCycle}
            />
          ) : null}

          {/* ── Em pauta (só aparece enquanto não há ciclo) ── */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
              hasCycle && { display: 'none' },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>EM PAUTA</Text>
              {isAdmin && !isEditingMaterial ? (
                <Pressable
                  onPress={() => toggleEditingMaterial(true)}
                  hitSlop={8}
                  accessibilityLabel="Alterar material atual"
                  style={styles.linkBtn}
                >
                  <Ionicons name="pencil-outline" size={14} color={colors.accent} />
                  <Text style={[styles.linkText, { color: colors.accent }]}>
                    {club.current_material ? 'Alterar' : 'Definir'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {isEditingMaterial ? (
              <View style={styles.editBox}>
                <TextInput
                  placeholder="Ex: Dom Casmurro, Machado de Assis"
                  placeholderTextColor={colors.textDisabled}
                  value={materialInput}
                  onChangeText={setMaterialInput}
                  maxLength={120}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveMaterial}
                  autoFocus
                  style={[
                    styles.materialInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                    },
                  ]}
                />
                <View style={styles.editActions}>
                  <Pressable
                    onPress={() => toggleEditingMaterial(false)}
                    hitSlop={8}
                    style={styles.cancelBtn}
                  >
                    <Text style={[styles.linkText, { color: colors.textSecondary }]}>
                      Cancelar
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveMaterial}
                    disabled={savingMaterial}
                    hitSlop={8}
                    style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                  >
                    {savingMaterial ? (
                      <ActivityIndicator size="small" color={colors.onAccent} />
                    ) : (
                      <Text style={[styles.saveText, { color: colors.onAccent }]}>Salvar</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : club.current_material ? (
              <Text style={[styles.materialTitle, { color: colors.text }]} numberOfLines={3}>
                {club.current_material}
              </Text>
            ) : (
              <Text style={[styles.emptyLine, { color: colors.textSecondary }]}>
                {isAdmin
                  ? 'Defina a obra, o filme ou o tema que o grupo está debatendo.'
                  : 'O grupo ainda não definiu o que está em pauta.'}
              </Text>
            )}
          </View>

          {/* ── Atalhos ── */}
          {features.notes || features.polls ? (
          <View style={styles.tiles}>
            {features.notes ? (
            <Pressable
              onPress={() =>
                // As anotações moram no Perfil; abre já filtrado por este clube.
                (navigation as any).navigate('Profile', {
                  screen: 'NotesList',
                  params: { clubId: club.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Minhas anotações do clube"
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="document-text-outline" size={22} color={colors.text} />
              <Text style={[styles.tileTitle, { color: colors.text }]}>Anotações</Text>
              <Text style={[styles.tileSub, { color: colors.textSecondary }]} numberOfLines={2}>
                Suas notas sobre este clube
              </Text>
            </Pressable>
            ) : null}

            {features.polls ? (
            <Pressable
              onPress={() => navigation.navigate('PollsList', { clubId: club.id })}
              accessibilityRole="button"
              accessibilityLabel="Votações do clube"
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.tileTop}>
                <Ionicons name="stats-chart-outline" size={22} color={colors.text} />
                {activePoll ? (
                  <View style={[styles.liveDot, { backgroundColor: colors.accent }]} />
                ) : null}
              </View>
              <Text style={[styles.tileTitle, { color: colors.text }]}>Votações</Text>
              <Text style={[styles.tileSub, { color: colors.textSecondary }]} numberOfLines={2}>
                {activePoll ? activePoll.question : 'Decidam juntos o próximo tema'}
              </Text>
            </Pressable>
            ) : null}
          </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  scroll: { paddingBottom: Spacing['4xl'] },

  // capa e identidade
  cover: {
    height: 148,
    overflow: 'hidden',
    alignItems: 'flex-end',
  },
  coverInitial: {
    position: 'absolute',
    left: Spacing.xl,
    bottom: -34,
    fontSize: 190,
    lineHeight: 210,
    fontFamily: Typography.fontFamily.display,
    opacity: 0.16,
  },
  gearBtn: {
    margin: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.sm,
  },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 0.6,
  },
  clubName: {
    fontSize: Typography.size['3xl'],
    lineHeight: Typography.size['3xl'] * Typography.lineHeight.tight,
    fontFamily: Typography.fontFamily.display,
  },
  clubDescription: {
    fontSize: Typography.size.md,
    lineHeight: Typography.size.md * Typography.lineHeight.normal,
    fontFamily: Typography.fontFamily.body,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  membersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 44,
    flexShrink: 1,
  },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  stackItem: { borderRadius: 20, padding: 2 },
  membersText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  codeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  codeText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1,
  },

  // corpo
  body: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    gap: Spacing.lg,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  eyebrow: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1,
  },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  emptyLine: {
    fontSize: Typography.size.md,
    lineHeight: Typography.size.md * Typography.lineHeight.normal,
    fontFamily: Typography.fontFamily.body,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
  },

  // encontro
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  dateBlock: {
    width: 58,
    height: 64,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: {
    fontSize: Typography.size['2xl'],
    lineHeight: Typography.size['2xl'] * 1.05,
    fontFamily: Typography.fontFamily.display,
  },
  dateMonth: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1,
  },
  eventText: { flex: 1, gap: 2 },
  eventTitle: {
    fontSize: Typography.size.lg,
    lineHeight: Typography.size.lg * 1.25,
    fontFamily: Typography.fontFamily.display,
  },
  eventMeta: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  segmented: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
  },
  segmentText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },

  // chat
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    minHeight: 76,
  },
  chatIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatText: { flex: 1, gap: 2 },
  chatBadge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadgeText: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodyBold },
  chatTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  chatSub: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    opacity: 0.88,
  },

  // em pauta
  materialTitle: {
    fontSize: Typography.size.xl,
    lineHeight: Typography.size.xl * 1.25,
    fontFamily: Typography.fontFamily.display,
  },
  editBox: { gap: Spacing.md },
  materialInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  editActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.lg,
  },
  cancelBtn: { minHeight: 44, justifyContent: 'center' },
  saveBtn: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },

  // atalhos
  tiles: { flexDirection: 'row', gap: Spacing.md },
  tile: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: 4,
    minHeight: 112,
  },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveDot: { width: 9, height: 9, borderRadius: 5 },
  tileTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.display,
    marginTop: Spacing.xs,
  },
  tileSub: {
    fontSize: Typography.size.sm,
    lineHeight: Typography.size.sm * 1.4,
    fontFamily: Typography.fontFamily.body,
  },
});

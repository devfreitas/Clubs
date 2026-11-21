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
  TextInput,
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
import type {
  ClubsStackParamList,
  ClubWithMeta,
  ClubEvent,
  RsvpStatus,
  Poll,
} from '../../types';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubHub'>;

export default function ClubHubScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [club, setClub] = useState<ClubWithMeta | null>(null);
  const [nextEvent, setNextEvent] = useState<ClubEvent | null>(null);
  const [myRsvp, setMyRsvp] = useState<RsvpStatus | null>(null);
  const [activePoll, setActivePoll] = useState<Poll | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edição rápida do material atual
  const [isEditingMaterial, setIsEditingMaterial] = useState(false);
  const [materialInput, setMaterialInput] = useState('');
  const [savingMaterial, setSavingMaterial] = useState(false);

  const loadClubData = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      // 1. Dados do clube e membros
      const { data: clubData, error: clubError } = await supabase
        .from('clubs')
        .select(`
          *,
          club_members (role, user_id),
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
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, colors.accent]);

  useEffect(() => {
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
    setTimeout(() => setCopiedCode(false), 2500);
  }

  async function handleRsvp(status: RsvpStatus) {
    if (!nextEvent || !user) return;
    try {
      setMyRsvp(status);
      const { error } = await supabase.from('rsvps').upsert({
        event_id: nextEvent.id,
        user_id: user.id,
        status,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    } catch (err) {
      Alert.alert('Erro', 'Não foi possível confirmar presença.');
      loadClubData();
    }
  }

  async function handleSaveMaterial() {
    setSavingMaterial(true);
    try {
      const clean = materialInput.trim();
      const { error } = await supabase
        .from('clubs')
        .update({ current_material: clean || null })
        .eq('id', clubId);

      if (error) throw error;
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
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Clube não encontrado ou você não é membro.
        </Text>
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

            <Text style={[styles.clubName, { color: colors.text }]}>
              {club.name}
            </Text>

            {club.description ? (
              <Text
                style={[styles.clubDescription, { color: colors.textSecondary }]}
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

              <Pressable
                onPress={() =>
                  navigation.navigate('ClubMembers', { clubId: club.id })
                }
                style={({ pressed }) => [
                  styles.membersButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="people-outline"
                  size={14}
                  color={colors.textSecondary}
                />
                <Text
                  style={[styles.membersText, { color: colors.textSecondary }]}
                >
                  {club.member_count}{' '}
                  {club.member_count === 1 ? 'membro' : 'membros'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  navigation.navigate('ClubChat', { clubId: club.id })
                }
                style={({ pressed }) => [
                  styles.chatBtnBadge,
                  {
                    backgroundColor: `${clubColor}18`,
                    borderColor: `${clubColor}40`,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="chatbubbles"
                  size={14}
                  color={clubColor}
                />
                <Text
                  style={[styles.chatBtnBadgeText, { color: clubColor }]}
                >
                  Chat
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* ── Chat do Clube (Destaque) ── */}
        <Pressable
          onPress={() =>
            navigation.navigate('ClubChat', { clubId: club.id })
          }
          style={({ pressed }) => [
            styles.chatHighlightCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <View style={styles.chatHighlightLeft}>
            <View
              style={[
                styles.chatIconWrap,
                { backgroundColor: `${clubColor}18` },
              ]}
            >
              <Ionicons
                name="chatbubbles-outline"
                size={22}
                color={clubColor}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.chatHighlightTitle, { color: colors.text }]}
              >
                Chat dos Membros
              </Text>
              <Text
                style={[
                  styles.chatHighlightDesc,
                  { color: colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                Converse e troque ideias em tempo real com o grupo
              </Text>
            </View>
          </View>

          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textSecondary}
          />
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
                onPress={() => setIsEditingMaterial(true)}
                style={({ pressed }) => [
                  styles.smallActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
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
                  onPress={() => {
                    setIsEditingMaterial(false);
                    setMaterialInput(club.current_material || '');
                  }}
                  style={styles.cancelBtn}
                >
                  <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
                    Cancelar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSaveMaterial}
                  disabled={savingMaterial}
                  style={[styles.saveBtn, { backgroundColor: clubColor }]}
                >
                  {savingMaterial ? (
                    <ActivityIndicator size="small" color="#0F0D0B" />
                  ) : (
                    <Text style={styles.saveBtnText}>Salvar</Text>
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
              <Text
                style={[styles.materialTitle, { color: colors.text }]}
                numberOfLines={2}
              >
                {club.current_material}
              </Text>
            </View>
          ) : (
            <Text
              style={[
                styles.emptyMaterialText,
                { color: colors.textSecondary },
              ]}
            >
              Nenhum material definido no momento.
            </Text>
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
                <Text style={[styles.eventTitle, { color: colors.text }]}>
                  {nextEvent.title}
                </Text>

                <View style={styles.eventInfoRow}>
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={colors.accent}
                  />
                  <Text
                    style={[styles.eventInfoText, { color: colors.textSecondary }]}
                  >
                    {format(
                      parseISO(nextEvent.date),
                      "EEEE, d 'de' MMMM 'às' HH:mm",
                      { locale: ptBR }
                    )}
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
                      numberOfLines={1}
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
                    style={[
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
                    ]}
                  >
                    <Ionicons
                      name="checkmark"
                      size={14}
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
                  </Pressable>

                  <Pressable
                    onPress={() => handleRsvp('not_going')}
                    style={[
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
                    ]}
                  >
                    <Ionicons
                      name="close"
                      size={14}
                      color={myRsvp === 'not_going' ? '#FFF' : colors.text}
                    />
                    <Text
                      style={[
                        styles.rsvpBtnText,
                        {
                          color: myRsvp === 'not_going' ? '#FFF' : colors.text,
                        },
                      ]}
                    >
                      Não vou
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyEventBox}>
              <Text
                style={[styles.emptyEventText, { color: colors.textSecondary }]}
              >
                Nenhum encontro marcado no momento.
              </Text>
            </View>
          )}

          {/* Link para ver todos os encontros do clube */}
          <Pressable
            onPress={() =>
              navigation.navigate('ClubEventsList', { clubId: club.id })
            }
            style={styles.viewAllEventsBtn}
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
              navigation.navigate('NotesList', { clubId: club.id })
            }
            style={({ pressed }) => [
              styles.shortcutCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.shortcutIconWrap,
                { backgroundColor: `${clubColor}18` },
              ]}
            >
              <Ionicons name="document-text-outline" size={24} color={clubColor} />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>
              Minhas Anotações
            </Text>
            <Text
              style={[
                styles.shortcutDesc,
                { color: colors.textSecondary },
              ]}
            >
              Escreva ideias e destaques para o encontro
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
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.shortcutIconWrap,
                { backgroundColor: `${colors.accent}18` },
              ]}
            >
              <Ionicons
                name="stats-chart-outline"
                size={24}
                color={colors.accent}
              />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>
              Votações do Clube
            </Text>
            <Text
              style={[
                styles.shortcutDesc,
                { color: colors.textSecondary },
              ]}
            >
              {activePoll
                ? 'Há uma votação em andamento'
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
  errorText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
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
  bannerHeaderColor: {
    height: 8,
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
    width: 34,
    height: 34,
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
  membersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  membersText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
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
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  saveBtn: {
    paddingVertical: 8,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#0F0D0B',
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  eventCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  eventTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.bodySemiBold,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  rsvpBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  emptyEventBox: {
    paddingVertical: Spacing.sm,
  },
  emptyEventText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  viewAllEventsBtn: {
    paddingTop: Spacing.xs,
  },
  viewAllEventsText: {
    fontSize: Typography.size.xs,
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
  chatHighlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  chatHighlightLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  chatIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatHighlightTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  chatHighlightDesc: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    marginTop: 2,
  },
});

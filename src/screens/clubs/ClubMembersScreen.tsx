import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Alert,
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
import type { ClubsStackParamList, ClubMember } from '../../types';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubMembers'>;

export default function ClubMembersScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [members, setMembers] = useState<ClubMember[]>([]);
  const [inviteCode, setInviteCode] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [copied, setCopied] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMembers = useCallback(async () => {
    try {
      // 1. Dados do clube
      const { data: clubData } = await supabase
        .from('clubs')
        .select('invite_code, color, created_by')
        .eq('id', clubId)
        .single();

      if (clubData) {
        setInviteCode(clubData.invite_code);
        if (clubData.color) setClubColor(clubData.color);
      }

      // 2. Lista de membros com perfil do usuário
      const { data: membersData, error } = await supabase
        .from('club_members')
        .select(`
          club_id,
          user_id,
          role,
          joined_at,
          user:users (id, email, full_name, avatar_url)
        `)
        .eq('club_id', clubId)
        .order('role', { ascending: true }) // 'admin' vem antes de 'member'
        .order('joined_at', { ascending: true });

      if (error) throw error;
      const parsedMembers = (membersData as unknown as ClubMember[]) || [];
      setMembers(parsedMembers);

      // 3. Verifica se eu sou admin
      if (user) {
        const myMembership = parsedMembers.find((m) => m.user_id === user.id);
        setIsAdmin(myMembership?.role === 'admin' || clubData?.created_by === user.id);
      }
    } catch (err) {
      console.error('Erro ao carregar membros:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, user, colors.accent]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const onRefresh = () => {
    setRefreshing(true);
    loadMembers();
  };

  async function handleCopy() {
    if (!inviteCode) return;
    await Clipboard.setStringAsync(inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function handleMemberActions(member: ClubMember) {
    if (!isAdmin || member.user_id === user?.id) return;

    const memberName = member.user?.full_name || 'este membro';
    const isTargetAdmin = member.role === 'admin';

    Alert.alert(
      'Gerenciar Membro',
      `O que deseja fazer com ${memberName}?`,
      [
        {
          text: isTargetAdmin ? 'Tornar Membro Comum' : 'Promover a Organizador',
          onPress: async () => {
            try {
              await supabase
                .from('club_members')
                .update({ role: isTargetAdmin ? 'member' : 'admin' })
                .eq('club_id', clubId)
                .eq('user_id', member.user_id);
              loadMembers();
            } catch {
              Alert.alert('Erro', 'Não foi possível alterar a função do membro.');
            }
          },
        },
        {
          text: 'Remover do Clube',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase
                .from('club_members')
                .delete()
                .eq('club_id', clubId)
                .eq('user_id', member.user_id);
              loadMembers();
            } catch {
              Alert.alert('Erro', 'Não foi possível remover o membro.');
            }
          },
        },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  }

  const getInitials = (name?: string | null) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={members}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.listContent}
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
            {/* ── Card de Convite Destacado ── */}
            <View
              style={[
                styles.inviteCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.inviteHeader}>
                <Ionicons name="key-outline" size={20} color={clubColor} />
                <Text style={[styles.inviteTitle, { color: colors.text }]}>
                  Convide amigos para o clube
                </Text>
              </View>

              <Text
                style={[
                  styles.inviteDesc,
                  { color: colors.textSecondary },
                ]}
              >
                Envie este código para quem você deseja que participe. Ao entrar,
                a pessoa terá acesso aos encontros e anotações deste clube.
              </Text>

              <View
                style={[
                  styles.codeBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.codeText, { color: colors.accent }]}>
                  {inviteCode}
                </Text>

                <Pressable
                  onPress={handleCopy}
                  style={({ pressed }) => [
                    styles.copyBtn,
                    {
                      backgroundColor: copied
                        ? colors.success
                        : clubColor,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color="#0F0D0B"
                  />
                  <Text style={styles.copyBtnText}>
                    {copied ? 'Copiado!' : 'Copiar'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.membersSectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Participantes ({members.length})
              </Text>
              <Text
                style={[
                  styles.adminHint,
                  { color: colors.textSecondary },
                ]}
              >
                Toque para ver o perfil e contribuições
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const isClubAdmin = item.role === 'admin';
          const memberUser = item.user;
          const initials = getInitials(memberUser?.full_name);
          const isMe = item.user_id === user?.id;

          return (
            <Pressable
              onPress={() =>
                navigation.navigate('MemberProfile', {
                  clubId,
                  userId: item.user_id,
                })
              }
              style={({ pressed }) => [
                styles.memberRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Ver perfil de ${memberUser?.full_name || 'membro'}`}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: `${clubColor}22`,
                    borderColor: `${clubColor}40`,
                  },
                ]}
              >
                <Text style={[styles.avatarText, { color: clubColor }]}>
                  {initials}
                </Text>
              </View>

              <View style={styles.memberInfo}>
                <View style={styles.nameRow}>
                  <Text
                    style={[styles.memberName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {memberUser?.full_name || 'Membro do Clube'}
                    {isMe ? ' (Você)' : ''}
                  </Text>

                  {isClubAdmin && (
                    <View
                      style={[
                        styles.adminBadge,
                        {
                          backgroundColor: `${clubColor}15`,
                          borderColor: `${clubColor}40`,
                        },
                      ]}
                    >
                      <Text style={[styles.adminText, { color: clubColor }]}>
                        Organizador
                      </Text>
                    </View>
                  )}
                </View>

                <Text
                  style={[styles.joinDate, { color: colors.textSecondary }]}
                >
                  Entrou em{' '}
                  {format(parseISO(item.joined_at), "d 'de' MMM, yyyy", {
                    locale: ptBR,
                  })}
                </Text>
              </View>

              <View style={styles.rightActionsRow}>
                {isAdmin && !isMe ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handleMemberActions(item);
                    }}
                    hitSlop={10}
                    style={styles.moreActionBtn}
                    accessibilityLabel="Gerenciar permissões do membro"
                  >
                    <Ionicons
                      name="ellipsis-vertical"
                      size={18}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                ) : (
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textDisabled}
                  />
                )}
              </View>
            </Pressable>
          );
        }}
      />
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
  listContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.sm,
  },
  header: {
    marginBottom: Spacing.md,
    gap: Spacing.xl,
  },
  inviteCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  inviteTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  inviteDesc: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.xs * 1.6,
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.xs,
  },
  codeText: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 2,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  copyBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    color: '#0F0D0B',
  },
  membersSectionHeader: {
    marginTop: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  adminHint: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.body,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  avatarText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  memberInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  memberName: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
    flexShrink: 1,
  },
  adminBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  adminText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.bodyBold,
    textTransform: 'uppercase',
  },
  joinDate: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  rightActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.xs,
  },
  moreActionBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

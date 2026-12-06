import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  TextInput,
  RefreshControl,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { format, parseISO } from 'date-fns';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import LoadingMark from '../../components/ui/LoadingMark';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubMember } from '../../types';
import Avatar from '../../components/ui/Avatar';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT, dateLocale } from '../../i18n';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubMembers'>;

export default function ClubMembersScreen({ route, navigation }: Props) {
  const t = useT();
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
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
  const [query, setQuery] = useState('');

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
          user:users (id, full_name, nickname, avatar_url)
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
  }, [clubId, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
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

    const memberName = member.user?.full_name || t('b.mem.thisMember');
    const isTargetAdmin = member.role === 'admin';

    Alert.alert(
      t('b.mem.manageTitle'),
      t('b.mem.manageBody', { name: memberName }),
      [
        {
          text: isTargetAdmin ? t('b.mem.makeRegular') : t('b.mem.promote'),
          onPress: async () => {
            try {
              await supabase
                .from('club_members')
                .update({ role: isTargetAdmin ? 'member' : 'admin' })
                .eq('club_id', clubId)
                .eq('user_id', member.user_id);
              loadMembers();
            } catch {
              Alert.alert(t('b.common.error'), t('b.mem.roleError'));
            }
          },
        },
        {
          text: t('b.mem.remove'),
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
              Alert.alert(t('b.common.error'), t('b.mem.removeError'));
            }
          },
        },
        { text: t('b.common.cancel'), style: 'cancel' },
      ]
    );
  }

  const normalized = query.trim().toLowerCase();
  const visible = normalized
    ? members.filter((m) =>
        (m.user?.full_name ?? '').toLowerCase().includes(normalized)
      )
    : members;
  const admins = visible.filter((m) => m.role === 'admin');
  const regulars = visible.filter((m) => m.role !== 'admin');
  const sections = [
    { title: t('b.mem.admins'), data: admins },
    { title: t('b.mem.members'), data: regulars },
  ].filter((sec) => sec.data.length > 0);

  if (loading) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <LoadingMark size={72} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SectionList
        sections={sections}
        stickySectionHeadersEnabled={false}
        keyExtractor={(item) => item.user_id}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => (
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {section.title.toUpperCase()} · {section.data.length}
          </Text>
        )}
        ListEmptyComponent={
          <Text style={[styles.emptySearch, { color: colors.textSecondary }]}>
            Nenhum membro encontrado para “{query.trim()}”.
          </Text>
        }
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
                  {t('b.mem.invite')}
                </Text>
              </View>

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
                    color={colors.onAccent}
                  />
                  <Text style={[styles.copyBtnText, { color: colors.onAccent }]}>
                    {copied ? t('b.mem.copied') : t('b.mem.copy')}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textDisabled} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t(members.length === 1 ? 'b.mem.searchOne' : 'b.mem.searchMany', { n: members.length })}
                placeholderTextColor={colors.textDisabled}
                selectionColor={colors.accent}
                autoCorrect={false}
                style={[styles.searchInput, { color: colors.text }]}
                accessibilityLabel={t('b.mem.searchA11y')}
              />
              {query ? (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={10}
                  accessibilityLabel={t('b.mem.clearSearch')}
                >
                  <Ionicons name="close-circle" size={18} color={colors.textDisabled} />
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const memberUser = item.user;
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
              accessibilityLabel={t('b.mem.viewProfile', { name: memberUser?.full_name || t('b.mem.memberFallback') })}
            >
              <Avatar
                uri={memberUser?.avatar_url}
                name={memberUser?.full_name}
                size={48}
                color={clubColor}
              />

              <View style={styles.memberInfo}>
                <View style={styles.nameRow}>
                  <Text
                    style={[styles.memberName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {memberUser?.full_name || t('b.mem.clubMember')}
                    {isMe ? t('b.mem.you') : ''}
                  </Text>

                </View>

                <Text
                  style={[styles.joinDate, { color: colors.textSecondary }]}
                >
                  {t('b.mem.joined', {
                    date: format(parseISO(item.joined_at), t('b.fmt.dateLong'), {
                      locale: dateLocale(),
                    }),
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
                    accessibilityLabel={t('b.mem.manageA11y')}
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 48,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  sectionLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  emptySearch: {
    textAlign: 'center',
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    paddingVertical: Spacing['2xl'],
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

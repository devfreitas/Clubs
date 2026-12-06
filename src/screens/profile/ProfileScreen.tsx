import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useT } from '../../i18n';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { noteQuotes } from '../../lib/noteText';
import type { ClubInterest, ProfileStackParamList } from '../../types';
import Avatar from '../../components/ui/Avatar';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { useTabBarInset } from '../../hooks/useTabBarInset';

const INTEREST_ICON: Record<
  ClubInterest,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  Games: 'game-controller-outline',
  Livros: 'book-outline',
  Filmes: 'film-outline',
};

export default function ProfileScreen() {
  const t = useT();
  const tabInset = useTabBarInset();
  const { colors } = useTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { user } = useAuthStore();
  const { clubs } = useClubsStore();

  const goEdit = () => navigation.navigate('EditProfile');
  const [notesCount, setNotesCount] = useState<number | null>(null);
  const [savedQuotes, setSavedQuotes] = useState<
    { noteId: string; noteTitle: string; quote: string; clubColor?: string | null }[]
  >([]);

  // Quantidade de anotações e citações guardadas, atualizadas ao focar o perfil.
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      supabase
        .from('user_notes')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .then(({ count }: { count: number | null }) => setNotesCount(count ?? 0));

      supabase
        .from('user_notes')
        .select('id, title, content, club:clubs (color)')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(15)
        .then(({ data }: { data: any[] | null }) => {
          const collected: {
            noteId: string;
            noteTitle: string;
            quote: string;
            clubColor?: string | null;
          }[] = [];
          for (const n of data ?? []) {
            for (const q of noteQuotes(n.content)) {
              collected.push({
                noteId: n.id,
                noteTitle: n.title && n.title !== 'Sem título' ? n.title : t('c.card.untitledCap'),
                quote: q,
                clubColor: n.club?.color ?? null,
              });
              if (collected.length >= 3) break;
            }
            if (collected.length >= 3) break;
          }
          setSavedQuotes(collected);
        });
    }, [user])
  );
  const interests = user?.club_interests ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}>
        <ScreenHeader
          eyebrow={t('a.profile.eyebrow')}
          title={t('nav.profile')}
          right={
            <Pressable
              onPress={() => navigation.navigate('Settings')}
              accessibilityRole="button"
              accessibilityLabel={t('a.profile.openSettings')}
              hitSlop={8}
              style={({ pressed }) => [
                styles.gearBtn,
                { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          }
        />

        {/* ── Cartão de identidade ── */}
        <View
          style={[
            styles.card,
            styles.heroCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.heroBg, { backgroundColor: colors.accentMuted }]}>
            {user?.background_url ? (
              <Image
                source={{ uri: user.background_url }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : null}
          </View>

          <View style={styles.heroBody}>
            <View style={styles.heroTopRow}>
              <View
                style={[styles.heroAvatarRing, { backgroundColor: colors.surface }]}
              >
                <Avatar
                  uri={user?.avatar_url}
                  name={user?.full_name}
                  size={84}
                  borderWidth={2}
                />
              </View>

              <Pressable
                onPress={goEdit}
                accessibilityRole="button"
                accessibilityLabel={t('a.settings.editProfile')}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.editBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="pencil" size={18} color={colors.text} />
              </Pressable>
            </View>

            <Text style={[styles.userName, { color: colors.text }]}>
              {user?.full_name || 'Leitor'}
            </Text>
            {user?.nickname ? (
              <Text style={[styles.nickname, { color: colors.accent }]}>
                @{user.nickname}
                <Text style={{ color: colors.textSecondary }}>
                  {'  '}· apelido nos clubes
                </Text>
              </Text>
            ) : null}
            <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
              {user?.email}
            </Text>
          </View>

          <View
            style={[
              styles.statsRow,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                marginHorizontal: Spacing.xl,
                marginBottom: Spacing.xl,
              },
            ]}
          >
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.accent }]}>
                {clubs.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {clubs.length === 1 ? t('a.profile.activeClub') : t('a.profile.activeClubs')}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Minhas anotações ── */}
        <Pressable
          onPress={() => navigation.navigate('NotesList')}
          accessibilityRole="button"
          accessibilityLabel={t('a.profile.openNotes')}
          style={({ pressed }) => [
            styles.notesCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <View style={[styles.notesIcon, { backgroundColor: '#F6D85F' }]}>
            <Ionicons name="reader-outline" size={26} color="#2B2620" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.notesTitle, { color: colors.text }]}>{t('a.profile.myNotes')}</Text>
            <Text style={[styles.notesSub, { color: colors.textSecondary }]}>
              {notesCount === null
                ? t('a.profile.notebook')
                : notesCount === 0
                ? t('a.profile.startNotebook')
                : t(notesCount === 1 ? 'a.profile.noteCount.one' : 'a.profile.noteCount.other', { n: notesCount })}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Pressable>

        {/* ── Citações guardadas ── */}
        {savedQuotes.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <Ionicons name="bookmark-outline" size={18} color={colors.accent} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  {t('a.profile.quotes')}
                </Text>
              </View>
            </View>
            <View style={{ gap: Spacing.sm }}>
              {savedQuotes.map((q, idx) => (
                <Pressable
                  key={`${q.noteId}-${idx}`}
                  onPress={() => navigation.navigate('NoteEditor', { noteId: q.noteId })}
                  style={({ pressed }) => [
                    styles.quoteCard,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      borderLeftColor: q.clubColor || colors.accent,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={3}
                    style={[styles.quoteBody, { color: colors.text }]}
                  >
                    “{q.quote}”
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.quoteSource, { color: colors.textSecondary }]}
                  >
                    em {q.noteTitle}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* ── Sobre mim ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Ionicons name="sparkles-outline" size={18} color={colors.accent} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t('a.profile.aboutMe')}
              </Text>
            </View>
          </View>

          {user?.bio ? (
            <Text style={[styles.bioPreviewText, { color: colors.text }]}>
              {user.bio}
            </Text>
          ) : (
            <Pressable onPress={goEdit} hitSlop={6} accessibilityRole="button">
              <Text style={[styles.emptyBioText, { color: colors.textSecondary }]}>
                {t('a.profile.noBio')}{' '}
                <Text style={{ color: colors.accent, fontStyle: 'normal' }}>
                  {t('a.profile.addNow')}
                </Text>
              </Text>
            </Pressable>
          )}

          {interests.length > 0 ? (
            <View style={styles.interestChips}>
              {interests.map((interest) => (
                <View
                  key={interest}
                  style={[
                    styles.interestChip,
                    {
                      backgroundColor: colors.accentMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={INTEREST_ICON[interest] ?? 'bookmark-outline'}
                    size={14}
                    color={colors.accent}
                  />
                  <Text style={[styles.interestChipText, { color: colors.text }]}>
                    {t(`a.interest.${interest}`)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  gearBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 84,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  notesIcon: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  notesTitle: { fontSize: Typography.size.lg, fontFamily: Typography.fontFamily.display },
  notesSub: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  heroCard: {
    padding: 0,
    overflow: 'hidden',
    gap: 0,
  },
  heroBg: {
    height: 112,
  },
  heroBody: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    gap: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: -42,
    marginBottom: Spacing.md,
  },
  heroAvatarRing: {
    padding: 4,
    borderRadius: Radius.full,
  },
  editBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: Spacing.xl,
  },
  nickname: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  interestChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  interestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    height: 32,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  interestChipText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  userInfo: {
    flex: 1,
    gap: 4,
  },
  userName: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  userEmail: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  statsRow: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    justifyContent: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  statLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  sectionTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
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
  editBioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBioBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  editBioForm: {
    gap: Spacing.sm,
  },
  inputLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  bioInput: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  genreChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  genreChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  genreChipText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  editBioActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  cancelBtn: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  saveBtn: {
    minHeight: 44,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  bioPreviewBox: {
    gap: Spacing.md,
  },
  bioPreviewText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.displayRegular,
    fontStyle: 'italic',
    lineHeight: Typography.size.sm * 1.5,
  },
  emptyBioText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.xs * 1.45,
    fontStyle: 'italic',
  },
  previewGenresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  previewGenreTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  previewGenreText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  appearanceBlock: {
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  themeSegment: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  themeOption: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderRadius: Radius.sm + 2,
  },
  themeOptionText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  settingLabelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingLabel: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  settingSub: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    marginTop: 2,
  },
  quoteCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 4,
  },
  quoteBody: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.displayRegular,
    fontStyle: 'italic',
    lineHeight: Typography.size.sm * 1.45,
  },
  quoteSource: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
});

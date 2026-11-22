import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { useThemeStore, type ThemePreference } from '../../store/themeStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubInterest, ProfileStackParamList } from '../../types';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import ScreenHeader from '../../components/ui/ScreenHeader';

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  { value: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Claro', icon: 'sunny-outline' },
  { value: 'dark', label: 'Escuro', icon: 'moon-outline' },
];

const INTEREST_ICON: Record<
  ClubInterest,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  Games: 'game-controller-outline',
  Livros: 'book-outline',
  Filmes: 'film-outline',
};

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const themePreference = useThemeStore((st) => st.preference);
  const setThemePreference = useThemeStore((st) => st.setPreference);
  const { user, signOut } = useAuthStore();
  const { clubs } = useClubsStore();

  const goEdit = () => navigation.navigate('EditProfile');
  const interests = user?.club_interests ?? [];

  function handleSignOut() {
    Alert.alert('Sair da conta', 'Tem certeza que deseja sair do aplicativo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScreenHeader eyebrow="Sua conta" title="Perfil" />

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
                accessibilityLabel="Editar perfil"
                style={({ pressed }) => [
                  styles.editBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="create-outline" size={16} color={colors.text} />
                <Text style={[styles.editBtnText, { color: colors.text }]}>
                  Editar perfil
                </Text>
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
                {clubs.length === 1 ? 'Clube ativo' : 'Clubes ativos'}
              </Text>
            </View>
          </View>
        </View>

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
                Sobre mim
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
                Você ainda não escreveu uma biografia.{' '}
                <Text style={{ color: colors.accent, fontStyle: 'normal' }}>
                  Adicionar agora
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
                    {interest}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* ── Preferências do App ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Preferências
          </Text>

          {/* Aparência */}
          <View style={styles.appearanceBlock}>
            <View style={styles.settingLabelWithIcon}>
              <Ionicons
                name={isDark ? 'moon-outline' : 'sunny-outline'}
                size={20}
                color={colors.accent}
              />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Aparência
                </Text>
                <Text
                  style={[styles.settingSub, { color: colors.textSecondary }]}
                >
                  {themePreference === 'system'
                    ? `Automático (${isDark ? 'escuro' : 'claro'} agora)`
                    : themePreference === 'dark'
                      ? 'Sempre escuro'
                      : 'Sempre claro'}
                </Text>
              </View>
            </View>

            <View
              accessibilityRole="radiogroup"
              style={[
                styles.themeSegment,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              {THEME_OPTIONS.map((opt) => {
                const selected = themePreference === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setThemePreference(opt.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Tema ${opt.label}`}
                    style={[
                      styles.themeOption,
                      selected && { backgroundColor: colors.accent },
                    ]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={16}
                      color={selected ? colors.onAccent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.themeOptionText,
                        {
                          color: selected ? colors.onAccent : colors.textSecondary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Versão */}
          <View
            style={[
              styles.settingRow,
              { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
            ]}
          >
            <View style={styles.settingLabelWithIcon}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.textSecondary}
              />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Versão do Aplicativo
                </Text>
                <Text
                  style={[
                    styles.settingSub,
                    { color: colors.textSecondary },
                  ]}
                >
                  1.0.0 (MVP)
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Botão de Sair ── */}
        <Button
          label="Sair da Conta"
          variant="secondary"
          onPress={handleSignOut}
          leftIcon={
            <Ionicons name="log-out-outline" size={18} color={colors.error} />
          }
          style={{ borderColor: `${colors.error}50` }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 44,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: 4,
  },
  editBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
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
});

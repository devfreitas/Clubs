import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import Button from '../../components/ui/Button';

const PREDEFINED_GENRES = [
  'Ficção Literária',
  'Filosofia',
  'História',
  'Poesia',
  'Cinema Clássico',
  'Não-Ficção',
  'Ficção Científica',
  'Ensaios',
  'Biografia',
];

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const { user, signOut, setUser } = useAuthStore();
  const { clubs } = useClubsStore();

  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState(user?.bio || '');
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    user?.favorite_genres || []
  );
  const [savingBio, setSavingBio] = useState(false);

  const getInitials = (name?: string | null) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

  function toggleGenre(genre: string) {
    if (selectedGenres.includes(genre)) {
      setSelectedGenres(selectedGenres.filter((g) => g !== genre));
    } else {
      setSelectedGenres([...selectedGenres, genre]);
    }
  }

  async function handleSaveBio() {
    if (!user) return;
    setSavingBio(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({
          bio: bioInput.trim() || null,
          favorite_genres: selectedGenres,
        })
        .eq('id', user.id);

      if (error) {
        // Se a coluna ainda não existir no Supabase, avisa com elegância
        Alert.alert(
          'Perfil Atualizado Localmente',
          'Sua bio foi salva no aplicativo. Caso queira persistir em nuvem, aplique a migration em supabase/member_profile.sql.'
        );
      } else {
        Alert.alert('Sucesso', 'Seu perfil foi atualizado com sucesso!');
      }

      setUser({
        ...user,
        bio: bioInput.trim() || null,
        favorite_genres: selectedGenres,
      });
      setIsEditingBio(false);
    } catch (err) {
      console.error(err);
      Alert.alert('Erro', 'Não foi possível salvar a apresentação.');
    } finally {
      setSavingBio(false);
    }
  }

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
        {/* ── Cabeçalho do Perfil ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.userHeader}>
            <View
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: `${colors.accent}20`,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.accent }]}>
                {getInitials(user?.full_name)}
              </Text>
            </View>

            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.text }]}>
                {user?.full_name || 'Leitor'}
              </Text>
              <Text
                style={[styles.userEmail, { color: colors.textSecondary }]}
              >
                {user?.email}
              </Text>
            </View>
          </View>

          {/* Estatística rápida */}
          <View
            style={[
              styles.statsRow,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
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

        {/* ── Apresentação nos Clubes (Bio & Interesses) ── */}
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
                Apresentação nos Clubes
              </Text>
            </View>

            {!isEditingBio && (
              <Pressable
                onPress={() => setIsEditingBio(true)}
                style={({ pressed }) => [
                  styles.editBioBtn,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
                hitSlop={8}
              >
                <Ionicons name="pencil-outline" size={14} color={colors.accent} />
                <Text style={[styles.editBioBtnText, { color: colors.accent }]}>
                  Editar
                </Text>
              </Pressable>
            )}
          </View>

          {isEditingBio ? (
            <View style={styles.editBioForm}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Sua biografia literária ou interesses pessoais:
              </Text>
              <TextInput
                placeholder="Ex: Leitor de clássicos e ficção científica. Gosto de debater Machado, Orwell e cinema europeu."
                placeholderTextColor={colors.textDisabled}
                value={bioInput}
                onChangeText={setBioInput}
                multiline
                maxLength={300}
                style={[
                  styles.bioInput,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />

              <Text
                style={[
                  styles.inputLabel,
                  { color: colors.textSecondary, marginTop: Spacing.sm },
                ]}
              >
                Gêneros e temas de maior afinidade:
              </Text>
              <View style={styles.genreChipsWrap}>
                {PREDEFINED_GENRES.map((g) => {
                  const selected = selectedGenres.includes(g);
                  return (
                    <Pressable
                      key={g}
                      onPress={() => toggleGenre(g)}
                      style={[
                        styles.genreChip,
                        selected
                          ? {
                              backgroundColor: `${colors.accent}25`,
                              borderColor: colors.accent,
                            }
                          : {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: colors.border,
                            },
                      ]}
                    >
                      <Text
                        style={[
                          styles.genreChipText,
                          {
                            color: selected ? colors.accent : colors.textSecondary,
                          },
                        ]}
                      >
                        {selected ? `✓ ${g}` : g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.editBioActionsRow}>
                <Pressable
                  onPress={() => {
                    setBioInput(user?.bio || '');
                    setSelectedGenres(user?.favorite_genres || []);
                    setIsEditingBio(false);
                  }}
                  style={styles.cancelBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
                    Cancelar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSaveBio}
                  disabled={savingBio}
                  style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                  hitSlop={8}
                >
                  {savingBio ? (
                    <ActivityIndicator size="small" color="#0F0D0B" />
                  ) : (
                    <Text style={styles.saveBtnText}>Salvar Apresentação</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.bioPreviewBox}>
              {user?.bio ? (
                <Text style={[styles.bioPreviewText, { color: colors.text }]}>
                  "{user.bio}"
                </Text>
              ) : (
                <Text style={[styles.emptyBioText, { color: colors.textSecondary }]}>
                  Nenhuma biografia definida. Adicione para que os outros membros conheçam seus gostos e interesses.
                </Text>
              )}

              {user?.favorite_genres && user.favorite_genres.length > 0 && (
                <View style={styles.previewGenresRow}>
                  {user.favorite_genres.map((g, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.previewGenreTag,
                        {
                          backgroundColor: `${colors.accent}15`,
                          borderColor: `${colors.accent}30`,
                        },
                      ]}
                    >
                      <Text style={[styles.previewGenreText, { color: colors.accent }]}>
                        {g}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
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

          {/* Modo do Tema */}
          <View style={styles.settingRow}>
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
                  style={[
                    styles.settingSub,
                    { color: colors.textSecondary },
                  ]}
                >
                  {isDark ? 'Modo Escuro (Editorial)' : 'Modo Claro'}
                </Text>
              </View>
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
  container: {
    flex: 1,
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
    color: '#0F0D0B',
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

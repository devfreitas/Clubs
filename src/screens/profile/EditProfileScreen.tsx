import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { uploadProfileImage } from '../../lib/api';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { CLUB_INTERESTS } from '../../types';
import type { ClubInterest, ProfileStackParamList } from '../../types';
import Avatar from '../../components/ui/Avatar';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';

type Props = NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>;

const BIO_MAX = 300;
const NICKNAME_MAX = 24;

const INTEREST_META: Record<
  ClubInterest,
  { icon: React.ComponentProps<typeof Ionicons>['name']; hint: string }
> = {
  Games: { icon: 'game-controller-outline', hint: 'Jogos' },
  Livros: { icon: 'book-outline', hint: 'Leitura' },
  Filmes: { icon: 'film-outline', hint: 'Cinema' },
};

/** Estado de uma imagem editável: a URL atual, ou uma nova escolhida no aparelho. */
interface ImageDraft {
  uri: string | null;
  /** true quando a pessoa escolheu outra foto ou removeu a atual. */
  changed: boolean;
}

export default function EditProfileScreen({ navigation }: Props) {
  const tabInset = useTabBarInset();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuthStore();

  const [avatar, setAvatar] = useState<ImageDraft>({
    uri: user?.avatar_url ?? null,
    changed: false,
  });
  const [background, setBackground] = useState<ImageDraft>({
    uri: user?.background_url ?? null,
    changed: false,
  });
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [interests, setInterests] = useState<ClubInterest[]>(
    user?.club_interests ?? []
  );
  const [saving, setSaving] = useState(false);

  const nicknameTrimmed = nickname.trim();
  const nicknameError =
    nicknameTrimmed.length > 0 && nicknameTrimmed.length < 2
      ? 'O apelido precisa ter ao menos 2 caracteres.'
      : undefined;

  const dirty = useMemo(() => {
    const sameInterests =
      interests.length === (user?.club_interests ?? []).length &&
      interests.every((i) => (user?.club_interests ?? []).includes(i));
    return (
      avatar.changed ||
      background.changed ||
      nicknameTrimmed !== (user?.nickname ?? '') ||
      bio.trim() !== (user?.bio ?? '') ||
      !sameInterests
    );
  }, [avatar.changed, background.changed, nicknameTrimmed, bio, interests, user]);

  // Confirma antes de sair com alterações não salvas
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (!dirty || saving) return;
      e.preventDefault();
      Alert.alert(
        'Descartar alterações?',
        'Você tem alterações que ainda não foram salvas.',
        [
          { text: 'Continuar editando', style: 'cancel' },
          {
            text: 'Descartar',
            style: 'destructive',
            onPress: () => navigation.dispatch(e.data.action),
          },
        ]
      );
    });
  }, [navigation, dirty, saving]);

  const pickImage = useCallback(
    async (aspect: [number, number], onPick: (uri: string) => void) => {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect,
          quality: 0.75,
        });
        if (!result.canceled && result.assets[0]?.uri) {
          onPick(result.assets[0].uri);
        }
      } catch {
        Alert.alert(
          'Não foi possível abrir a galeria',
          'Verifique a permissão de acesso às fotos nos ajustes do aparelho.'
        );
      }
    },
    []
  );

  function toggleInterest(interest: ClubInterest) {
    setInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : [...prev, interest]
    );
  }

  async function handleSave() {
    if (!user || nicknameError) return;
    setSaving(true);
    try {
      let avatarUrl = user.avatar_url ?? null;
      let backgroundUrl = user.background_url ?? null;

      if (avatar.changed) {
        avatarUrl = avatar.uri
          ? await uploadProfileImage(user.id, 'avatar', avatar.uri)
          : null;
      }
      if (background.changed) {
        backgroundUrl = background.uri
          ? await uploadProfileImage(user.id, 'background', background.uri)
          : null;
      }

      const patch = {
        nickname: nicknameTrimmed || null,
        bio: bio.trim() || null,
        club_interests: interests,
        avatar_url: avatarUrl,
        background_url: backgroundUrl,
      };

      const { error } = await supabase
        .from('users')
        .update(patch)
        .eq('id', user.id);

      if (error) throw error;

      setUser({ ...user, ...patch });
      // `dirty` ainda é true neste render; `saving` já libera o beforeRemove.
      navigation.goBack();
    } catch (err: any) {
      const message: string = err?.message ?? 'Erro desconhecido.';
      const missingSetup = /column|bucket|not found|policy/i.test(message);
      Alert.alert(
        'Não foi possível salvar',
        missingSetup
          ? `${message}\n\nVerifique se a migration supabase/profile_v2.sql foi aplicada.`
          : message
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Background + foto ── */}
        <View>
          <Pressable
            onPress={() =>
              pickImage([16, 9], (uri) => setBackground({ uri, changed: true }))
            }
            accessibilityRole="button"
            accessibilityLabel="Alterar imagem de fundo"
            style={[
              styles.background,
              {
                backgroundColor: colors.accentMuted,
                borderColor: colors.border,
              },
            ]}
          >
            {background.uri ? (
              <Image
                source={{ uri: background.uri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.backgroundEmpty}>
                <Ionicons
                  name="image-outline"
                  size={24}
                  color={colors.textSecondary}
                />
                <Text
                  style={[
                    styles.backgroundEmptyText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Adicionar imagem de fundo
                </Text>
              </View>
            )}

            <View
              style={[
                styles.pillBtn,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Ionicons name="camera-outline" size={14} color={colors.text} />
              <Text style={[styles.pillBtnText, { color: colors.text }]}>
                {background.uri ? 'Trocar' : 'Escolher'}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() =>
              pickImage([1, 1], (uri) => setAvatar({ uri, changed: true }))
            }
            accessibilityRole="button"
            accessibilityLabel="Alterar foto de perfil"
            style={styles.avatarWrap}
          >
            <View
              style={[styles.avatarRing, { backgroundColor: colors.background }]}
            >
              <Avatar uri={avatar.uri} name={user?.full_name} size={96} borderWidth={2} />
            </View>
            <View
              style={[
                styles.cameraBadge,
                { backgroundColor: colors.accent, borderColor: colors.background },
              ]}
            >
              <Ionicons name="camera" size={14} color={colors.onAccent} />
            </View>
          </Pressable>
        </View>

        <View style={styles.removeRow}>
          {avatar.uri ? (
            <Pressable
              onPress={() => setAvatar({ uri: null, changed: true })}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.removeText, { color: colors.textSecondary }]}>
                Remover foto
              </Text>
            </Pressable>
          ) : null}
          {background.uri ? (
            <Pressable
              onPress={() => setBackground({ uri: null, changed: true })}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.removeText, { color: colors.textSecondary }]}>
                Remover fundo
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* ── Campos ── */}
        <View style={styles.form}>
          <View style={styles.nameBlock}>
            <Text style={[styles.nameLabel, { color: colors.textSecondary }]}>
              Nome
            </Text>
            <Text style={[styles.nameValue, { color: colors.text }]}>
              {user?.full_name || 'Leitor'}
            </Text>
          </View>

          <Input
            label="Apelido"
            icon="at-outline"
            placeholder="Como você é chamado no chat"
            value={nickname}
            onChangeText={setNickname}
            maxLength={NICKNAME_MAX}
            autoCapitalize="none"
            autoCorrect={false}
            error={nicknameError}
            hint="Aparece no chat dos seus clubes. Não substitui o seu nome."
          />

          <Input
            label="Biografia"
            placeholder="Conte um pouco sobre você, o que gosta de ler, assistir ou jogar."
            value={bio}
            onChangeText={setBio}
            maxLength={BIO_MAX}
            multiline
            hint={`${bio.length}/${BIO_MAX}`}
          />

          {/* ── Interesses ── */}
          <View style={styles.interestsBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              Interesses em clubes
            </Text>
            <View style={styles.interestsRow}>
              {CLUB_INTERESTS.map((interest) => {
                const selected = interests.includes(interest);
                const meta = INTEREST_META[interest];
                return (
                  <Pressable
                    key={interest}
                    onPress={() => toggleInterest(interest)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={interest}
                    style={({ pressed }) => [
                      styles.interestCard,
                      {
                        backgroundColor: selected
                          ? colors.accentMuted
                          : colors.surfaceElevated,
                        borderColor: selected ? colors.accent : colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color={colors.accent}
                        style={styles.interestCheck}
                      />
                    ) : null}
                    <Ionicons
                      name={meta.icon}
                      size={26}
                      color={selected ? colors.accent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.interestLabel,
                        { color: selected ? colors.text : colors.textSecondary },
                      ]}
                    >
                      {interest}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ── Rodapé fixo ── */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, Spacing.md),
          },
        ]}
      >
        <Button
          label="Salvar alterações"
          onPress={handleSave}
          loading={saving}
          disabled={!dirty || !!nicknameError}
          size="lg"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing['3xl'],
  },
  background: {
    height: 148,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backgroundEmpty: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  backgroundEmptyText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  pillBtn: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillBtnText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  avatarWrap: {
    marginTop: -48,
    marginLeft: Spacing.lg,
    alignSelf: 'flex-start',
  },
  avatarRing: {
    padding: 4,
    borderRadius: Radius.full,
  },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeRow: {
    flexDirection: 'row',
    gap: Spacing.xl,
    marginTop: Spacing.sm,
    marginLeft: Spacing.lg,
    minHeight: 20,
  },
  removeText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    textDecorationLine: 'underline',
  },
  form: {
    marginTop: Spacing.xl,
    gap: Spacing.xl,
  },
  nameBlock: {
    gap: 2,
  },
  nameLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.3,
  },
  nameValue: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  interestsBlock: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.3,
  },
  interestsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  interestCard: {
    flex: 1,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  interestCheck: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
  },
  interestLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  Switch,
} from 'react-native';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import LoadingMark from '../../components/ui/LoadingMark';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { supabase } from '../../lib/supabase';
import { setClubCover } from '../../lib/api';
import { t, useLang } from '../../i18n';
import { SUGGESTED_CLUB_TYPES, clubTypeLabel, themeColorName, makeClubSchema } from '../../lib/clubLabels';
import { FEATURE_KEYS, FEATURE_ICONS, defaultFeatures, resolveFeatures, cyclesNameKey, type ClubFeatures, type FeatureKey } from '../../lib/clubFeatures';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import ClubCoverPicker from '../../components/clubs/ClubCoverPicker';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';

const THEME_COLORS = [
  { name: 'Âmbar', hex: '#C9A84C' },
  { name: 'Terracota', hex: '#B85D43' },
  { name: 'Esmeralda', hex: '#3D7A5D' },
  { name: 'Noturno', hex: '#3D5A80' },
  { name: 'Borgonha', hex: '#7D3A4B' },
  { name: 'Café', hex: '#6E503B' },
];

type FormData = z.infer<ReturnType<typeof makeClubSchema>>;
type Props = NativeStackScreenProps<ClubsStackParamList, 'EditClub'>;

export default function EditClubScreen({ route, navigation }: Props) {
  const lang = useLang();
  const schema = React.useMemo(() => makeClubSchema(z), [lang]);
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { fetchClubs } = useClubsStore();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedColor, setSelectedColor] = useState(THEME_COLORS[0].hex);
  const [serverError, setServerError] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [originalCover, setOriginalCover] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const currentType = useWatch({ control, name: 'type' });

  // Funcionalidades: seguem o tipo até o organizador personalizar
  const [feat, setFeat] = useState<ClubFeatures>(() => defaultFeatures(null));
  const [featCustom, setFeatCustom] = useState(false);
  useEffect(() => {
    if (!featCustom && currentType) setFeat(defaultFeatures(currentType));
  }, [currentType, featCustom]);

  function toggleFeature(key: FeatureKey, value: boolean) {
    setFeatCustom(true);
    setFeat((f) => ({ ...f, [key]: value }));
  }
  function resetFeatures() {
    setFeatCustom(false);
    setFeat(defaultFeatures(currentType));
  }

  useEffect(() => {
    async function loadClub() {
      try {
        const { data: club, error } = await supabase
          .from('clubs')
          .select('*')
          .eq('id', clubId)
          .single();

        if (error) throw error;

        if (club) {
          reset({
            name: club.name,
            type: club.type || 'Livro',
            current_material: club.current_material || '',
            description: club.description || '',
          });
          if (club.color) setSelectedColor(club.color);
          if (club.features) {
            setFeat(resolveFeatures(club.type, club.features));
            setFeatCustom(true);
          }
          setCoverUri(club.cover_url ?? null);
          setOriginalCover(club.cover_url ?? null);
        }

        // Verifica papel do usuário
        if (user) {
          const { data: member } = await supabase
            .from('club_members')
            .select('role')
            .eq('club_id', clubId)
            .eq('user_id', user.id)
            .single();

          setIsAdmin(member?.role === 'admin' || club.created_by === user.id);
        }
      } catch (err: any) {
        console.error('Erro ao carregar dados do clube:', err);
      } finally {
        setLoading(false);
      }
    }

    loadClub();
  }, [clubId, user, reset]);

  async function onSubmit(data: FormData) {
    setServerError(null);
    try {
      const { error } = await supabase
        .from('clubs')
        .update({
          name: data.name.trim(),
          type: data.type.trim(),
          color: selectedColor,
          current_material: data.current_material?.trim() || null,
          description: data.description?.trim() || null,
          features: featCustom ? feat : null,
        })
        .eq('id', clubId);

      if (error) throw error;

      if (coverUri !== originalCover) {
        if (coverUri) {
          await setClubCover(clubId, coverUri);
        } else {
          const { error: rmErr } = await supabase
            .from('clubs')
            .update({ cover_url: null })
            .eq('id', clubId);
          if (rmErr) throw rmErr;
        }
      }
      await fetchClubs();
      navigation.goBack();
    } catch (err: any) {
      setServerError(err.message || t('b.edit.updateError'));
    }
  }

  function handleLeaveClub() {
    Alert.alert(
      t('b.edit.leaveTitle'),
      t('club.leaveConfirm'),
      [
        { text: t('b.common.cancel'), style: 'cancel' },
        {
          text: t('b.edit.leaveYes'),
          style: 'destructive',
          onPress: async () => {
            if (!user) return;
            try {
              await supabase
                .from('club_members')
                .delete()
                .eq('club_id', clubId)
                .eq('user_id', user.id);

              await fetchClubs();
              navigation.navigate('ClubList');
            } catch {
              Alert.alert(t('b.common.error'), t('b.edit.leaveError'));
            }
          },
        },
      ]
    );
  }

  function handleDeleteClub() {
    Alert.alert(
      t('b.edit.deleteTitle'),
      t('b.edit.deleteBody'),
      [
        { text: t('b.common.cancel'), style: 'cancel' },
        {
          text: t('b.edit.deleteYes'),
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.from('clubs').delete().eq('id', clubId);
              await fetchClubs();
              navigation.navigate('ClubList');
            } catch {
              Alert.alert(t('b.common.error'), t('b.edit.deleteError'));
            }
          },
        },
      ]
    );
  }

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
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topInset, paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            {t('b.edit.title')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t('b.edit.subtitle')}
          </Text>
        </View>

        {isAdmin ? (
          <ClubCoverPicker uri={coverUri} onChange={setCoverUri} color={selectedColor} />
        ) : null}

        {isAdmin ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Nome */}
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={t('b.form.nameReq')}
                  placeholder={t('b.form.namePh')}
                  returnKeyType="next"
                  onChangeText={onChange}
                  onBlur={onBlur}
                  value={value}
                  error={errors.name?.message}
                />
              )}
            />

            {/* Tipo do Clube */}
            <View style={styles.sectionGap}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: colors.textSecondary },
                ]}
              >
                {t('b.form.type')}
              </Text>

              <View style={styles.chipsRow}>
                {SUGGESTED_CLUB_TYPES.map((ty) => {
                  const isSelected = currentType === ty;
                  return (
                    <Pressable
                      key={ty}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setValue('type', ty)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: isSelected
                            ? `${selectedColor}22`
                            : colors.surfaceElevated,
                          borderColor: isSelected
                            ? selectedColor
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: isSelected
                              ? selectedColor
                              : colors.textSecondary,
                            fontFamily: isSelected
                              ? Typography.fontFamily.bodyBold
                              : Typography.fontFamily.bodyMedium,
                          },
                        ]}
                      >
                        {clubTypeLabel(ty)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Controller
                control={control}
                name="type"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    placeholder={t('b.form.typePhEdit')}
                    returnKeyType="next"
                    onChangeText={onChange}
                    onBlur={onBlur}
                    value={value}
                    error={errors.type?.message}
                  />
                )}
              />
            </View>

            {/* Seletor de Cores */}
            <View style={styles.sectionGap}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: colors.textSecondary },
                ]}
              >
                {t('b.form.colorEdit')}
              </Text>
              <View style={styles.colorsRow}>
                {THEME_COLORS.map((c) => {
                  const isSelected = selectedColor === c.hex;
                  return (
                    <Pressable
                      key={c.hex}
                      onPress={() => setSelectedColor(c.hex)}
                      accessibilityRole="radio"
                      accessibilityLabel={themeColorName(c.hex)}
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.colorCircle,
                        { backgroundColor: c.hex },
                        isSelected && {
                          borderColor: colors.text,
                          borderWidth: 2.5,
                          transform: [{ scale: 1.15 }],
                        },
                      ]}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={16} color="#FFF" />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Material Atual */}
            <Controller
              control={control}
              name="current_material"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={t('b.form.materialEdit')}
                  placeholder={t('b.form.materialPh')}
                  returnKeyType="next"
                  onChangeText={onChange}
                  onBlur={onBlur}
                  value={value}
                />
              )}
            />

            {/* Descrição */}
            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={t('b.form.descEdit')}
                  placeholder={t('b.form.descPhEdit')}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={{ height: 80, paddingTop: Spacing.sm }}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  value={value}
                />
              )}
            />

            {/* Funcionalidades do clube */}
            <View style={styles.sectionGap}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {t('club.features.title')}
              </Text>
              <Text style={{ color: colors.textSecondary, fontFamily: Typography.fontFamily.body, fontSize: Typography.size.sm, lineHeight: 19, marginBottom: Spacing.xs }}>
                {t('club.features.hint')}
              </Text>
              {FEATURE_KEYS.map((key) => (
                <View key={key} style={[styles.featRow, { borderColor: colors.border }]}>
                  <Ionicons name={FEATURE_ICONS[key] as any} size={20} color={colors.text} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontFamily: Typography.fontFamily.bodyMedium, fontSize: Typography.size.md }}>
                      {key === 'cycles' ? t(cyclesNameKey(currentType)) : t(`club.features.${key}`)}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontFamily: Typography.fontFamily.body, fontSize: Typography.size.xs, lineHeight: 16 }}>
                      {t(`club.features.${key}.desc`)}
                    </Text>
                  </View>
                  <Switch
                    value={feat[key]}
                    onValueChange={(v) => toggleFeature(key, v)}
                    trackColor={{ true: selectedColor, false: colors.border }}
                    accessibilityLabel={t(`club.features.${key}`)}
                  />
                </View>
              ))}
              {featCustom ? (
                <Pressable onPress={resetFeatures} accessibilityRole="button" style={{ paddingVertical: Spacing.sm, minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ color: selectedColor, fontFamily: Typography.fontFamily.bodyMedium, fontSize: Typography.size.sm }}>
                    {t('club.features.reset', { type: currentType || '' })}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {serverError && (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: `${colors.error}18`,
                    borderColor: `${colors.error}44`,
                  },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {serverError}
                </Text>
              </View>
            )}

            <Button
              label={t('b.edit.save')}
              onPress={() => handleSubmit(onSubmit)()}
              loading={isSubmitting}
              style={{ marginTop: Spacing.xs }}
            />
          </View>
        ) : null}

        {/* ── Zona de Ações de Associação / Perigo ── */}
        <View style={styles.dangerZone}>
          <Button
            label={t('b.edit.leaveBtn')}
            variant="secondary"
            onPress={handleLeaveClub}
            leftIcon={
              <Ionicons
                name="exit-outline"
                size={18}
                color={colors.error}
              />
            }
            style={{ borderColor: `${colors.error}44` }}
          />

          {isAdmin && (
            <Button
              label={t('b.edit.deleteBtn')}
              variant="secondary"
              onPress={handleDeleteClub}
              leftIcon={
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={colors.error}
                />
              }
              style={{
                backgroundColor: `${colors.error}15`,
                borderColor: colors.error,
              }}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.xs,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
  },
  subtitle: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.5,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  featRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionGap: {
    gap: Spacing.xs,
  },
  sectionLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.3,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: Typography.size.xs,
  },
  colorsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  colorCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  dangerZone: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
});

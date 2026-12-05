import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
} from 'react-native';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { createClub, setClubCover } from '../../lib/api';
import { readableOn } from '../../lib/colorUtils';
import { useClubsStore } from '../../store/clubsStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import ClubCoverPicker from '../../components/clubs/ClubCoverPicker';
import AuthErrorBox from '../../components/auth/AuthErrorBox';
import { useTabBarInset } from '../../hooks/useTabBarInset';

export const THEME_COLORS = [
  { name: 'Âmbar', hex: '#C9A84C' },
  { name: 'Terracota', hex: '#B85D43' },
  { name: 'Esmeralda', hex: '#3D7A5D' },
  { name: 'Noturno', hex: '#3D5A80' },
  { name: 'Borgonha', hex: '#7D3A4B' },
  { name: 'Café', hex: '#6E503B' },
];

const SUGGESTED_TYPES = ['Livro', 'Cinema', 'Séries', 'Games', 'Música', 'Livre'];

const schema = z.object({
  name: z
    .string()
    .min(3, 'O nome deve ter no mínimo 3 caracteres')
    .max(50, 'Máximo de 50 caracteres'),
  type: z.string().min(2, 'Informe o tipo do clube'),
  current_material: z.string().optional(),
  description: z.string().max(400, 'Máximo de 400 caracteres').optional(),
});

type FormData = z.infer<typeof schema>;
type Props = NativeStackScreenProps<ClubsStackParamList, 'CreateClub'>;

export default function CreateClubScreen({ navigation }: Props) {
  const tabInset = useTabBarInset();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fetchClubs } = useClubsStore();
  const [selectedColor, setSelectedColor] = useState(THEME_COLORS[0].hex);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'Livro' },
  });

  const currentType = useWatch({ control, name: 'type' });
  const description = useWatch({ control, name: 'description' }) ?? '';

  async function onSubmit(data: FormData) {
    setCustomError(null);
    try {
      const newClubId = await createClub({
        name: data.name.trim(),
        description: data.description?.trim(),
        type: data.type.trim(),
        color: selectedColor,
        current_material: data.current_material?.trim(),
      });

      // A foto é enviada depois: o clube só existe (e a pessoa só vira
      // organizadora) após o create_club. Se falhar, o clube já está criado.
      if (coverUri) {
        try {
          await setClubCover(newClubId, coverUri);
        } catch {
          Alert.alert(
            'Clube criado',
            'Não foi possível enviar a foto agora. Você pode adicioná-la depois em Configurações do clube.'
          );
        }
      }

      await fetchClubs();
      navigation.replace('ClubHub', { clubId: newClubId });
    } catch (err: any) {
      setCustomError(err.message || 'Erro ao criar o clube. Tente novamente.');
    }
  }

  const submit = () => {
    void handleSubmit(onSubmit)();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Crie um espaço sob medida para reunir seu grupo e marcar os encontros.
        </Text>

        <ClubCoverPicker uri={coverUri} onChange={setCoverUri} color={selectedColor} />

        {/* ── Nome ── */}
        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Nome do clube"
              placeholder="Ex: Clube do Livro da Vila"
              autoCapitalize="words"
              returnKeyType="next"
              maxLength={50}
              onChangeText={onChange}
              onBlur={onBlur}
              value={value}
              error={errors.name?.message}
            />
          )}
        />

        {/* ── Tipo ── */}
        <View style={styles.group}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            Tipo do clube
          </Text>
          <View style={styles.chipsRow}>
            {SUGGESTED_TYPES.map((t) => {
              const isSelected = currentType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setValue('type', t, { shouldValidate: true })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected
                        ? `${selectedColor}26`
                        : colors.surfaceElevated,
                      borderColor: isSelected ? selectedColor : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: isSelected ? colors.text : colors.textSecondary,
                        fontFamily: isSelected
                          ? Typography.fontFamily.bodySemiBold
                          : Typography.fontFamily.bodyMedium,
                      },
                    ]}
                  >
                    {t}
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
                placeholder="Ou digite um tipo personalizado"
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.type?.message}
              />
            )}
          />
        </View>

        {/* ── Cor ── */}
        <View style={styles.group}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            Cor do clube
          </Text>
          <View style={styles.colorsRow}>
            {THEME_COLORS.map((c) => {
              const isSelected = selectedColor === c.hex;
              return (
                <Pressable
                  key={c.hex}
                  onPress={() => setSelectedColor(c.hex)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={c.name}
                  hitSlop={4}
                  style={[
                    styles.colorCircle,
                    { backgroundColor: c.hex },
                    isSelected && { borderColor: colors.text, borderWidth: 3 },
                  ]}
                >
                  {isSelected ? (
                    <Ionicons name="checkmark" size={20} color={readableOn(c.hex)} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Material inicial ── */}
        <Controller
          control={control}
          name="current_material"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Tema ou material inicial (opcional)"
              placeholder="Ex: Dom Casmurro — Machado de Assis"
              icon="bookmark-outline"
              returnKeyType="next"
              onChangeText={onChange}
              onBlur={onBlur}
              value={value}
            />
          )}
        />

        {/* ── Descrição ── */}
        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Descrição ou regras (opcional)"
              placeholder="Ex: Encontros quinzenais aos sábados para discutir capítulos."
              multiline
              maxLength={400}
              onChangeText={onChange}
              onBlur={onBlur}
              value={value}
              error={errors.description?.message}
              hint={`${description.length}/400`}
            />
          )}
        />

        {customError ? <AuthErrorBox message={customError} /> : null}
      </ScrollView>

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
        <Button label="Criar clube" onPress={submit} loading={isSubmitting} size="lg" />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing['3xl'],
    gap: Spacing.xl,
  },
  intro: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * 1.5,
  },
  group: {
    gap: Spacing.sm,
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
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: Spacing.lg,
    justifyContent: 'center',
    borderRadius: Radius.full,
    borderWidth: 1.5,
  },
  chipText: {
    fontSize: Typography.size.md,
  },
  colorsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  colorCircle: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

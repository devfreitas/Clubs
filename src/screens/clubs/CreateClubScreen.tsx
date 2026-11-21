import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { createClub } from '../../lib/api';
import { useClubsStore } from '../../store/clubsStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';

const THEME_COLORS = [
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
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;
type Props = NativeStackScreenProps<ClubsStackParamList, 'CreateClub'>;

export default function CreateClubScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { fetchClubs } = useClubsStore();
  const [selectedColor, setSelectedColor] = useState(THEME_COLORS[0].hex);
  const [customError, setCustomError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: 'Livro',
    },
  });

  const currentType = watch('type');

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

      // Atualiza a lista em segundo plano
      await fetchClubs();

      // Substitui a rota atual para ir direto ao hub do novo clube
      navigation.replace('ClubHub', { clubId: newClubId });
    } catch (err: any) {
      setCustomError(err.message || 'Erro ao criar o clube. Tente novamente.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Novo Clube
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Crie um espaço sob medida para reunir seu grupo e marcar os encontros.
          </Text>
        </View>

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
                label="Nome do clube *"
                placeholder="Ex: Clube do Livro da Vila"
                autoCapitalize="words"
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.name?.message}
              />
            )}
          />

          {/* Tipo do Clube (Chips + Input) */}
          <View style={styles.sectionGap}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              Tipo do clube
            </Text>

            <View style={styles.chipsRow}>
              {SUGGESTED_TYPES.map((t) => {
                const isSelected = currentType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setValue('type', t)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected
                          ? `${selectedColor}22`
                          : colors.surfaceElevated,
                        borderColor: isSelected ? selectedColor : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: isSelected ? selectedColor : colors.textSecondary,
                          fontFamily: isSelected
                            ? Typography.fontFamily.bodyBold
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

          {/* Seletor de Cores */}
          <View style={styles.sectionGap}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              Identidade visual (cor tema)
            </Text>
            <View style={styles.colorsRow}>
              {THEME_COLORS.map((c) => {
                const isSelected = selectedColor === c.hex;
                return (
                  <Pressable
                    key={c.hex}
                    onPress={() => setSelectedColor(c.hex)}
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

          {/* Material Atual Inicial */}
          <Controller
            control={control}
            name="current_material"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Tema ou material inicial (opcional)"
                placeholder="Ex: Dom Casmurro — Machado de Assis"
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
                label="Descrição ou regras (opcional)"
                placeholder="Ex: Encontros quinzenais aos sábados para discutir capítulos."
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

          {customError && (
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
                {customError}
              </Text>
            </View>
          )}

          <Button
            label="Criar Clube"
            onPress={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
  submitBtn: {
    marginTop: Spacing.xs,
  },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';

const schema = z.object({
  title: z
    .string()
    .min(3, 'O título deve ter no mínimo 3 caracteres')
    .max(80, 'Máximo de 80 caracteres'),
  dateStr: z
    .string()
    .regex(
      /^\d{2}\/\d{2}\/\d{4}$/,
      'Data deve estar no formato DD/MM/AAAA'
    ),
  timeStr: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Horário deve estar no formato HH:MM'),
  location: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;
type Props = NativeStackScreenProps<ClubsStackParamList, 'CreateEvent'>;

export default function CreateEventScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const [serverError, setServerError] = useState<string | null>(null);

  // Sugestão de data padrão: hoje + 7 dias
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 7);
  const defaultDateStr = `${String(defaultDate.getDate()).padStart(2, '0')}/${String(
    defaultDate.getMonth() + 1
  ).padStart(2, '0')}/${defaultDate.getFullYear()}`;

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      dateStr: defaultDateStr,
      timeStr: '19:00',
    },
  });

  async function onSubmit(data: FormData) {
    setServerError(null);

    // Converte DD/MM/AAAA e HH:MM para ISO string
    const [day, month, year] = data.dateStr.split('/').map(Number);
    const [hours, minutes] = data.timeStr.split(':').map(Number);
    const eventDate = new Date(year, month - 1, day, hours, minutes);

    if (isNaN(eventDate.getTime())) {
      setServerError('Data ou horário inválido.');
      return;
    }

    try {
      const { data: createdEvent, error } = await supabase
        .from('events')
        .insert({
          club_id: clubId,
          title: data.title.trim(),
          date: eventDate.toISOString(),
          location: data.location?.trim() || null,
          description: data.description?.trim() || null,
          created_by: user?.id,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Adiciona o criador automaticamente com presença confirmada
      if (user && createdEvent) {
        await supabase.from('rsvps').insert({
          event_id: createdEvent.id,
          user_id: user.id,
          status: 'going',
        });
      }

      navigation.goBack();
    } catch (err: any) {
      setServerError(err.message || 'Erro ao criar o encontro.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Agendar Encontro
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Defina o tema da rodada, a data e o local para reunir os membros.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Título */}
          <Controller
            control={control}
            name="title"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Título do Encontro *"
                placeholder="Ex: Discussão dos capítulos 1 a 5"
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.title?.message}
              />
            )}
          />

          {/* Data e Hora em linha */}
          <View style={styles.dateTimeRow}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="dateStr"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Data (DD/MM/AAAA) *"
                    placeholder="25/11/2026"
                    keyboardType="numeric"
                    returnKeyType="next"
                    onChangeText={onChange}
                    onBlur={onBlur}
                    value={value}
                    error={errors.dateStr?.message}
                  />
                )}
              />
            </View>

            <View style={{ width: 120 }}>
              <Controller
                control={control}
                name="timeStr"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Hora (HH:MM) *"
                    placeholder="19:30"
                    keyboardType="numeric"
                    returnKeyType="next"
                    onChangeText={onChange}
                    onBlur={onBlur}
                    value={value}
                    error={errors.timeStr?.message}
                  />
                )}
              />
            </View>
          </View>

          {/* Local */}
          <Controller
            control={control}
            name="location"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Local ou Link de vídeo (opcional)"
                placeholder="Ex: Cafeteria Central ou Link do Meet"
                returnKeyType="next"
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
              />
            )}
          />

          {/* Descrição / Pauta */}
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Pauta ou detalhes (opcional)"
                placeholder="Ex: Trazer anotações sobre o desfecho do livro."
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
            label="Confirmar Encontro"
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
  dateTimeRow: {
    flexDirection: 'row',
    gap: Spacing.md,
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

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
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<ClubsStackParamList, 'CreatePoll'>;

export default function CreatePollScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const { clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const { user } = useAuthStore();

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [daysDuration, setDaysDuration] = useState<number | null>(7);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleOptionChange(index: number, text: string) {
    const updated = [...options];
    updated[index] = text;
    setOptions(updated);
  }

  function handleAddOption() {
    if (options.length >= 8) {
      Alert.alert(t('c.poll.limit'), t('c.poll.limitBody'));
      return;
    }
    setOptions([...options, '']);
  }

  function handleRemoveOption(index: number) {
    if (options.length <= 2) {
      Alert.alert(t('c.poll.min'), t('c.poll.minBody'));
      return;
    }
    const updated = options.filter((_, i) => i !== index);
    setOptions(updated);
  }

  async function handleSubmit() {
    setErrorMsg(null);
    const cleanQuestion = question.trim();
    if (!cleanQuestion) {
      setErrorMsg(t('c.poll.errQuestion'));
      return;
    }

    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (cleanOptions.length < 2) {
      setErrorMsg(t('c.poll.errOptions'));
      return;
    }

    setSubmitting(true);
    try {
      let closesAt: string | null = null;
      if (daysDuration) {
        const d = new Date();
        d.setDate(d.getDate() + daysDuration);
        closesAt = d.toISOString();
      }

      // 1. Cria a poll
      const { data: poll, error: pollError } = await supabase
        .from('polls')
        .insert({
          club_id: clubId,
          question: cleanQuestion,
          closes_at: closesAt,
          created_by: user?.id,
        })
        .select('id')
        .single();

      if (pollError) throw pollError;

      // 2. Insere as opções
      const optionsPayload = cleanOptions.map((text, position) => ({
        poll_id: poll.id,
        text,
        position,
      }));

      const { error: optError } = await supabase
        .from('poll_options')
        .insert(optionsPayload);

      if (optError) throw optError;

      // Cartão da votação na conversa do clube (falha aqui não impede a votação)
      if (user) {
        await supabase.from('messages').insert({
          club_id: clubId,
          user_id: user.id,
          content: '',
          kind: 'poll',
          ref_id: poll.id,
        });
      }

      // Redireciona para o detalhe da votação
      navigation.replace('PollDetail', {
        pollId: poll.id,
        clubId,
      });
    } catch (err: any) {
      setErrorMsg(err.message || t('c.poll.errCreate'));
    } finally {
      setSubmitting(false);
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
            {t('c.poll.newTitle')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t('c.poll.newSub')}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Pergunta */}
          <Input
            label={t('c.poll.question')}
            placeholder={t('c.poll.questionPh')}
            value={question}
            onChangeText={(txt) => {
              setQuestion(txt);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          {/* Opções de Voto */}
          <View style={styles.optionsSection}>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.textSecondary },
              ]}
            >
              {t('c.poll.options')}
            </Text>

            {options.map((opt, idx) => (
              <View key={idx} style={styles.optionRow}>
                <View style={{ flex: 1 }}>
                  <Input
                    placeholder={t('c.poll.optionN', { n: idx + 1 })}
                    value={opt}
                    onChangeText={(txt) => handleOptionChange(idx, txt)}
                  />
                </View>

                {options.length > 2 && (
                  <Pressable
                    onPress={() => handleRemoveOption(idx)}
                    style={styles.deleteOptionBtn}
                    hitSlop={8}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={colors.error}
                    />
                  </Pressable>
                )}
              </View>
            ))}

            <Pressable
              onPress={handleAddOption}
              style={({ pressed }) => [
                styles.addOptionBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceElevated,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text
                style={[
                  styles.addOptionText,
                  { color: colors.accent },
                ]}
              >
                {t('c.poll.addOption')}
              </Text>
            </Pressable>
          </View>

          {/* Duração */}
          <View style={styles.durationSection}>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.textSecondary },
              ]}
            >
              {t('c.poll.duration')}
            </Text>
            <View style={styles.durationChips}>
              {[
                { label: t('c.poll.days', { n: 3 }), val: 3 },
                { label: t('c.poll.days', { n: 7 }), val: 7 },
                { label: t('c.poll.days', { n: 14 }), val: 14 },
                { label: t('c.poll.noDeadline'), val: null },
              ].map((d) => {
                const isSelected = daysDuration === d.val;
                return (
                  <Pressable
                    key={d.label}
                    onPress={() => setDaysDuration(d.val)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected
                          ? `${colors.accent}20`
                          : colors.surfaceElevated,
                        borderColor: isSelected
                          ? colors.accent
                          : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: isSelected
                            ? colors.accent
                            : colors.textSecondary,
                          fontFamily: isSelected
                            ? Typography.fontFamily.bodyBold
                            : Typography.fontFamily.bodyMedium,
                        },
                      ]}
                    >
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {errorMsg && (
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
                {errorMsg}
              </Text>
            </View>
          )}

          <Button
            label={t('c.poll.open')}
            onPress={handleSubmit}
            loading={submitting}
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
  optionsSection: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    letterSpacing: 0.3,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  deleteOptionBtn: {
    padding: Spacing.sm,
    justifyContent: 'center',
  },
  addOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: Spacing.xs,
  },
  addOptionText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  durationSection: {
    gap: Spacing.xs,
  },
  durationChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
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

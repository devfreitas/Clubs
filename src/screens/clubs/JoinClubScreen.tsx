import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { joinClubByInvite } from '../../lib/api';
import { useClubsStore } from '../../store/clubsStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<ClubsStackParamList, 'JoinClub'>;

export default function JoinClubScreen({ navigation, route }: Props) {
  const tabInset = useTabBarInset();
  const t = useT();
  const { colors } = useTheme();
  const { fetchClubs } = useClubsStore();
  const linkCode = route.params?.code;
  const [code, setCode] = useState(linkCode ?? '');
  const autoTried = useRef(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handlePaste() {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setCode(text.trim());
      }
    } catch {
      // Falha silenciosa no clipboard
    }
  }

  // Convite por link: entra sozinho
  useEffect(() => {
    if (linkCode && !autoTried.current) {
      autoTried.current = true;
      void handleJoin(linkCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkCode]);

  async function handleJoin(override?: string) {
    const cleanCode = (override ?? code).trim().toLowerCase();
    if (!cleanCode) {
      setErrorMsg('Digite ou cole o código de convite.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const clubId = await joinClubByInvite(cleanCode);
      await fetchClubs();
      navigation.replace('ClubHub', { clubId });
    } catch (err: any) {
      setErrorMsg(
        err.message?.includes('inválido')
          ? 'Código de convite inválido ou expirado.'
          : err.message || 'Não foi possível entrar no clube.'
      );
    } finally {
      setLoading(false);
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
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Entrar com Convite
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Digite o código de 8 caracteres compartilhado por um membro ou
            organizador do clube.
          </Text>
        </View>

        {linkCode ? (
          <View style={[styles.linkBanner, { backgroundColor: colors.accentMuted }]}>
            <Ionicons name="link-outline" size={16} color={colors.accent} />
            <Text style={[styles.linkBannerText, { color: colors.text }]}>
              {loading ? t('join.joining') : t('join.fromLink')}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Input
            label="Código do Clube"
            placeholder="Ex: a1b2c3d4"
            autoCapitalize="none"
            autoCorrect={false}
            value={code}
            onChangeText={(t) => {
              setCode(t);
              if (errorMsg) setErrorMsg(null);
            }}
            rightElement={
              <Pressable
                onPress={handlePaste}
                style={({ pressed }) => [
                  styles.pasteButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="clipboard-outline"
                  size={14}
                  color={colors.accent}
                />
                <Text style={[styles.pasteText, { color: colors.accent }]}>
                  Colar
                </Text>
              </Pressable>
            }
          />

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
            label="Entrar no Clube"
            onPress={() => void handleJoin()}
            loading={loading}
            disabled={!code.trim()}
            style={styles.submitBtn}
          />
        </View>

        <View style={styles.hintContainer}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={colors.textSecondary}
          />
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>
            Os clubes são privados por padrão para manter as conversas e
            encontros exclusivos entre os membros.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  linkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  linkBannerText: {
    flex: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.xl,
    justifyContent: 'center',
    flexGrow: 1,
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
  pasteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  pasteText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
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
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  hintText: {
    flex: 1,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.xs * 1.6,
  },
});

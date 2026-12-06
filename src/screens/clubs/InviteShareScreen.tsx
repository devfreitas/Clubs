import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';
import Button from '../../components/ui/Button';

type Props = NativeStackScreenProps<ClubsStackParamList, 'InviteShare'>;

export default function InviteShareScreen({ route }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const tabInset = useTabBarInset();
  const topInset = useHeaderInset();
  const [club, setClub] = useState<{ name: string; invite_code: string } | null>(null);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    supabase
      .from('clubs')
      .select('name, invite_code')
      .eq('id', clubId)
      .single()
      .then(({ data }) => setClub(data));
  }, [clubId]);

  if (!club) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  const link = `cenaculum://join/${club.invite_code}`;

  async function copy(kind: 'code' | 'link') {
    await Clipboard.setStringAsync(kind === 'code' ? club!.invite_code : link);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  }

  async function share() {
    try {
      await Share.share({
        message: t('club.invite.message', { name: club!.name, code: club!.invite_code, link }),
      });
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: topInset,
        paddingBottom: tabInset,
        paddingHorizontal: Spacing.lg,
        alignItems: 'center',
        gap: Spacing.lg,
      }}
    >
      <Text style={[styles.h1, { color: colors.text }]}>{t('club.invite.title')}</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        {t('club.invite.sub', { name: club.name })}
      </Text>

      <View
        accessible
        accessibilityLabel={t('club.invite.qrLabel')}
        style={[styles.qr, { backgroundColor: '#FFFFFF', borderColor: colors.border }]}
      >
        <QRCode value={link} size={200} color="#262D28" backgroundColor="#FFFFFF" />
      </View>

      <View style={[styles.codeBox, { backgroundColor: colors.accentMuted, borderColor: colors.border }]}>
        <Text style={[styles.codeLabel, { color: colors.textSecondary }]}>{t('club.invite.code')}</Text>
        <Text selectable style={[styles.code, { color: colors.text }]}>
          {club.invite_code}
        </Text>
      </View>

      <View style={styles.buttons}>
        <Button label={t('club.invite.share')} onPress={share} size="lg" />
        <Button
          label={copied === 'code' ? t('club.invite.copied') : t('club.invite.copyCode')}
          variant="secondary"
          onPress={() => copy('code')}
        />
        <Button
          label={copied === 'link' ? t('club.invite.copied') : t('club.invite.copyLink')}
          variant="secondary"
          onPress={() => copy('link')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  sub: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body, textAlign: 'center' },
  qr: { padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1 },
  codeBox: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 4,
  },
  codeLabel: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodySemiBold, letterSpacing: 1.2, textTransform: 'uppercase' },
  code: { fontSize: Typography.size['3xl'], fontFamily: Typography.fontFamily.display, letterSpacing: 4 },
  buttons: { alignSelf: 'stretch', gap: Spacing.sm },
});

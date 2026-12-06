import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { pickImage } from '../../lib/pickImage';
import { useT } from '../../i18n';

interface Props {
  /** URL atual ou URI local escolhida. */
  uri: string | null;
  onChange: (uri: string | null) => void;
  /** Cor do clube, usada no placeholder. */
  color: string;
}

/** Área grande e tocável para escolher a foto do clube (proporção 16:9). */
export default function ClubCoverPicker({ uri, onChange, color }: Props) {
  const t = useT();
  const { colors } = useTheme();

  async function choose() {
    const picked = await pickImage([16, 9]);
    if (picked) onChange(picked);
  }

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={choose}
        accessibilityRole="button"
        accessibilityLabel={uri ? t('b.cover.change') : t('b.cover.add')}
        style={({ pressed }) => [
          styles.box,
          {
            backgroundColor: `${color}1F`,
            borderColor: uri ? colors.border : color,
            borderStyle: uri ? 'solid' : 'dashed',
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: `${color}33` }]}>
              <Ionicons name="image-outline" size={26} color={color} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('b.cover.add')}
            </Text>
            <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
              {t('b.cover.hint')}
            </Text>
          </View>
        )}

        {uri ? (
          <View
            style={[
              styles.pill,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Ionicons name="camera-outline" size={14} color={colors.text} />
            <Text style={[styles.pillText, { color: colors.text }]}>{t('b.cover.swap')}</Text>
          </View>
        ) : null}
      </Pressable>

      {uri ? (
        <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.remove, { color: colors.textSecondary }]}>
            {t('b.cover.remove')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  box: {
    alignSelf: 'stretch',
    height: 176,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xl,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  emptyTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  emptyHint: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
  },
  pill: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  remove: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    textDecorationLine: 'underline',
  },
});

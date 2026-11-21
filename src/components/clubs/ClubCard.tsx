import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubWithMeta } from '../../types';

interface ClubCardProps {
  club: ClubWithMeta;
  onPress: () => void;
}

export default function ClubCard({ club, onPress }: ClubCardProps) {
  const { colors } = useTheme();
  const accentColor = club.color || colors.accent;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {/* Barra de destaque de cor lateral */}
      <View style={[styles.accentStrip, { backgroundColor: accentColor }]} />

      <View style={styles.content}>
        {/* Top: Tipo & Role */}
        <View style={styles.topRow}>
          <View
            style={[
              styles.typeBadge,
              { backgroundColor: `${accentColor}18`, borderColor: `${accentColor}40` },
            ]}
          >
            <Text
              style={[
                styles.typeText,
                { color: accentColor },
              ]}
            >
              {club.type.toUpperCase()}
            </Text>
          </View>

          {club.my_role === 'admin' && (
            <View
              style={[
                styles.adminBadge,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-outline" size={12} color={colors.accent} />
              <Text style={[styles.adminText, { color: colors.accent }]}>
                Organizador
              </Text>
            </View>
          )}
        </View>

        {/* Nome do Clube */}
        <Text
          style={[styles.name, { color: colors.text }]}
          numberOfLines={2}
        >
          {club.name}
        </Text>

        {/* Material atual (Livro, filme, etc.) */}
        {club.current_material ? (
          <View style={styles.materialRow}>
            <Ionicons
              name="bookmark"
              size={14}
              color={colors.accent}
              style={{ marginTop: 2 }}
            />
            <Text
              style={[styles.materialText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {club.current_material}
            </Text>
          </View>
        ) : null}

        {/* Rodapé: Membros e seta */}
        <View
          style={[
            styles.footer,
            { borderTopColor: colors.border },
          ]}
        >
          <View style={styles.memberInfo}>
            <Ionicons name="people-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.memberCount, { color: colors.textSecondary }]}>
              {club.member_count} {club.member_count === 1 ? 'membro' : 'membros'}
            </Text>
          </View>

          <View style={styles.chevronRow}>
            <Text style={[styles.enterText, { color: colors.accent }]}>Acessar</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.accent} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: Spacing.md,
  },
  accentStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 5,
  },
  content: {
    padding: Spacing.lg,
    paddingLeft: Spacing.xl,
    gap: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  typeBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  typeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  adminText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  name: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.xl * 1.3,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 2,
  },
  materialText: {
    flex: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  memberInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberCount: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  chevronRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  enterText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
});

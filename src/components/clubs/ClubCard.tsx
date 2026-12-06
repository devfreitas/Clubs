import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubWithMeta } from '../../types';
import { useClubUnread } from '../../store/unreadStore';
import { useT } from '../../i18n';
import { clubTypeLabel, roleLabel, plural } from '../../lib/clubLabels';

interface ClubCardProps {
  club: ClubWithMeta;
  onPress: () => void;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Ícone do banner quando o clube ainda não tem foto. */
export function iconForClubType(type?: string): IconName {
  const t = (type ?? '').toLowerCase();
  if (t.includes('livro') || t.includes('leitura')) return 'book-outline';
  if (t.includes('cinema') || t.includes('filme')) return 'film-outline';
  if (t.includes('game') || t.includes('jogo')) return 'game-controller-outline';
  if (t.includes('série') || t.includes('serie')) return 'tv-outline';
  if (t.includes('música') || t.includes('musica')) return 'musical-notes-outline';
  return 'people-outline';
}

export default function ClubCard({ club, onPress }: ClubCardProps) {
  const { colors } = useTheme();
  const t = useT();
  const unread = useClubUnread(club.id);
  const accentColor = club.color || colors.accent;
  const [coverFailed, setCoverFailed] = React.useState(false);
  const showCover = !!club.cover_url && !coverFailed;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        unread > 0
          ? `${t('b.card.open', { name: club.name })}, ${t('chat.unreadA11y', { n: unread })}`
          : t('b.card.open', { name: club.name })
      }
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
      {/* ── Foto do clube (ou banner tingido com a cor do clube) ── */}
      <View style={[styles.banner, { backgroundColor: `${accentColor}26` }]}>
        {showCover ? (
          <Image
            source={{ uri: club.cover_url! }}
            onError={() => setCoverFailed(true)}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <Ionicons
            name={iconForClubType(club.type)}
            size={44}
            color={accentColor}
            style={styles.bannerIcon}
          />
        )}

        {/* Selos sobre a imagem */}
        <View style={styles.bannerBadges}>
          <View
            style={[
              styles.badge,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.badgeText, { color: accentColor }]}>
              {clubTypeLabel(club.type).toUpperCase()}
            </Text>
          </View>

          <View style={styles.badgeGroup}>
          {unread > 0 ? (
            <View style={[styles.unreadBadge, { backgroundColor: colors.accent }]}>
              <Ionicons name="chatbubble" size={10} color={colors.onAccent} />
              <Text style={[styles.unreadText, { color: colors.onAccent }]}>
                {unread > 99 ? '99+' : unread}
              </Text>
            </View>
          ) : null}

          {club.my_role === 'admin' && (
            <View
              style={[
                styles.badge,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-outline" size={11} color={colors.accent} />
              <Text style={[styles.badgeText, { color: colors.text }]}>
                {roleLabel('admin')}
              </Text>
            </View>
          )}
          </View>
        </View>

        {/* Filete com a cor do clube */}
        <View style={[styles.colorLine, { backgroundColor: accentColor }]} />
      </View>

      <View style={styles.content}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {club.name}
        </Text>

        {club.current_material ? (
          <View style={styles.materialRow}>
            <Ionicons name="bookmark" size={14} color={colors.accent} />
            <Text
              style={[styles.materialText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {club.current_material}
            </Text>
          </View>
        ) : null}

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <View style={styles.memberInfo}>
            <Ionicons name="people-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.memberCount, { color: colors.textSecondary }]}>
              {plural('b.members', club.member_count)}
            </Text>
          </View>

          <View style={styles.chevronRow}>
            <Text style={[styles.enterText, { color: colors.accent }]}>{t('b.card.enter')}</Text>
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
    marginBottom: Spacing.lg,
  },
  banner: {
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIcon: {
    opacity: 0.55,
  },
  bannerBadges: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    height: 24,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.6,
  },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  unreadBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    height: 24,
    borderRadius: Radius.full,
  },
  unreadText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
  },
  colorLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  name: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.xl * 1.3,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  materialText: {
    flex: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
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

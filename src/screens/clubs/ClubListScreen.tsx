import React, { useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../hooks/useTheme';
import { useClubsStore } from '../../store/clubsStore';
import { useAuthStore } from '../../store/authStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList } from '../../types';
import ClubCard from '../../components/clubs/ClubCard';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { useTabBarInset } from '../../hooks/useTabBarInset';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubList'>;

export default function ClubListScreen({ navigation }: Props) {
  const t = useT();
  const tabInset = useTabBarInset();
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { clubs, isLoading, fetchClubs } = useClubsStore();

  useEffect(() => {
    fetchClubs();
  }, [fetchClubs]);

  const onRefresh = useCallback(() => {
    fetchClubs();
  }, [fetchClubs]);

  // Primeiro nome do usuário para saudação acolhedora
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : t('b.list.readerFallback');

  const renderEmptyState = () => {
    if (isLoading) return null;

    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.emptyIconCircle,
            { backgroundColor: `${colors.accent}15` },
          ]}
        >
          <Ionicons name="library-outline" size={40} color={colors.accent} />
        </View>

        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {t('b.list.emptyTitle')}
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          {t('b.list.emptyBody')}
        </Text>

        <View style={styles.emptyActions}>
          <Button
            label={t('b.list.createFirst')}
            variant="primary"
            onPress={() => navigation.navigate('CreateClub')}
            leftIcon={
              <Ionicons name="add" size={18} color={colors.onAccent} />
            }
          />

          <Button
            label={t('b.list.joinCode')}
            variant="secondary"
            onPress={() => navigation.navigate('JoinClub')}
            leftIcon={
              <Ionicons
                name="key-outline"
                size={16}
                color={colors.textSecondary}
              />
            }
          />
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={clubs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <>
            <ScreenHeader eyebrow={t('b.list.hello', { name: firstName })} title={t('b.list.title')} />

            {clubs.length > 0 ? (
              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => navigation.navigate('CreateClub')}
                  accessibilityRole="button"
                  accessibilityLabel={t('b.list.newA11y')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: colors.accent,
                      borderColor: colors.accent,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={22} color={colors.onAccent} />
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.actionText, { color: colors.onAccent }]}>
                    {t('b.list.new')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => navigation.navigate('JoinClub')}
                  accessibilityRole="button"
                  accessibilityLabel={t('b.list.joinA11y')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.accent,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons name="key-outline" size={20} color={colors.accent} />
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.actionText, { color: colors.text }]}>
                    {t('b.list.join')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        }
        renderItem={({ item }) => (
          <ClubCard
            club={item}
            onPress={() =>
              navigation.navigate('ClubHub', { clubId: item.id })
            }
          />
        )}
        ListEmptyComponent={renderEmptyState}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  actionBtn: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  actionText: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    justifyContent: 'center',
  },
  createButtonText: {
    fontFamily: Typography.fontFamily.bodySemiBold,
    fontSize: Typography.size.md,
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.5,
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.sm,
  },
  emptyActions: {
    width: '100%',
    gap: Spacing.md,
  },
});

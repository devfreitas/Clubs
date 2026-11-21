import React, { useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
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

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubList'>;

export default function ClubListScreen({ navigation }: Props) {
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
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'leitor';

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
          Seus clubes começam aqui
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Reúna amigos para discutir livros, comentar filmes ou compartilhar
          projetos no seu próprio ritmo.
        </Text>

        <View style={styles.emptyActions}>
          <Button
            label="Criar meu primeiro clube"
            variant="primary"
            onPress={() => navigation.navigate('CreateClub')}
            leftIcon={
              <Ionicons name="add" size={18} color="#0F0D0B" />
            }
          />

          <Button
            label="Entrar com código de convite"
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
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <Text
                style={[styles.greeting, { color: colors.textSecondary }]}
              >
                Olá, {firstName}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                Meus Clubes
              </Text>
            </View>

            {/* Ações rápidas no cabeçalho */}
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => navigation.navigate('JoinClub')}
                style={({ pressed }) => [
                  styles.iconButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                hitSlop={8}
                accessibilityLabel="Entrar com código"
              >
                <Ionicons name="key-outline" size={18} color={colors.text} />
              </Pressable>

              <Pressable
                onPress={() => navigation.navigate('CreateClub')}
                style={({ pressed }) => [
                  styles.createButton,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                accessibilityLabel="Criar novo clube"
              >
                <Ionicons name="add" size={20} color="#0F0D0B" />
                <Text style={styles.createButtonText}>Criar</Text>
              </Pressable>
            </View>
          </View>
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
  container: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  greeting: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    textTransform: 'capitalize',
    letterSpacing: 0.2,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    justifyContent: 'center',
  },
  createButtonText: {
    color: '#0F0D0B',
    fontFamily: Typography.fontFamily.bodySemiBold,
    fontSize: Typography.size.sm,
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

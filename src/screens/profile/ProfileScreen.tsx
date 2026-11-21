import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import Button from '../../components/ui/Button';

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const { user, signOut } = useAuthStore();
  const { clubs } = useClubsStore();

  const getInitials = (name?: string | null) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

  function handleSignOut() {
    Alert.alert('Sair da conta', 'Tem certeza que deseja sair do aplicativo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* ── Cabeçalho do Perfil ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.userHeader}>
            <View
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: `${colors.accent}20`,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.accent }]}>
                {getInitials(user?.full_name)}
              </Text>
            </View>

            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.text }]}>
                {user?.full_name || 'Leitor'}
              </Text>
              <Text
                style={[styles.userEmail, { color: colors.textSecondary }]}
              >
                {user?.email}
              </Text>
            </View>
          </View>

          {/* Estatística rápida */}
          <View
            style={[
              styles.statsRow,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.accent }]}>
                {clubs.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {clubs.length === 1 ? 'Clube ativo' : 'Clubes ativos'}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Preferências do App ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Preferências
          </Text>

          {/* Modo do Tema */}
          <View style={styles.settingRow}>
            <View style={styles.settingLabelWithIcon}>
              <Ionicons
                name={isDark ? 'moon-outline' : 'sunny-outline'}
                size={20}
                color={colors.accent}
              />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Aparência
                </Text>
                <Text
                  style={[
                    styles.settingSub,
                    { color: colors.textSecondary },
                  ]}
                >
                  {isDark ? 'Modo Escuro (Editorial)' : 'Modo Claro'}
                </Text>
              </View>
            </View>
          </View>

          {/* Versão */}
          <View
            style={[
              styles.settingRow,
              { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
            ]}
          >
            <View style={styles.settingLabelWithIcon}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.textSecondary}
              />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Versão do Aplicativo
                </Text>
                <Text
                  style={[
                    styles.settingSub,
                    { color: colors.textSecondary },
                  ]}
                >
                  1.0.0 (MVP)
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Botão de Sair ── */}
        <Button
          label="Sair da Conta"
          variant="secondary"
          onPress={handleSignOut}
          leftIcon={
            <Ionicons name="log-out-outline" size={18} color={colors.error} />
          }
          style={{ borderColor: `${colors.error}50` }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.lg,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  userInfo: {
    flex: 1,
    gap: 4,
  },
  userName: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  userEmail: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  statsRow: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    justifyContent: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  statLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  sectionTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  settingLabelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingLabel: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  settingSub: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    marginTop: 2,
  },
});

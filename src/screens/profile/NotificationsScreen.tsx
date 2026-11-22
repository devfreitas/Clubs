import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import ScreenHeader from '../../components/ui/ScreenHeader';

export default function NotificationsScreen() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScreenHeader eyebrow="Seus clubes" title="Avisos" />

        {/* Empty state elegante */}
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: `${colors.accent}15` },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={36}
              color={colors.accent}
            />
          </View>

          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Tudo em dia!
          </Text>

          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            Quando houver novos encontros agendados, convites ou votações
            pendentes nos seus clubes, os avisos aparecerão aqui.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: 0,
  },
  iconCircle: {
    width: 72,
    height: 72,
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
    paddingHorizontal: Spacing.sm,
  },
});

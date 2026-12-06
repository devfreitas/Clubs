import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Motion } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import type { User } from '../../types';

export function displayName(u?: Partial<User> | null) {
  return u?.nickname?.trim() || u?.full_name?.trim() || '—';
}

/** Barra de progresso animada. value de 0 a 1. */
export function ProgressBar({
  value,
  color,
  height = 8,
}: {
  value: number;
  color?: string;
  height?: number;
}) {
  const { colors } = useTheme();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.max(0, Math.min(1, value)), {
      duration: Motion.duration.emphasized,
      easing: Easing.bezier(...Motion.easing.emphasized),
    });
  }, [value, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{
        height,
        borderRadius: height,
        backgroundColor: colors.accentMuted,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[{ height, borderRadius: height, backgroundColor: color ?? colors.accent }, fill]}
      />
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const base = [
    styles.card,
    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: colors.textSecondary }]}
      >
        {children.toUpperCase()}
      </Text>
      {right}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.accent : colors.accentMuted,
          borderColor: active ? colors.accent : colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          { color: active ? colors.onAccent : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyHint({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.empty, { color: colors.textSecondary }]}>{text}</Text>
  );
}

/** Papel do usuário logado no clube + membros (com perfil). */
export function useClubPeople(clubId: string) {
  const user = useAuthStore((s) => s.user);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [members, setMembers] = React.useState<
    { user_id: string; role: string; joined_at: string; user: User | null }[]
  >([]);
  const [color, setColor] = React.useState<string | null>(null);

  const reload = React.useCallback(async () => {
    const [{ data: club }, { data: ms }] = await Promise.all([
      supabase.from('clubs').select('color, created_by').eq('id', clubId).single(),
      supabase
        .from('club_members')
        .select('user_id, role, joined_at, user:users(id, full_name, nickname, avatar_url, created_at)')
        .eq('club_id', clubId),
    ]);
    setColor(club?.color ?? null);
    const list = ((ms as any[]) ?? []).map((m) => ({
      user_id: m.user_id,
      role: m.role,
      joined_at: m.joined_at,
      user: (Array.isArray(m.user) ? m.user[0] : m.user) ?? null,
    }));
    setMembers(list);
    setIsAdmin(
      club?.created_by === user?.id ||
        list.some((m) => m.user_id === user?.id && m.role === 'admin')
    );
  }, [clubId, user?.id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { isAdmin, members, color, reload, userId: user?.id };
}

/** Rodízio: quem está há mais tempo sem a vez (nunca = primeiro, por joined_at). */
export function rotationOrder(
  members: { user_id: string; joined_at: string }[],
  lastTurn: Record<string, string | undefined>
) {
  return [...members].sort((a, b) => {
    const la = lastTurn[a.user_id];
    const lb = lastTurn[b.user_id];
    if (!la && !lb) return a.joined_at.localeCompare(b.joined_at);
    if (!la) return -1;
    if (!lb) return 1;
    return la.localeCompare(lb);
  });
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.2,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
  },
  chipText: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium },
  empty: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    paddingVertical: Spacing.sm,
  },
});

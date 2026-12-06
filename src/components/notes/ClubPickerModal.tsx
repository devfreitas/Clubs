import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { useT } from '../../i18n';

export interface ClubOption {
  id: string;
  name: string;
  color: string | null;
}

interface Props {
  visible: boolean;
  clubs: ClubOption[];
  selectedId: string | null;
  onSelect: (clubId: string | null) => void;
  onClose: () => void;
}

/** Folha para escolher a qual clube a anotação fica vinculada. */
export default function ClubPickerModal({ visible, clubs, selectedId, onSelect, onClose }: Props) {
  const { colors } = useTheme();
  const t = useT();

  const row = (id: string | null, label: string, color: string | null) => {
    const active = selectedId === id;
    return (
      <Pressable
        key={id ?? 'none'}
        onPress={() => onSelect(id)}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: active ? colors.accentMuted : 'transparent',
            borderColor: active ? colors.accent : colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {color ? (
          <View style={[styles.dot, { backgroundColor: color }]} />
        ) : (
          <Ionicons name="remove-circle-outline" size={16} color={colors.textSecondary} />
        )}
        <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
          {label}
        </Text>
        {active ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t('c.clubPicker.title')}</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {t('c.clubPicker.sub')}
          </Text>
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: Spacing.sm }}>
            {row(null, t('c.clubPicker.none'), null)}
            {clubs.map((c) => row(c.id, c.name, c.color ?? colors.accent))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.xl,
    paddingBottom: Spacing['3xl'],
    gap: Spacing.md,
  },
  title: { fontSize: Typography.size.xl, fontFamily: Typography.fontFamily.display },
  sub: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { flex: 1, fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodyMedium },
});

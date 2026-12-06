import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { readableOn } from '../../lib/colorUtils';
import { STICKY_COLORS } from './StickyNote';
import type { Sticky } from '../../types';
import { useT } from '../../i18n';

interface Props {
  visible: boolean;
  /** Post-it em edição; null = novo. */
  sticky: Sticky | null;
  onClose: () => void;
  onSave: (data: { text: string; color: string }) => void;
  onDelete?: () => void;
}

export default function StickyModal({ visible, sticky, onClose, onSave, onDelete }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? (
        <StickyModalContent
          key={sticky?.id ?? 'new'}
          sticky={sticky}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
        />
      ) : null}
    </Modal>
  );
}

function StickyModalContent({
  sticky,
  onClose,
  onSave,
  onDelete,
}: Omit<Props, 'visible'>) {
  const { colors } = useTheme();
  const t = useT();
  const [text, setText] = useState(sticky?.text ?? '');
  const [color, setColor] = useState(sticky?.color ?? STICKY_COLORS[0]);

  const ink = readableOn(color, '#2B2620', '#FFFFFF');
  const canSave = text.trim().length > 0;

  return (
    <KeyboardAvoidingView
      style={styles.backdrop}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {sticky ? t('c.sticky.edit') : t('c.sticky.new')}
        </Text>

        <View style={[styles.preview, { backgroundColor: color }]}>
          <View style={styles.previewTab} />
          <TextInput
            autoFocus
            multiline
            maxLength={120}
            value={text}
            onChangeText={setText}
            placeholder={t('c.sticky.placeholder')}
            placeholderTextColor={`${ink}88`}
            style={[styles.input, { color: ink }]}
          />
        </View>
        <Text style={[styles.counter, { color: colors.textSecondary }]}>{text.length}/120</Text>

        <View style={styles.colorsRow}>
          {STICKY_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              accessibilityRole="radio"
              accessibilityState={{ selected: color === c }}
              style={[
                styles.colorDot,
                { backgroundColor: c },
                color === c && { borderColor: colors.text },
              ]}
            >
              {color === c ? <Ionicons name="checkmark" size={18} color={readableOn(c, '#2B2620', '#FFFFFF')} /> : null}
            </Pressable>
          ))}
        </View>

        <View style={styles.actions}>
          {sticky && onDelete ? (
            <Pressable onPress={onDelete} style={styles.iconBtn} accessibilityLabel={t('c.sticky.delete')}>
              <Ionicons name="trash-outline" size={22} color={colors.error} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }} />
          <Pressable onPress={onClose} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>{t('common.cancel')}</Text>
          </Pressable>
          <Pressable
            disabled={!canSave}
            onPress={() => onSave({ text: text.trim(), color })}
            style={[styles.saveBtn, { backgroundColor: colors.accent, opacity: canSave ? 1 : 0.4 }]}
          >
            <Text style={[styles.saveText, { color: colors.onAccent }]}>
              {sticky ? t('common.save') : t('c.sticky.paste')}
            </Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  sheet: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  title: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
  },
  preview: {
    alignSelf: 'center',
    width: 220,
    height: 190,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    transform: [{ rotate: '-2deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  previewTab: {
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  input: {
    flex: 1,
    padding: Spacing.md,
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.display,
    textAlignVertical: 'top',
  },
  counter: {
    alignSelf: 'center',
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  colorsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  colorDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  iconBtn: { padding: Spacing.sm },
  cancelBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  cancelText: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodyMedium },
  saveBtn: {
    paddingHorizontal: Spacing.xl,
    minHeight: 46,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodySemiBold },
});

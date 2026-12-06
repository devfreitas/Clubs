import React from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { getNoteTemplates, type NoteTemplate } from '../../lib/noteText';
import { useT } from '../../i18n';

export type PaperStyle = 'ruled' | 'dotted' | 'plain';
export type EditorFontSize = 'normal' | 'large' | 'reading';

interface Props {
  visible: boolean;
  onClose: () => void;
  paperStyle: PaperStyle;
  onChangePaperStyle: (style: PaperStyle) => void;
  fontSize: EditorFontSize;
  onChangeFontSize: (size: EditorFontSize) => void;
  pinned: boolean;
  onTogglePin: () => void;
  hasClub: boolean;
  onSendToClubChat: () => void;
  onApplyTemplate: (template: NoteTemplate) => void;
  onCopyText: () => void;
  onShare: () => void;
  onDeleteNote: () => void;
}

const PAPER_OPTIONS: { id: PaperStyle; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'ruled', label: 'c.actions.paper.ruled', icon: 'reorder-four-outline' },
  { id: 'dotted', label: 'c.actions.paper.dotted', icon: 'apps-outline' },
  { id: 'plain', label: 'c.actions.paper.plain', icon: 'document-outline' },
];

const FONT_OPTIONS: { id: EditorFontSize; label: string; sample: number }[] = [
  { id: 'normal', label: 'c.actions.font.normal', sample: 15 },
  { id: 'large', label: 'c.actions.font.large', sample: 17 },
  { id: 'reading', label: 'c.actions.font.reading', sample: 19 },
];

/** Folha de opções avançadas do editor de notas. */
export default function NoteActionsModal({
  visible,
  onClose,
  paperStyle,
  onChangePaperStyle,
  fontSize,
  onChangeFontSize,
  pinned,
  onTogglePin,
  hasClub,
  onSendToClubChat,
  onApplyTemplate,
  onCopyText,
  onShare,
  onDeleteNote,
}: Props) {
  const { colors } = useTheme();
  const t = useT();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <Text style={[styles.title, { color: colors.text }]}>Nota</Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Ações da nota */}
            <View style={[styles.actionsList, { borderColor: colors.border }]}>
              <ActionRow
                icon={pinned ? 'pin' : 'pin-outline'}
                label={pinned ? t('c.actions.unpin') : t('c.actions.pin')}
                onPress={() => {
                  onClose();
                  onTogglePin();
                }}
              />
              {hasClub ? (
                <ActionRow
                  icon="chatbubbles-outline"
                  label={t('c.actions.sendChat')}
                  onPress={() => {
                    onClose();
                    onSendToClubChat();
                  }}
                />
              ) : null}
              <ActionRow
                icon="copy-outline"
                label={t('c.actions.copy')}
                onPress={() => {
                  onClose();
                  onCopyText();
                }}
              />
              <ActionRow
                icon="share-outline"
                label={t('c.actions.share')}
                onPress={() => {
                  onClose();
                  onShare();
                }}
              />
              <ActionRow
                icon="trash-outline"
                label={t('c.actions.delete')}
                destructive
                isLast
                onPress={() => {
                  onClose();
                  onDeleteNote();
                }}
              />
            </View>
            {/* Estilo do papel */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {t('c.actions.paper')}
              </Text>
              <View style={styles.segmentedRow}>
                {PAPER_OPTIONS.map((opt) => {
                  const active = paperStyle === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => onChangePaperStyle(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={({ pressed }) => [
                        styles.segmentBtn,
                        {
                          backgroundColor: active ? colors.accentMuted : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={16}
                        color={active ? colors.accent : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {t(opt.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tamanho da fonte */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {t('c.actions.text')}
              </Text>
              <View style={styles.segmentedRow}>
                {FONT_OPTIONS.map((opt) => {
                  const active = fontSize === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => onChangeFontSize(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={({ pressed }) => [
                        styles.segmentBtn,
                        {
                          backgroundColor: active ? colors.accentMuted : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentSample,
                          {
                            fontSize: opt.sample,
                            color: active ? colors.accent : colors.textSecondary,
                          },
                        ]}
                      >
                        Aa
                      </Text>
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {t(opt.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Modelos de nota */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {t('c.actions.templates')}
              </Text>
              <View style={styles.segmentedRow}>
                {getNoteTemplates().map((tpl) => (
                  <Pressable
                    key={tpl.id}
                    onPress={() => {
                      onClose();
                      onApplyTemplate(tpl);
                    }}
                    style={({ pressed }) => [
                      styles.segmentBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Ionicons name={tpl.icon} size={16} color={colors.accent} />
                    <Text style={[styles.segmentText, { color: colors.text }]}>
                      {tpl.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function ActionRow({
  icon,
  label,
  destructive,
  isLast,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  destructive?: boolean;
  isLast?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = destructive ? colors.error : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.actionRow,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={19} color={destructive ? colors.error : colors.textSecondary} />
      <Text style={[styles.actionLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing['2xl'],
    maxHeight: '85%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    marginBottom: Spacing.md,
  },
  scrollBody: {
    gap: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
  },
  segmentSample: {
    fontFamily: Typography.fontFamily.display,
  },
  segmentText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  actionsList: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 50,
    paddingHorizontal: Spacing.lg,
  },
  actionLabel: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
});

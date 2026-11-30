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
import { NOTE_TEMPLATES, type NoteTemplate } from '../../lib/noteText';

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
  onNewNote: () => void;
  onDeleteNote: () => void;
}

const PAPER_OPTIONS: { id: PaperStyle; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'ruled', label: 'Pautado', icon: 'reorder-four-outline' },
  { id: 'dotted', label: 'Pontilhado', icon: 'apps-outline' },
  { id: 'plain', label: 'Liso', icon: 'document-outline' },
];

const FONT_OPTIONS: { id: EditorFontSize; label: string; sample: number }[] = [
  { id: 'normal', label: 'Padrão', sample: 15 },
  { id: 'large', label: 'Grande', sample: 17 },
  { id: 'reading', label: 'Leitura', sample: 19 },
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
  onNewNote,
  onDeleteNote,
}: Props) {
  const { colors } = useTheme();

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
          <Text style={[styles.title, { color: colors.text }]}>Opções da nota</Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Estilo do papel */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                Estilo do papel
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
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tamanho da fonte */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                Tamanho do texto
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
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Modelos de nota */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                Inserir modelo
              </Text>
              <View style={styles.segmentedRow}>
                {NOTE_TEMPLATES.map((tpl) => (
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

            {/* Ações da nota */}
            <View style={[styles.actionsList, { borderColor: colors.border }]}>
              <ActionRow
                icon={pinned ? 'pin' : 'pin-outline'}
                label={pinned ? 'Desafixar do topo' : 'Fixar nota no topo'}
                onPress={() => {
                  onClose();
                  onTogglePin();
                }}
              />
              {hasClub ? (
                <ActionRow
                  icon="chatbubbles-outline"
                  label="Enviar resumo ao chat do clube"
                  onPress={() => {
                    onClose();
                    onSendToClubChat();
                  }}
                />
              ) : null}
              <ActionRow
                icon="copy-outline"
                label="Copiar texto da nota"
                onPress={() => {
                  onClose();
                  onCopyText();
                }}
              />
              <ActionRow
                icon="share-outline"
                label="Compartilhar nota"
                onPress={() => {
                  onClose();
                  onShare();
                }}
              />
              <ActionRow
                icon="add-circle-outline"
                label="Criar nova nota em branco"
                onPress={() => {
                  onClose();
                  onNewNote();
                }}
              />
              <ActionRow
                icon="trash-outline"
                label="Excluir esta nota"
                destructive
                isLast
                onPress={() => {
                  onClose();
                  onDeleteNote();
                }}
              />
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

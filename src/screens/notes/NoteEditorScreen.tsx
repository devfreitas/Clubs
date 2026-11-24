import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useEditorBridge,
  RichText,
  Toolbar,
} from '@10play/tentap-editor';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ProfileStackParamList, Note, Sticky } from '../../types';
import { useClubsStore } from '../../store/clubsStore';
import ClubPickerModal from '../../components/notes/ClubPickerModal';
import StickyNote, { STICKY_COLORS } from '../../components/notes/StickyNote';
import StickyModal from '../../components/notes/StickyModal';
import { usePaperColor } from '../../components/notes/NotePaperCard';

const LINE_H = 28;
const MAX_STICKIES = 12;
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

type Props = NativeStackScreenProps<ProfileStackParamList, 'NoteEditor'>;

export default function NoteEditorScreen({ route, navigation }: Props) {
  const { clubId: initialClubId, noteId: initialNoteId } = route.params;
  const { clubs } = useClubsStore();
  const [noteClubId, setNoteClubId] = useState<string | null>(initialClubId ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const noteClubRef = useRef<string | null>(noteClubId);
  noteClubRef.current = noteClubId;
  const noteClub = clubs.find((c) => c.id === noteClubId) ?? null;
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();

  const [currentNoteId, setCurrentNoteId] = useState<string | null>(
    initialNoteId || null
  );
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [stickies, setStickies] = useState<Sticky[]>([]);
  const [stickyModal, setStickyModal] = useState<{ open: boolean; sticky: Sticky | null }>({
    open: false,
    sticky: null,
  });
  const paper = usePaperColor();
  const stickiesRef = useRef<Sticky[]>([]);
  stickiesRef.current = stickies;
  const [savingStatus, setSavingStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;

  // ── Inicialização do Editor Rich Text (@10play/tentap-editor) ──
  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: true,
    theme: {
      webview: {
        backgroundColor: paper,
      },
      toolbar: {
        toolbarBody: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
      } as any,
    } as any,
    onChange: () => {
      triggerAutoSave();
    },
  });

  // ── Salvar nota no Supabase ──
  const saveNoteToSupabase = useCallback(
    async (noteTitle: string, idToSave?: string | null) => {
      const activeId = idToSave || currentNoteId;
      if (!user || !activeId) return;

      try {
        setSavingStatus('saving');
        let contentJson = '';
        try {
          const json = await editor.getJSON();
          contentJson = JSON.stringify(json);
        } catch {
          contentJson = '{"type":"doc","content":[]}';
        }

        const { error } = await supabase
          .from('user_notes')
          .update({
            title: noteTitle.trim() || 'Sem título',
            content: contentJson,
            stickies: stickiesRef.current,
            club_id: noteClubRef.current,
            updated_at: new Date().toISOString(),
          })
          .eq('id', activeId);

        if (error) throw error;
        setSavingStatus('saved');
      } catch (err) {
        console.error('Erro ao salvar nota:', err);
        setSavingStatus('dirty');
      }
    },
    [currentNoteId, editor, user]
  );

  // Debounce do Auto-Save (1.5 segundos)
  const triggerAutoSave = useCallback(() => {
    setSavingStatus('dirty');
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveNoteToSupabase(titleRef.current);
    }, 1500);
  }, [saveNoteToSupabase]);

  // ── Carregar ou Criar Nota ──
  useEffect(() => {
    async function loadOrCreateNote() {
      if (!user) return;
      try {
        let noteToLoad: Note | null = null;

        if (initialNoteId) {
          const { data } = await supabase
            .from('user_notes')
            .select('*')
            .eq('id', initialNoteId)
            .single();
          noteToLoad = data;
        } else {
          // Sem id: cria uma anotação em branco (vinculada ao clube informado, se houver).
          const { data: newNote, error } = await supabase
            .from('user_notes')
            .insert({
              club_id: initialClubId ?? null,
              user_id: user.id,
              title: '',
              content: '{"type":"doc","content":[]}',
            })
            .select('*')
            .single();
          if (!error && newNote) noteToLoad = newNote;
        }

        if (noteToLoad) {
          setCurrentNoteId(noteToLoad.id);
          setTitle(noteToLoad.title || '');
          setStickies(noteToLoad.stickies ?? []);
          setNoteClubId(noteToLoad.club_id ?? null);
          if (noteToLoad.content) {
            try {
              const parsed = JSON.parse(noteToLoad.content);
              editor.setContent(parsed);
            } catch {
              editor.setContent(noteToLoad.content);
            }
          }
        }
      } catch (err) {
        console.error('Erro ao carregar ou criar nota:', err);
      } finally {
        setLoading(false);
      }
    }

    loadOrCreateNote();

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [initialClubId, initialNoteId, user, editor]);

  // Pauta de caderno dentro do editor e cores do tema.
  useEffect(() => {
    const line = isDark ? 'rgba(231,222,214,0.14)' : 'rgba(78,90,82,0.22)';
    editor.injectCSS(
      `
      html, body { background: ${paper}; }
      .ProseMirror {
        color: ${colors.text};
        font-size: 17px;
        line-height: ${LINE_H}px;
        padding: 0 4px;
        min-height: 100vh;
        background-image: repeating-linear-gradient(
          to bottom, transparent 0, transparent ${LINE_H - 1}px, ${line} ${LINE_H - 1}px, ${line} ${LINE_H}px
        );
        background-attachment: local;
      }
      .ProseMirror p { margin: 0; }
      .ProseMirror h1, .ProseMirror h2, .ProseMirror h3 { margin: 0; line-height: ${LINE_H * 2}px; }
      .ProseMirror ul, .ProseMirror ol { margin: 0; padding-left: 22px; }
      `,
      'cenaculum-paper'
    );
  }, [editor, paper, isDark, colors.text]);

  function saveSticky(data: { text: string; color: string }) {
    const editing = stickyModal.sticky;
    setStickies((prev) =>
      editing
        ? prev.map((x) => (x.id === editing.id ? { ...x, ...data } : x))
        : [...prev, { id: newId(), ...data }]
    );
    setStickyModal({ open: false, sticky: null });
    // O ref só atualiza no próximo render; agenda o salvamento depois dele.
    setTimeout(triggerAutoSave, 0);
  }

  function deleteSticky() {
    const editing = stickyModal.sticky;
    if (!editing) return;
    setStickies((prev) => prev.filter((x) => x.id !== editing.id));
    setStickyModal({ open: false, sticky: null });
    setTimeout(triggerAutoSave, 0);
  }

  // Salva imediatamente ao fechar a tela
  function handleClose() {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveNoteToSupabase(title);
    navigation.goBack();
  }

  // Criar uma nova nota em branco
  async function handleNewNote() {
    if (!user) return;
    try {
      setLoading(true);
      await saveNoteToSupabase(title);

      const { data: newNote, error } = await supabase
        .from('user_notes')
        .insert({
          club_id: noteClubRef.current,
          user_id: user.id,
          title: '',
          content: '{"type":"doc","content":[]}',
        })
        .select('*')
        .single();

      if (error) throw error;
      if (newNote) {
        setCurrentNoteId(newNote.id);
        setTitle('');
        setStickies([]);
        editor.setContent('');
        setSavingStatus('saved');
      }
    } catch {
      Alert.alert('Erro', 'Não foi possível criar uma nova nota.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Top Bar ── */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={handleClose}
          style={({ pressed }) => [
            styles.closeBtn,
            { opacity: pressed ? 0.7 : 1 },
          ]}
          hitSlop={8}
        >
          <Ionicons name="chevron-down" size={24} color={colors.text} />
          <Text style={[styles.closeBtnText, { color: colors.text }]}>
            Salvar & Fechar
          </Text>
        </Pressable>

        {/* Status de salvamento */}
        <View style={styles.statusRow}>
          {savingStatus === 'saving' && (
            <View style={styles.statusBadge}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text
                style={[styles.statusText, { color: colors.textSecondary }]}
              >
                Salvando...
              </Text>
            </View>
          )}
          {savingStatus === 'saved' && (
            <View style={styles.statusBadge}>
              <Ionicons
                name="checkmark-circle-outline"
                size={14}
                color={colors.success}
              />
              <Text
                style={[styles.statusText, { color: colors.textSecondary }]}
              >
                Salvo
              </Text>
            </View>
          )}
          {savingStatus === 'dirty' && (
            <Text
              style={[styles.statusText, { color: colors.textDisabled }]}
            >
              Alterações pendentes
            </Text>
          )}

          <Pressable
            onPress={handleNewNote}
            style={({ pressed }) => [
              styles.newNoteBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            hitSlop={8}
            accessibilityLabel="Nova nota"
          >
            <Ionicons name="add" size={18} color={colors.accent} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <View style={styles.editorContainer}>
          {/* Vínculo com clube */}
          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Escolher clube da anotação"
            style={({ pressed }) => [
              styles.clubRow,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            {noteClub ? (
              <View style={[styles.clubRowDot, { backgroundColor: noteClub.color || colors.accent }]} />
            ) : (
              <Ionicons name="link-outline" size={16} color={colors.textSecondary} />
            )}
            <Text numberOfLines={1} style={[styles.clubRowText, { color: colors.text }]}>
              {noteClub ? noteClub.name : 'Vincular a um clube'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
          </Pressable>

          {/* Post-its colados na quina da folha */}
          <View style={styles.shelfWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shelf}
            >
              {stickies.map((st) => (
                <StickyNote
                  key={st.id}
                  sticky={st}
                  size={96}
                  onPress={() => setStickyModal({ open: true, sticky: st })}
                />
              ))}
              {stickies.length < MAX_STICKIES ? (
                <Pressable
                  onPress={() => setStickyModal({ open: true, sticky: null })}
                  accessibilityRole="button"
                  accessibilityLabel="Colar um post-it"
                  style={({ pressed }) => [
                    styles.addSticky,
                    { borderColor: colors.textDisabled, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons name="add" size={24} color={colors.textSecondary} />
                  <Text style={[styles.addStickyText, { color: colors.textSecondary }]}>
                    Post-it
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>

          {/* Folha do bloco de notas */}
          <View style={[styles.sheet, { backgroundColor: paper, borderColor: colors.border }]}>
            <View style={styles.rings}>
              {Array.from({ length: 11 }).map((_, i) => (
                <View
                  key={i}
                  style={[styles.ring, { backgroundColor: colors.background, borderColor: colors.border }]}
                />
              ))}
            </View>

            <TextInput
              placeholder="Título da anotação..."
              placeholderTextColor={colors.textDisabled}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                triggerAutoSave();
              }}
              style={[styles.titleInput, { color: colors.text, fontFamily: Typography.fontFamily.display }]}
              multiline={false}
              returnKeyType="next"
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <RichText editor={editor} style={[styles.richText, { backgroundColor: paper }]} />
          </View>

          <Toolbar editor={editor} />

          <ClubPickerModal
            visible={pickerOpen}
            clubs={clubs.map((c) => ({ id: c.id, name: c.name, color: c.color ?? null }))}
            selectedId={noteClubId}
            onSelect={(id) => {
              setNoteClubId(id);
              noteClubRef.current = id;
              setPickerOpen(false);
              triggerAutoSave();
            }}
            onClose={() => setPickerOpen(false)}
          />

          <StickyModal
            visible={stickyModal.open}
            sticky={stickyModal.sticky}
            onClose={() => setStickyModal({ open: false, sticky: null })}
            onSave={saveSticky}
            onDelete={deleteSticky}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.OS === 'ios' ? Spacing.xl : Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  closeBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  newNoteBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorContainer: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  clubRow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '80%',
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    marginLeft: Spacing.md,
    marginBottom: Spacing.xs,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  clubRowDot: { width: 9, height: 9, borderRadius: 5 },
  clubRowText: { flexShrink: 1, fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium },
  shelfWrap: {
    zIndex: 2,
    marginBottom: -26, // post-its invadem a folha
  },
  shelf: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    paddingBottom: 12,
    alignItems: 'flex-start',
  },
  addSticky: {
    width: 96,
    height: 96,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addStickyText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  sheet: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  rings: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingBottom: Spacing.sm,
  },
  ring: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  titleInput: {
    fontSize: Typography.size['2xl'],
    lineHeight: Typography.size['2xl'] * 1.3,
    paddingVertical: Spacing.sm,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.sm,
  },
  richText: {
    flex: 1,
  },
});

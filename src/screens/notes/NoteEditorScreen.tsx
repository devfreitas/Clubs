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
import type { ClubsStackParamList, Note } from '../../types';

type Props = NativeStackScreenProps<ClubsStackParamList, 'NoteEditor'>;

export default function NoteEditorScreen({ route, navigation }: Props) {
  const { clubId, noteId: initialNoteId } = route.params;
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();

  const [currentNoteId, setCurrentNoteId] = useState<string | null>(
    initialNoteId || null
  );
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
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
        backgroundColor: colors.background,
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
          // Busca a nota mais recente deste clube
          const { data } = await supabase
            .from('user_notes')
            .select('*')
            .eq('club_id', clubId)
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false })
            .limit(1);

          if (data && data.length > 0) {
            noteToLoad = data[0];
          } else {
            // Cria a primeira nota para o usuário neste clube
            const { data: newNote, error } = await supabase
              .from('user_notes')
              .insert({
                club_id: clubId,
                user_id: user.id,
                title: 'Minhas primeiras impressões',
                content: JSON.stringify({
                  type: 'doc',
                  content: [
                    {
                      type: 'paragraph',
                      content: [
                        {
                          type: 'text',
                          text: 'Escreva aqui seus trechos favoritos, dúvidas e pensamentos para o próximo encontro...',
                        },
                      ],
                    },
                  ],
                }),
              })
              .select('*')
              .single();

            if (!error && newNote) {
              noteToLoad = newNote;
            }
          }
        }

        if (noteToLoad) {
          setCurrentNoteId(noteToLoad.id);
          setTitle(noteToLoad.title || '');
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
  }, [clubId, initialNoteId, user, editor]);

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
          club_id: clubId,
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
          {/* Título da Nota */}
          <TextInput
            placeholder="Título da anotação..."
            placeholderTextColor={colors.textDisabled}
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              triggerAutoSave();
            }}
            style={[
              styles.titleInput,
              {
                color: colors.text,
                fontFamily: Typography.fontFamily.display,
              },
            ]}
            multiline={false}
            returnKeyType="next"
          />

          {/* Divisor sutil */}
          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          {/* Área do Rich Text Tiptap */}
          <RichText
            editor={editor}
            style={[styles.richText, { backgroundColor: colors.background }]}
          />

          {/* Barra de Ferramentas Rica (acima do teclado) */}
          <Toolbar editor={editor} />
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
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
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

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Share,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  useEditorBridge,
  RichText,
  Toolbar,
  DEFAULT_TOOLBAR_ITEMS,
  Images,
  type ToolbarItem,
} from '@10play/tentap-editor';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ProfileStackParamList, Sticky } from '../../types';
import { useClubsStore } from '../../store/clubsStore';
import ClubPickerModal from '../../components/notes/ClubPickerModal';
import StickyNote from '../../components/notes/StickyNote';
import StickyModal from '../../components/notes/StickyModal';
import NoteActionsModal, {
  type PaperStyle,
  type EditorFontSize,
} from '../../components/notes/NoteActionsModal';
import { usePaperColor } from '../../components/notes/NotePaperCard';
import {
  noteStats,
  noteToPlainText,
  NOTE_TEMPLATES,
  type NoteTemplate,
} from '../../lib/noteText';

const MAX_STICKIES = 12;
const FOCUS_TIMER_SECONDS = 15 * 60;
const PREFS_KEY = 'cenaculum.noteEditor.prefs.v1';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const FONT_PX: Record<EditorFontSize, { size: number; lineHeight: number }> = {
  normal: { size: 17, lineHeight: 28 },
  large: { size: 19, lineHeight: 31 },
  reading: { size: 21, lineHeight: 34 },
};

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

type Props = NativeStackScreenProps<ProfileStackParamList, 'NoteEditor'>;

export default function NoteEditorScreen({ route, navigation }: Props) {
  const { clubId: initialClubId, noteId: initialNoteId } = route.params;
  const insets = useSafeAreaInsets();
  const { clubs } = useClubsStore();
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const paper = usePaperColor();

  const [noteClubId, setNoteClubId] = useState<string | null>(initialClubId ?? null);
  const noteClubRef = useRef<string | null>(noteClubId);
  useEffect(() => { noteClubRef.current = noteClubId; }, [noteClubId]);
  const noteClub = clubs.find((c) => c.id === noteClubId) ?? null;

  const [currentNoteId, setCurrentNoteId] = useState<string | null>(
    initialNoteId || null
  );
  const [title, setTitle] = useState('');
  const titleRef = useRef(title);
  useEffect(() => { titleRef.current = title; }, [title]);

  const [pinned, setPinned] = useState(false);
  const pinnedRef = useRef(pinned);
  useEffect(() => { pinnedRef.current = pinned; }, [pinned]);

  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stickies, setStickies] = useState<Sticky[]>([]);
  const stickiesRef = useRef<Sticky[]>([]);
  useEffect(() => { stickiesRef.current = stickies; }, [stickies]);

  const [stickyModal, setStickyModal] = useState<{
    open: boolean;
    sticky: Sticky | null;
  }>({ open: false, sticky: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  const [focusMode, setFocusMode] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(FOCUS_TIMER_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('ruled');
  const [fontSize, setFontSize] = useState<EditorFontSize>('normal');
  const [stats, setStats] = useState({ words: 0, chars: 0, readingMinutes: 0 });
  const [savingStatus, setSavingStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingStatusRef = useRef(savingStatus);
  useEffect(() => { savingStatusRef.current = savingStatus; }, [savingStatus]);

  const showFeedback = useCallback((msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  // Carrega preferências locais do editor (estilo do papel e fonte)
  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed.paperStyle) setPaperStyle(parsed.paperStyle);
        if (parsed.fontSize) setFontSize(parsed.fontSize);
      })
      .catch(() => {});
  }, []);

  // Temporizador silencioso de leitura/escrita no Modo Foco
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          showFeedback('Tempo de foco concluído');
          return FOCUS_TIMER_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, showFeedback]);

  const persistPrefs = useCallback(
    (next: { paperStyle?: PaperStyle; fontSize?: EditorFontSize }) => {
      const merged = {
        paperStyle: next.paperStyle ?? paperStyle,
        fontSize: next.fontSize ?? fontSize,
      };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(merged)).catch(() => {});
    },
    [paperStyle, fontSize]
  );

  const highlightColor = isDark
    ? 'rgba(201, 168, 76, 0.32)'
    : 'rgba(217, 179, 67, 0.36)';

  // ── Inicialização do Editor Rich Text (@10play/tentap-editor) ──
  const editorTheme = useMemo(
    () =>
      ({
        webview: {
          backgroundColor: paper,
        },
        toolbar: {
          toolbarBody: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
          },
          toolbarButton: {
            backgroundColor: 'transparent',
          },
          iconWrapper: {
            backgroundColor: 'transparent',
            borderRadius: Radius.sm,
          },
          iconWrapperActive: {
            backgroundColor: colors.accentMuted,
            borderRadius: Radius.sm,
          },
          icon: {
            tintColor: colors.text,
          },
          iconActive: {
            tintColor: colors.accent,
          },
          iconDisabled: {
            tintColor: colors.textDisabled,
          },
          linkBarTheme: {
            addLinkContainer: {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: StyleSheet.hairlineWidth,
            },
            linkInput: {
              color: colors.text,
              backgroundColor: colors.surfaceElevated,
              borderRadius: Radius.sm,
            },
            placeholderTextColor: colors.textDisabled,
            hintText: 'Cole ou digite o endereço (https://...)',
            doneButton: {
              backgroundColor: colors.accent,
              borderRadius: Radius.sm,
            },
            doneButtonText: {
              color: colors.onAccent,
            },
          },
        },
      }) as any,
    [paper, colors]
  );

  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: true,
    theme: editorTheme,
    onChange: () => {
      triggerAutoSave();
    },
  });

  // Toolbar customizada com marca-texto (Highlight)
  const toolbarItems = useMemo<ToolbarItem[]>(() => {
    const highlightItem: ToolbarItem = {
      onPress:
        ({ editor: ed }) =>
        () =>
          ed.toggleHighlight(highlightColor),
      active: ({ editorState }) => Boolean(editorState.activeHighlight),
      disabled: () => false,
      image: () => Images.palette,
      label: 'Marca-texto',
    };
    const next = [...DEFAULT_TOOLBAR_ITEMS];
    // Insere marca-texto logo após Itálico
    next.splice(2, 0, highlightItem);
    return next;
  }, [highlightColor]);

  // Atualiza contagem de palavras ao editar
  const refreshStats = useCallback(async () => {
    try {
      const json = await editor.getJSON();
      setStats(noteStats(json));
    } catch {
      // editor ainda montando
    }
  }, [editor]);

  // ── Salvar nota no Supabase (insere sob demanda se ainda for rascunho) ──
  const saveNoteToSupabase = useCallback(
    async (noteTitle: string, idToSave?: string | null) => {
      if (!user) return;
      const activeId = idToSave || currentNoteId;

      try {
        setSavingStatus('saving');
        let contentJson = '{"type":"doc","content":[]}';
        let currentStats = { words: 0, chars: 0, readingMinutes: 0 };
        try {
          const json = await editor.getJSON();
          currentStats = noteStats(json);
          setStats(currentStats);
          contentJson = JSON.stringify(json);
        } catch {
          // fallback para conteúdo vazio
        }

        const hasContent =
          noteTitle.trim().length > 0 ||
          currentStats.words > 0 ||
          stickiesRef.current.length > 0;

        // Não cria linha fantasma no banco enquanto a nota estiver totalmente vazia
        if (!activeId && !hasContent) {
          setSavingStatus('saved');
          return;
        }

        const nowIso = new Date().toISOString();

        if (!activeId) {
          const { data: created, error } = await supabase
            .from('user_notes')
            .insert({
              club_id: noteClubRef.current,
              user_id: user.id,
              title: noteTitle.trim() || 'Sem título',
              content: contentJson,
              stickies: stickiesRef.current,
              pinned: pinnedRef.current,
              updated_at: nowIso,
            })
            .select('id, updated_at')
            .single();

          if (error) throw error;
          if (created) {
            setCurrentNoteId(created.id);
            setUpdatedAt(created.updated_at);
          }
          setSavingStatus('saved');
          return;
        }

        const { error } = await supabase
          .from('user_notes')
          .update({
            title: noteTitle.trim() || 'Sem título',
            content: contentJson,
            stickies: stickiesRef.current,
            club_id: noteClubRef.current,
            pinned: pinnedRef.current,
            updated_at: nowIso,
          })
          .eq('id', activeId);

        if (error) throw error;
        setUpdatedAt(nowIso);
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
    refreshStats();
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveNoteToSupabase(titleRef.current);
    }, 1500);
  }, [refreshStats, saveNoteToSupabase]);

  // ── Carregar Nota Existente (nova nota é salva apenas ao editar) ──
  useEffect(() => {
    async function loadExistingNote() {
      if (!user) return;
      if (!initialNoteId) {
        setLoading(false);
        return;
      }
      try {
        const { data: noteToLoad } = await supabase
          .from('user_notes')
          .select('*')
          .eq('id', initialNoteId)
          .single();

        if (noteToLoad) {
          setCurrentNoteId(noteToLoad.id);
          setTitle(noteToLoad.title === 'Sem título' ? '' : noteToLoad.title || '');
          setPinned(Boolean(noteToLoad.pinned));
          setStickies(noteToLoad.stickies ?? []);
          setNoteClubId(noteToLoad.club_id ?? null);
          setUpdatedAt(noteToLoad.updated_at);
          if (noteToLoad.content) {
            setStats(noteStats(noteToLoad.content));
            try {
              const parsed = JSON.parse(noteToLoad.content);
              editor.setContent(parsed);
            } catch {
              editor.setContent(noteToLoad.content);
            }
          }
        }
      } catch (err) {
        console.error('Erro ao carregar nota:', err);
      } finally {
        setLoading(false);
      }
    }

    loadExistingNote();

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [initialNoteId, user, editor]);

  // Placeholder no editor
  useEffect(() => {
    if (!loading) {
      editor.setPlaceholder(
        'Comece a escrever suas reflexões, citações ou pautas…'
      );
    }
  }, [editor, loading]);

  // Estilo do papel, tipografia e elementos ricos dentro do ProseMirror
  useEffect(() => {
    const { size, lineHeight } = FONT_PX[fontSize];
    const line = isDark ? 'rgba(231,222,214,0.13)' : 'rgba(78,90,82,0.20)';
    const dot = isDark ? 'rgba(231,222,214,0.22)' : 'rgba(78,90,82,0.28)';

    let backgroundRule = 'background-image: none;';
    if (paperStyle === 'ruled') {
      backgroundRule = `
        background-image: repeating-linear-gradient(
          to bottom, transparent 0, transparent ${lineHeight - 1}px, ${line} ${lineHeight - 1}px, ${line} ${lineHeight}px
        );
        background-attachment: local;
      `;
    } else if (paperStyle === 'dotted') {
      backgroundRule = `
        background-image: radial-gradient(${dot} 1px, transparent 1px);
        background-size: 20px ${lineHeight}px;
        background-attachment: local;
      `;
    }

    editor.injectCSS(
      `
      html, body { background: ${paper}; }
      .ProseMirror {
        color: ${colors.text};
        font-size: ${size}px;
        line-height: ${lineHeight}px;
        padding: 4px 4px 48px 4px;
        min-height: 100vh;
        caret-color: ${colors.accent};
        ${backgroundRule}
      }
      .ProseMirror p { margin: 0 0 2px 0; }
      .ProseMirror h1 { font-size: ${size + 7}px; line-height: ${Math.round(lineHeight * 1.4)}px; margin: 10px 0 4px 0; font-weight: 700; }
      .ProseMirror h2 { font-size: ${size + 4}px; line-height: ${Math.round(lineHeight * 1.25)}px; margin: 8px 0 4px 0; font-weight: 700; }
      .ProseMirror h3 { font-size: ${size + 2}px; line-height: ${lineHeight}px; margin: 6px 0 2px 0; font-weight: 600; }
      .ProseMirror ul, .ProseMirror ol { margin: 4px 0; padding-left: 22px; }
      .ProseMirror blockquote {
        margin: 8px 0;
        padding: 6px 12px;
        border-left: 3px solid ${colors.accent};
        background: ${colors.accentMuted};
        border-radius: 0 6px 6px 0;
        font-style: italic;
        color: ${colors.text};
      }
      .ProseMirror code {
        background: ${colors.surface};
        padding: 2px 5px;
        border-radius: 4px;
        font-size: ${size - 2}px;
      }
      .ProseMirror pre {
        background: ${colors.surface};
        padding: 10px 12px;
        border-radius: 8px;
        margin: 8px 0;
        overflow-x: auto;
      }
      .ProseMirror a {
        color: ${colors.accent};
        text-decoration: underline;
        text-underline-offset: 3px;
      }
      .ProseMirror mark {
        border-radius: 3px;
        padding: 1px 3px;
      }
      .ProseMirror ul[data-type="taskList"] {
        list-style: none;
        padding-left: 2px;
      }
      .ProseMirror ul[data-type="taskList"] li {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin: 2px 0;
      }
      .ProseMirror ul[data-type="taskList"] li > label {
        margin-top: 4px;
        user-select: none;
      }
      .ProseMirror ul[data-type="taskList"] li > label input[type="checkbox"] {
        accent-color: ${colors.accent};
        width: 16px;
        height: 16px;
      }
      .ProseMirror ul[data-type="taskList"] li[data-checked="true"] > div {
        text-decoration: line-through;
        opacity: 0.6;
      }
      .is-editor-empty:first-child::before {
        color: ${colors.textDisabled};
        content: attr(data-placeholder);
        float: left;
        height: 0;
        pointer-events: none;
      }
      `,
      'cenaculum-paper'
    );
  }, [editor, paper, isDark, colors, paperStyle, fontSize]);

  // Garante salvamento ao sair por gesto ou botão físico de voltar
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (savingStatusRef.current === 'dirty') {
        saveNoteToSupabase(titleRef.current);
      }
    });
    return unsubscribe;
  }, [navigation, saveNoteToSupabase]);

  function saveSticky(data: { text: string; color: string }) {
    const editing = stickyModal.sticky;
    setStickies((prev) =>
      editing
        ? prev.map((x) => (x.id === editing.id ? { ...x, ...data } : x))
        : [...prev, { id: newId(), ...data }]
    );
    setStickyModal({ open: false, sticky: null });
    setTimeout(triggerAutoSave, 0);
  }

  function deleteSticky() {
    const editing = stickyModal.sticky;
    if (!editing) return;
    setStickies((prev) => prev.filter((x) => x.id !== editing.id));
    setStickyModal({ open: false, sticky: null });
    setTimeout(triggerAutoSave, 0);
  }

  function handleClose() {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveNoteToSupabase(title);
    navigation.goBack();
  }

  function togglePin() {
    const next = !pinned;
    setPinned(next);
    pinnedRef.current = next;
    showFeedback(next ? 'Nota fixada no topo' : 'Nota desafixada');
    setTimeout(triggerAutoSave, 0);
  }

  function applyTemplate(template: NoteTemplate) {
    const hasContent = stats.words > 0 || title.trim().length > 0;
    const run = () => {
      if (!title.trim()) {
        setTitle(template.defaultTitle);
        titleRef.current = template.defaultTitle;
      }
      editor.setContent(template.content);
      setStats(noteStats(template.content));
      setTimeout(triggerAutoSave, 50);
      showFeedback(`Modelo "${template.label}" aplicado`);
    };

    if (hasContent) {
      Alert.alert(
        `Aplicar modelo "${template.label}"?`,
        'Isso substituirá o conteúdo atual desta anotação.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Aplicar', onPress: run },
        ]
      );
    } else {
      run();
    }
  }

  async function handleCopyText() {
    try {
      const json = await editor.getJSON();
      const plain = noteToPlainText({
        title,
        docOrJson: json,
        clubName: noteClub?.name,
        stickies,
      });
      await Clipboard.setStringAsync(plain || 'Anotação em branco');
      showFeedback('Texto copiado');
    } catch {
      Alert.alert('Erro', 'Não foi possível copiar o texto.');
    }
  }

  async function handleShare() {
    try {
      const json = await editor.getJSON();
      const plain = noteToPlainText({
        title,
        docOrJson: json,
        clubName: noteClub?.name,
        stickies,
      });
      await Share.share({
        title: title.trim() || 'Anotação do Cenaculum',
        message: plain || 'Anotação em branco',
      });
    } catch {
      // Usuário cancelou
    }
  }

  async function handleSendToClubChat() {
    if (!user || !noteClub) return;
    try {
      const json = await editor.getJSON();
      const plain = noteToPlainText({
        title,
        docOrJson: json,
        stickies,
      }).trim();

      if (!plain) {
        Alert.alert('Nota vazia', 'Escreva algo antes de compartilhar no chat do clube.');
        return;
      }

      const preview = plain.length > 600 ? `${plain.slice(0, 597)}…` : plain;
      Alert.alert(
        `Enviar para ${noteClub.name}?`,
        'O texto desta anotação será publicado no chat do clube para iniciar o debate.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Enviar',
            onPress: async () => {
              const { error } = await supabase.from('messages').insert({
                club_id: noteClub.id,
                user_id: user.id,
                content: `📝 ${preview}`,
              });
              if (error) {
                Alert.alert('Erro', 'Não foi possível enviar para o chat.');
                return;
              }
              showFeedback(`Enviado para ${noteClub.name}`);
            },
          },
        ]
      );
    } catch {
      Alert.alert('Erro', 'Não foi possível preparar a mensagem.');
    }
  }

  async function handleNewNote() {
    if (!user) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    await saveNoteToSupabase(title);
    setCurrentNoteId(null);
    setTitle('');
    titleRef.current = '';
    setPinned(false);
    pinnedRef.current = false;
    setStickies([]);
    stickiesRef.current = [];
    setStats({ words: 0, chars: 0, readingMinutes: 0 });
    setUpdatedAt(null);
    editor.setContent('');
    setSavingStatus('saved');
    showFeedback('Nova nota em branco');
  }

  function handleDeleteNote() {
    if (!currentNoteId) {
      navigation.goBack();
      return;
    }
    Alert.alert('Excluir anotação', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
            await supabase.from('user_notes').delete().eq('id', currentNoteId);
            navigation.goBack();
          } catch {
            Alert.alert('Erro', 'Não foi possível excluir a anotação.');
          }
        },
      },
    ]);
  }

  const isNoteEmpty = stats.words === 0 && title.trim().length === 0;
  const formattedUpdated = updatedAt
    ? format(parseISO(updatedAt), "d 'de' MMM, HH:mm", { locale: ptBR })
    : null;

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
            paddingTop: Math.max(insets.top, Spacing.sm) + Spacing.xs,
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
          accessibilityLabel="Salvar e fechar"
        >
          <Ionicons name="chevron-down" size={22} color={colors.text} />
          <Text style={[styles.closeBtnText, { color: colors.text }]}>
            Fechar
          </Text>
        </Pressable>

        {/* Status de salvamento ou feedback */}
        <View style={styles.statusCenter}>
          {feedbackBanner ? (
            <View
              style={[
                styles.feedbackPill,
                { backgroundColor: colors.accentMuted },
              ]}
            >
              <Text style={[styles.feedbackText, { color: colors.accent }]}>
                {feedbackBanner}
              </Text>
            </View>
          ) : savingStatus === 'saving' ? (
            <View style={styles.statusBadge}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                Salvando…
              </Text>
            </View>
          ) : savingStatus === 'saved' ? (
            <View style={styles.statusBadge}>
              <Ionicons
                name="checkmark-circle-outline"
                size={14}
                color={colors.success}
              />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                Salvo
              </Text>
            </View>
          ) : (
            <Text style={[styles.statusText, { color: colors.textDisabled }]}>
              Pendente
            </Text>
          )}
        </View>

        {/* Ações rápidas do cabeçalho */}
        <View style={styles.topActions}>
          {focusMode ? (
            <Pressable
              onPress={() => setTimerRunning((r) => !r)}
              onLongPress={() => {
                setTimerRunning(false);
                setTimerSeconds(FOCUS_TIMER_SECONDS);
                showFeedback('Cronômetro reiniciado');
              }}
              style={({ pressed }) => [
                styles.timerPill,
                {
                  backgroundColor: timerRunning
                    ? colors.accentMuted
                    : colors.surfaceElevated,
                  borderColor: timerRunning ? colors.accent : colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
              accessibilityLabel="Cronômetro de foco. Toque para iniciar ou pausar; segure para reiniciar."
            >
              <Ionicons
                name={timerRunning ? 'pause' : 'timer-outline'}
                size={13}
                color={timerRunning ? colors.accent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.timerText,
                  { color: timerRunning ? colors.accent : colors.text },
                ]}
              >
                {`${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(
                  timerSeconds % 60
                ).padStart(2, '0')}`}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={togglePin}
            style={({ pressed }) => [
              styles.iconActionBtn,
              pinned && { backgroundColor: colors.accentMuted },
              { opacity: pressed ? 0.7 : 1 },
            ]}
            hitSlop={6}
            accessibilityLabel={pinned ? 'Desafixar nota' : 'Fixar nota'}
          >
            <Ionicons
              name={pinned ? 'pin' : 'pin-outline'}
              size={18}
              color={pinned ? colors.accent : colors.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setFocusMode((v) => !v);
            }}
            style={({ pressed }) => [
              styles.iconActionBtn,
              focusMode && { backgroundColor: colors.accentMuted },
              { opacity: pressed ? 0.7 : 1 },
            ]}
            hitSlop={6}
            accessibilityLabel={focusMode ? 'Sair do modo foco' : 'Modo foco'}
          >
            <Ionicons
              name={focusMode ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={focusMode ? colors.accent : colors.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => setActionsOpen(true)}
            style={({ pressed }) => [
              styles.iconActionBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}
            hitSlop={6}
            accessibilityLabel="Mais opções da nota"
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={18}
              color={colors.text}
            />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <View
          style={[
            styles.editorContainer,
            focusMode && { paddingHorizontal: Spacing.sm, paddingTop: Spacing.sm },
          ]}
        >
          {/* Barra de contexto: Clube + Material + Botão Post-it compacto */}
          {!focusMode ? (
            <View style={styles.contextBar}>
              <View style={styles.contextLeft}>
                <Pressable
                  onPress={() => setPickerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Escolher clube da anotação"
                  style={({ pressed }) => [
                    styles.clubRow,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  {noteClub ? (
                    <View
                      style={[
                        styles.clubRowDot,
                        { backgroundColor: noteClub.color || colors.accent },
                      ]}
                    />
                  ) : (
                    <Ionicons
                      name="link-outline"
                      size={15}
                      color={colors.textSecondary}
                    />
                  )}
                  <Text
                    numberOfLines={1}
                    style={[styles.clubRowText, { color: colors.text }]}
                  >
                    {noteClub ? noteClub.name : 'Vincular a um clube'}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={14}
                    color={colors.textSecondary}
                  />
                </Pressable>

                {noteClub?.current_material && !title.trim() ? (
                  <Pressable
                    onPress={() => {
                      const mat = noteClub.current_material!;
                      setTitle(mat);
                      titleRef.current = mat;
                      triggerAutoSave();
                    }}
                    style={({ pressed }) => [
                      styles.materialChip,
                      {
                        backgroundColor: colors.accentMuted,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                    accessibilityLabel={`Usar ${noteClub.current_material} como título`}
                  >
                    <Ionicons
                      name="sparkles-outline"
                      size={13}
                      color={colors.accent}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.materialChipText, { color: colors.accent }]}
                    >
                      {noteClub.current_material}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {stickies.length === 0 ? (
                <Pressable
                  onPress={() => setStickyModal({ open: true, sticky: null })}
                  accessibilityRole="button"
                  accessibilityLabel="Colar um post-it"
                  style={({ pressed }) => [
                    styles.compactStickyBtn,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name="bookmark-outline"
                    size={14}
                    color={colors.accent}
                  />
                  <Text
                    style={[
                      styles.compactStickyText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Post-it
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Post-its colados na quina da folha (só ocupa altura quando existem) */}
          {!focusMode && stickies.length > 0 ? (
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
                    size={90}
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
                      {
                        borderColor: colors.textDisabled,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name="add"
                      size={22}
                      color={colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.addStickyText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Post-it
                    </Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            </View>
          ) : null}

          {/* Folha do bloco de notas */}
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: paper,
                borderColor: colors.border,
                marginBottom: focusMode ? Math.max(insets.bottom, Spacing.sm) : Spacing.xs,
              },
            ]}
          >
            {!focusMode ? (
              <View style={styles.rings}>
                {Array.from({ length: 11 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.ring,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                ))}
              </View>
            ) : null}

            <TextInput
              placeholder="Título da anotação…"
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
              multiline
              blurOnSubmit
              returnKeyType="next"
              onSubmitEditing={() => editor.focus('start')}
            />

            {/* Metadados sutis da nota */}
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { color: colors.textDisabled }]}>
                {stats.words === 0
                  ? 'Em branco'
                  : `${stats.words} ${stats.words === 1 ? 'palavra' : 'palavras'} · ~${stats.readingMinutes} min`}
              </Text>
              {formattedUpdated ? (
                <Text style={[styles.metaText, { color: colors.textDisabled }]}>
                  {formattedUpdated}
                </Text>
              ) : null}
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Atalhos de modelo quando a nota está vazia */}
            {isNoteEmpty && !focusMode ? (
              <View style={styles.templatesRow}>
                <Text
                  style={[styles.templatesLabel, { color: colors.textSecondary }]}
                >
                  Modelos:
                </Text>
                {NOTE_TEMPLATES.map((tpl) => (
                  <Pressable
                    key={tpl.id}
                    onPress={() => applyTemplate(tpl)}
                    style={({ pressed }) => [
                      styles.templateChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={tpl.icon}
                      size={13}
                      color={colors.accent}
                    />
                    <Text
                      style={[
                        styles.templateChipText,
                        { color: colors.text },
                      ]}
                    >
                      {tpl.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <RichText
              editor={editor}
              style={[styles.richText, { backgroundColor: paper }]}
            />
          </View>

          {!focusMode ? (
            <View style={{ paddingBottom: Math.max(insets.bottom, 0) }}>
              <Toolbar editor={editor} items={toolbarItems} />
            </View>
          ) : null}

          <ClubPickerModal
            visible={pickerOpen}
            clubs={clubs.map((c) => ({
              id: c.id,
              name: c.name,
              color: c.color ?? null,
            }))}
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

          <NoteActionsModal
            visible={actionsOpen}
            onClose={() => setActionsOpen(false)}
            paperStyle={paperStyle}
            onChangePaperStyle={(next) => {
              setPaperStyle(next);
              persistPrefs({ paperStyle: next });
            }}
            fontSize={fontSize}
            onChangeFontSize={(next) => {
              setFontSize(next);
              persistPrefs({ fontSize: next });
            }}
            pinned={pinned}
            onTogglePin={togglePin}
            hasClub={Boolean(noteClub)}
            onSendToClubChat={handleSendToClubChat}
            onApplyTemplate={applyTemplate}
            onCopyText={handleCopyText}
            onShare={handleShare}
            onNewNote={handleNewNote}
            onDeleteNote={handleDeleteNote}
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
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 40,
    paddingRight: Spacing.sm,
  },
  closeBtnText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  statusCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  feedbackPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  feedbackText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 30,
    borderRadius: Radius.full,
    borderWidth: 1,
    marginRight: 2,
  },
  timerText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    fontVariant: ['tabular-nums'],
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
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
    paddingTop: Spacing.xs,
  },
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  contextLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  clubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '75%',
    minHeight: 34,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  clubRowDot: { width: 8, height: 8, borderRadius: 4 },
  clubRowText: {
    flexShrink: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  materialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 150,
    minHeight: 32,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.full,
  },
  materialChipText: {
    flexShrink: 1,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  compactStickyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  compactStickyText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  shelfWrap: {
    zIndex: 2,
    marginBottom: -22,
  },
  shelf: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingTop: 6,
    paddingBottom: 10,
    alignItems: 'flex-start',
  },
  addSticky: {
    width: 90,
    height: 90,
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
  },
  rings: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingBottom: Spacing.xs,
  },
  ring: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
  },
  titleInput: {
    fontSize: Typography.size['2xl'],
    lineHeight: Typography.size['2xl'] * 1.25,
    paddingTop: Spacing.xs,
    paddingBottom: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  metaText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.sm,
  },
  templatesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  templatesLabel: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
    marginRight: 2,
  },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  templateChipText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  richText: {
    flex: 1,
  },
});

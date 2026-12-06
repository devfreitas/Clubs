import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  ScrollView,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format, parseISO } from 'date-fns';
import {
  useEditorBridge,
  RichText,
  Toolbar,
  DEFAULT_TOOLBAR_ITEMS,
  Images,
  type ToolbarItem,
} from '@10play/tentap-editor';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import LoadingMark from '../../components/ui/LoadingMark';
import { useTheme } from '../../hooks/useTheme';
import { t, useT, useLang, dateLocale } from '../../i18n';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ProfileStackParamList, Sticky } from '../../types';
import { useClubsStore } from '../../store/clubsStore';
import ClubPickerModal from '../../components/notes/ClubPickerModal';
import StickyNote, { STICKY_COLORS } from '../../components/notes/StickyNote';
import StickyModal from '../../components/notes/StickyModal';
import NoteActionsModal, {
  type PaperStyle,
  type EditorFontSize,
} from '../../components/notes/NoteActionsModal';
import { usePaperColor } from '../../components/notes/NotePaperCard';
import {
  noteStats,
  noteToPlainText,
  type NoteTemplate,
} from '../../lib/noteText';

const MAX_STICKIES = 12;
const PREFS_KEY = 'cenaculum.noteEditor.prefs.v1';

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
  const tr = useT();
  const lang = useLang();
  const [shared, setShared] = useState(false);
  const sharedRef = useRef(false);
  const [cycleId, setCycleId] = useState<string | null>(null);
  const cycleRef = useRef<string | null>(null);
  const [currentCycle, setCurrentCycle] = useState<{ id: string; title: string } | null>(null);
  // Veio de um ciclo ("Anotar sobre este ciclo"): já nasce vinculada a ele
  useEffect(() => {
    const cid = route.params.cycleId;
    if (cid && !initialNoteId) {
      cycleRef.current = cid;
      setCycleId(cid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!noteClubId) {
      setCurrentCycle(null);
      return;
    }
    supabase
      .from('club_cycles')
      .select('id, title')
      .eq('club_id', noteClubId)
      .eq('status', 'current')
      .maybeSingle()
      .then(({ data }) => setCurrentCycle(data ?? null));
  }, [noteClubId]);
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
            hintText: t('c.editor.linkHint'),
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
              shared: noteClubRef.current ? sharedRef.current : false,
              cycle_id: noteClubRef.current ? cycleRef.current : null,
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
            shared: noteClubRef.current ? sharedRef.current : false,
            cycle_id: noteClubRef.current ? cycleRef.current : null,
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
          setTitle(noteToLoad.title === 'Sem título' || noteToLoad.title === 'Untitled' ? '' : noteToLoad.title || '');
          setPinned(Boolean(noteToLoad.pinned));
          setStickies(noteToLoad.stickies ?? []);
          setNoteClubId(noteToLoad.club_id ?? null);
          setShared(Boolean(noteToLoad.shared));
          sharedRef.current = Boolean(noteToLoad.shared);
          setCycleId(noteToLoad.cycle_id ?? null);
          cycleRef.current = noteToLoad.cycle_id ?? null;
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
        t('c.editor.placeholder')
      );
    }
  }, [editor, loading, lang]);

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
    showFeedback(next ? t('c.editor.pinnedOn') : t('c.editor.pinnedOff'));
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
      showFeedback(t('c.editor.tplApplied', { name: template.label }));
    };

    if (hasContent) {
      Alert.alert(
        t('c.editor.tplApplyTitle', { name: template.label }),
        t('c.editor.tplApplyBody'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('c.editor.apply'), onPress: run },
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
      await Clipboard.setStringAsync(plain || t('c.card.blank'));
      showFeedback(t('c.editor.copied'));
    } catch {
      Alert.alert(t('common.error'), t('c.editor.copyFail'));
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
        title: title.trim() || t('c.notes.shareTitle'),
        message: plain || t('c.card.blank'),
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
        Alert.alert(t('c.editor.emptyTitle'), t('c.editor.emptyBody'));
        return;
      }

      const preview = plain.length > 600 ? `${plain.slice(0, 597)}…` : plain;
      Alert.alert(
        t('c.editor.sendTitle', { name: noteClub.name }),
        t('c.editor.sendBody'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('c.editor.send'),
            onPress: async () => {
              const { error } = await supabase.from('messages').insert({
                club_id: noteClub.id,
                user_id: user.id,
                content: `📝 ${preview}`,
              });
              if (error) {
                Alert.alert(t('common.error'), t('c.editor.sendFail'));
                return;
              }
              showFeedback(t('c.editor.sent', { name: noteClub.name }));
            },
          },
        ]
      );
    } catch {
      Alert.alert(t('common.error'), t('c.editor.prepFail'));
    }
  }

  function handleDeleteNote() {
    if (!currentNoteId) {
      navigation.goBack();
      return;
    }
    Alert.alert(t('c.actions.delete'), t('c.notes.deleteWarn'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
            await supabase.from('user_notes').delete().eq('id', currentNoteId);
            navigation.goBack();
          } catch {
            Alert.alert(t('common.error'), t('c.notes.deleteFail'));
          }
        },
      },
    ]);
  }

  const formattedUpdated = updatedAt
    ? format(parseISO(updatedAt), t('c.fmt.dayMonthTime'), { locale: dateLocale() })
    : null;

  const wordsLabel =
    stats.words === 0
      ? null
      : t(stats.words === 1 ? 'c.editor.word.one' : 'c.editor.word.other', { n: stats.words });
  const metaText = [formattedUpdated, wordsLabel].filter(Boolean).join(' · ');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Barra superior: fechar · estado · post-it · menu ── */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Spacing.sm) + Spacing.xs,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={handleClose}
          style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.7 : 1 }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('c.editor.saveClose')}
        >
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Pressable>

        <View style={styles.statusCenter}>
          {feedbackBanner ? (
            <View style={[styles.feedbackPill, { backgroundColor: colors.accentMuted }]}>
              <Text style={[styles.feedbackText, { color: colors.accent }]}>
                {feedbackBanner}
              </Text>
            </View>
          ) : savingStatus === 'saving' ? (
            <View style={styles.statusBadge}>
              <LoadingMark size={24} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                {t('c.editor.saving')}
              </Text>
            </View>
          ) : savingStatus === 'saved' ? (
            <View style={styles.statusBadge}>
              <Ionicons name="checkmark-circle-outline" size={14} color={colors.success} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                {t('c.editor.saved')}
              </Text>
            </View>
          ) : (
            <Text style={[styles.statusText, { color: colors.textDisabled }]}>
              {t('c.editor.editing')}
            </Text>
          )}
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => setStickyModal({ open: true, sticky: null })}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.7 : 1 }]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('c.editor.addSticky')}
          >
            <Ionicons name="bookmark" size={21} color={STICKY_COLORS[0]} />
          </Pressable>
          <Pressable
            onPress={() => setActionsOpen(true)}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.7 : 1 }]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('c.editor.more')}
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <LoadingMark size={72} />
        </View>
      ) : (
        <View style={styles.editorContainer}>
          {/* Folha */}
          <View
            style={[
              styles.sheet,
              { backgroundColor: paper, borderColor: colors.border },
            ]}
          >
            <TextInput
              placeholder={t('c.editor.titlePh')}
              placeholderTextColor={colors.textDisabled}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                triggerAutoSave();
              }}
              style={[
                styles.titleInput,
                { color: colors.text, fontFamily: Typography.fontFamily.display },
              ]}
              multiline
              blurOnSubmit
              returnKeyType="next"
              onSubmitEditing={() => editor.focus('start')}
              accessibilityLabel={t('c.editor.titleA11y')}
            />

            {/* Clube + data/palavras, numa linha só */}
            <View style={styles.metaRow}>
              <Pressable
                onPress={() => setPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('c.editor.pickClub')}
                style={({ pressed }) => [
                  styles.clubChip,
                  {
                    borderColor: noteClub ? colors.border : colors.border,
                    backgroundColor: noteClub ? colors.surface : 'transparent',
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                {noteClub ? (
                  <View
                    style={[
                      styles.clubDot,
                      { backgroundColor: noteClub.color || colors.accent },
                    ]}
                  />
                ) : (
                  <Ionicons name="link-outline" size={14} color={colors.textSecondary} />
                )}
                <Text
                  numberOfLines={1}
                  style={[styles.clubChipText, { color: colors.textSecondary }]}
                >
                  {noteClub ? noteClub.name : t('c.editor.linkClub')}
                </Text>
              </Pressable>
              {metaText ? (
                <Text
                  numberOfLines={1}
                  style={[styles.metaText, { color: colors.textDisabled }]}
                >
                  {metaText}
                </Text>
              ) : null}
            </View>

            {noteClubId ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm }}>
                <Pressable
                  onPress={() => {
                    const next = !sharedRef.current;
                    sharedRef.current = next;
                    setShared(next);
                    triggerAutoSave();
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: shared }}
                  style={[
                    styles.materialChip,
                    { backgroundColor: shared ? colors.accent : colors.accentMuted },
                  ]}
                >
                  <Ionicons
                    name={shared ? 'people' : 'lock-closed-outline'}
                    size={13}
                    color={shared ? colors.onAccent : colors.accent}
                  />
                  <Text
                    style={[styles.materialChipText, { color: shared ? colors.onAccent : colors.accent }]}
                  >
                    {shared ? tr('club.note.shared') : tr('club.note.private')}
                  </Text>
                </Pressable>
                {currentCycle ? (
                  <Pressable
                    onPress={() => {
                      const next = cycleRef.current ? null : currentCycle.id;
                      cycleRef.current = next;
                      setCycleId(next);
                      triggerAutoSave();
                    }}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !!cycleId }}
                    style={[
                      styles.materialChip,
                      { backgroundColor: cycleId ? colors.accent : colors.accentMuted },
                    ]}
                  >
                    <Ionicons
                      name="book-outline"
                      size={13}
                      color={cycleId ? colors.onAccent : colors.accent}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.materialChipText, { color: cycleId ? colors.onAccent : colors.accent, maxWidth: 200 }]}
                    >
                      {tr('club.note.cycle', { title: currentCycle.title })}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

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
                  { backgroundColor: colors.accentMuted, opacity: pressed ? 0.75 : 1 },
                ]}
                accessibilityLabel={t('c.editor.useTitle', { name: noteClub.current_material ?? '' })}
              >
                <Ionicons name="sparkles-outline" size={13} color={colors.accent} />
                <Text
                  numberOfLines={1}
                  style={[styles.materialChipText, { color: colors.accent }]}
                >
                  {t('c.editor.useTitle', { name: noteClub.current_material ?? '' })}
                </Text>
              </Pressable>
            ) : null}

            {/* Post-its colados na folha (só aparecem quando existem) */}
            {stickies.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.shelfScroll}
                contentContainerStyle={styles.shelf}
              >
                {stickies.map((st) => (
                  <StickyNote
                    key={st.id}
                    sticky={st}
                    size={84}
                    onPress={() => setStickyModal({ open: true, sticky: st })}
                  />
                ))}
                {stickies.length < MAX_STICKIES ? (
                  <Pressable
                    onPress={() => setStickyModal({ open: true, sticky: null })}
                    accessibilityRole="button"
                    accessibilityLabel={t('c.ne.pasteAnother')}
                    style={({ pressed }) => [
                      styles.addSticky,
                      { borderColor: colors.textDisabled, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Ionicons name="add" size={22} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </ScrollView>
            ) : null}

            <RichText
              editor={editor}
              style={[styles.richText, { backgroundColor: paper }]}
            />
          </View>

          <View style={{ paddingBottom: Math.max(insets.bottom, 0) }}>
            <Toolbar editor={editor} items={toolbarItems} />
          </View>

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
              // trocar de clube desfaz o vínculo ao ciclo do clube anterior
              cycleRef.current = null;
              setCycleId(null);
              if (!id) {
                sharedRef.current = false;
                setShared(false);
              }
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
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  feedbackPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  feedbackText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
  sheet: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  titleInput: {
    fontSize: Typography.size['3xl'],
    lineHeight: Typography.size['3xl'] * 1.2,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  clubChip: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  clubDot: { width: 8, height: 8, borderRadius: 4 },
  clubChipText: {
    flexShrink: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  metaText: {
    flexShrink: 0,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  materialChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 32,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    marginBottom: Spacing.sm,
  },
  materialChipText: {
    flexShrink: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  shelfScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginHorizontal: -Spacing.lg,
    marginBottom: Spacing.xs,
  },
  shelf: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    alignItems: 'center',
  },
  addSticky: {
    width: 56,
    height: 84,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  richText: {
    flex: 1,
  },
});

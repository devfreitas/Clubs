import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  Share,
  RefreshControl,
  Pressable,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { cacheGet, cacheSet } from '../../lib/cache';
import EmptyState from '../../components/ui/EmptyState';
import { useT } from '../../i18n';
import { Typography, Spacing, Radius, Shadow } from '../../constants/theme';
import type { ProfileStackParamList, Note } from '../../types';
import { useClubsStore } from '../../store/clubsStore';
import Skeleton from '../../components/ui/Skeleton';
import NotePaperCard from '../../components/notes/NotePaperCard';
import { noteExcerpt, noteToPlainText } from '../../lib/noteText';
import { useTabBarInset } from '../../hooks/useTabBarInset';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Props = NativeStackScreenProps<ProfileStackParamList, 'NotesList'>;

/** Filtro: todas, sem clube ou um clube específico. */
type Filter = 'all' | 'none' | string;

export default function NotesListScreen({ route, navigation }: Props) {
  const tabInset = useTabBarInset();
  const { clubs } = useClubsStore();
  const [filter, setFilter] = useState<Filter>(route.params?.clubId ?? 'all');
  const [prevClubId, setPrevClubId] = useState(route.params?.clubId);
  const { colors } = useTheme();
  const { user } = useAuthStore();

  if (route.params?.clubId !== prevClubId) {
    setPrevClubId(route.params?.clubId);
    if (route.params?.clubId) setFilter(route.params.clubId);
  }

  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const t = useT();

  const loadNotes = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('user_notes')
        .select('*, club:clubs (id, name, color)')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setNotes((data as Note[]) || []);
      setLoadFailed(false);
      void cacheSet(`notes.${user.id}`, data || []);
    } catch (err) {
      // Sem internet: mostra a última cópia salva neste aparelho
      const cached = await cacheGet<Note[]>(`notes.${user.id}`);
      if (cached) setNotes(cached.value);
      else setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/user change
    loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadNotes();
    });
    return unsubscribe;
  }, [navigation, loadNotes]);

  const onRefresh = () => {
    setRefreshing(true);
    loadNotes();
  };

  async function deleteNote(noteId: string) {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      await supabase.from('user_notes').delete().eq('id', noteId);
    } catch {
      Alert.alert(t('common.error'), t('c.notes.deleteFail'));
      loadNotes();
    }
  }

  async function togglePin(note: Note) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const { error } = await supabase
      .from('user_notes')
      .update({ pinned: !note.pinned })
      .eq('id', note.id);
    if (error) Alert.alert(t('common.error'), t('c.notes.pinFail'));
    loadNotes();
  }

  async function duplicateNote(note: Note) {
    if (!user) return;
    const { data, error } = await supabase
      .from('user_notes')
      .insert({
        club_id: note.club_id ?? null,
        user_id: user.id,
        title: t('c.notes.copyTitle', { title: note.title || t('c.card.untitledCap') }),
        content: note.content,
        stickies: note.stickies ?? [],
      })
      .select('id')
      .single();
    if (error || !data) {
      Alert.alert(t('common.error'), t('c.notes.dupFail'));
      return;
    }
    loadNotes();
  }

  async function shareNote(note: Note) {
    const plain = noteToPlainText({
      title: note.title || '',
      docOrJson: note.content,
      clubName: note.club?.name,
      stickies: note.stickies,
    });
    try {
      await Share.share({
        title: note.title || t('c.notes.shareTitle'),
        message: plain || t('c.card.blank'),
      });
    } catch {
      // cancelado
    }
  }

  function openOptions(note: Note) {
    Alert.alert(note.title || t('c.card.untitledCap'), undefined, [
      { text: note.pinned ? t('c.actions.unpin') : t('c.actions.pin'), onPress: () => togglePin(note) },
      { text: t('common.share'), onPress: () => shareNote(note) },
      { text: t('c.notes.duplicate'), onPress: () => duplicateNote(note) },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('c.actions.delete'), t('c.notes.deleteWarn'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => deleteNote(note.id) },
          ]),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }

  function createNote() {
    if (!user) return;
    const newNoteClubId = filter !== 'all' && filter !== 'none' ? filter : null;
    navigation.navigate('NoteEditor', { clubId: newNoteClubId });
  }

  const openNote = (n: Note) => navigation.navigate('NoteEditor', { noteId: n.id });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleNotes = notes.filter((n) => {
    const matchesClub =
      filter === 'all' ? true : filter === 'none' ? !n.club_id : n.club_id === filter;
    if (!matchesClub) return false;
    if (!normalizedQuery) return true;
    const inTitle = (n.title || '').toLowerCase().includes(normalizedQuery);
    const inBody = noteExcerpt(n.content, 600).toLowerCase().includes(normalizedQuery);
    const inStickies = (n.stickies ?? []).some((s) =>
      s.text.toLowerCase().includes(normalizedQuery)
    );
    return inTitle || inBody || inStickies;
  });

  const pinnedNotes = visibleNotes.filter((n) => n.pinned);
  const otherNotes = visibleNotes.filter((n) => !n.pinned);
  const activeClub = clubs.find((c) => c.id === filter);

  type Row =
    | { kind: 'label'; key: string; text: string }
    | { kind: 'note'; key: string; note: Note };

  // Fixadas primeiro; os rótulos só aparecem quando há as duas seções
  const rows: Row[] = [];
  if (pinnedNotes.length > 0 && otherNotes.length > 0) {
    rows.push({ kind: 'label', key: 'l-pinned', text: t('c.notes.pinned') });
  }
  pinnedNotes.forEach((n) => rows.push({ kind: 'note', key: n.id, note: n }));
  if (pinnedNotes.length > 0 && otherNotes.length > 0) {
    rows.push({ kind: 'label', key: 'l-others', text: t('c.notes.others') });
  }
  otherNotes.forEach((n) => rows.push({ kind: 'note', key: n.id, note: n }));

  const hasClubNotes = notes.some((n) => n.club_id);
  const showFilters = clubs.length > 0 && (hasClubNotes || filter !== 'all');

  const selectFilter = (key: Filter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(key);
  };

  const renderEmptyState = () => {
    if (loading) return null;
    if (loadFailed) {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title={t('notes.loadError')}
          subtitle={t('common.errorHint')}
          actionLabel={t('common.retry')}
          onAction={() => { setLoadFailed(false); setLoading(true); void loadNotes(); }}
        />
      );
    }
    const noNotesAtAll = notes.length === 0;
    return (
      <EmptyState
        icon="document-text-outline"
        title={noNotesAtAll ? t('notes.emptyTitle') : t('c.notes.nothingTitle')}
        subtitle={
          noNotesAtAll
            ? t('notes.emptyBody')
            : activeClub
            ? t('c.notes.noneInClub', { name: activeClub.name })
            : normalizedQuery
            ? t('c.notes.noSearchMatch')
            : t('c.notes.noFilterMatch')
        }
      />
    );
  };

  const filters: { key: Filter; label: string; color: string | null }[] = [
    { key: 'all', label: t('c.notes.filterAll'), color: null },
    { key: 'none', label: t('c.notes.filterPersonal'), color: null },
    ...clubs.map((c) => ({
      key: c.id,
      label: c.name,
      color: c.color || colors.accent,
    })),
  ];

  const header = (
    <View style={styles.header}>
      {notes.length > 0 ? (
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('c.notes.search')}
            placeholderTextColor={colors.textDisabled}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
            accessibilityLabel={t('c.notes.search')}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityLabel={t('c.notes.clearSearch')}
            >
              <Ionicons name="close-circle" size={18} color={colors.textDisabled} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {showFilters ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => selectFilter(f.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.accent : 'transparent',
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                {f.color ? (
                  <View style={[styles.filterDot, { backgroundColor: f.color }]} />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.filterText,
                    { color: active ? colors.onAccent : colors.text },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {loading ? (
        <View style={{ gap: Spacing.md }}>
          <Skeleton height={104} borderRadius={Radius.lg} />
          <Skeleton height={104} borderRadius={Radius.lg} />
          <Skeleton height={104} borderRadius={Radius.lg} />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={loading ? [] : rows}
        keyExtractor={(item) => item.key}
        contentContainerStyle={[styles.listContent, { paddingBottom: tabInset + 40 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        renderItem={({ item }) =>
          item.kind === 'label' ? (
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              {item.text}
            </Text>
          ) : (
            <NotePaperCard
              note={item.note}
              onPress={() => openNote(item.note)}
              onMore={() => openOptions(item.note)}
            />
          )
        }
        ListEmptyComponent={
          !loading && visibleNotes.length === 0 ? renderEmptyState() ?? undefined : undefined
        }
      />

      {/* Botão flutuante: ação principal da tela */}
      <Pressable
        onPress={createNote}
        accessibilityRole="button"
        accessibilityLabel={t('c.notes.new')}
        style={({ pressed }) => [
          styles.fab,
          Shadow.md,
          { bottom: tabInset - Spacing.lg },
          { backgroundColor: colors.accent, opacity: pressed ? 0.88 : 1 },
        ]}
      >
        <Ionicons name="add" size={28} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: 112, // espaço para o botão flutuante
    flexGrow: 1,
  },
  header: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    paddingVertical: 8,
  },
  filterScroll: {
    marginHorizontal: -Spacing.xl,
    flexGrow: 0,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    maxWidth: 200,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  sectionLabel: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 0.4,
    marginTop: Spacing.xs,
  },
  empty: {
    alignItems: 'center',
    paddingTop: Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.5,
  },
  fab: {
    position: 'absolute',
    right: Spacing.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

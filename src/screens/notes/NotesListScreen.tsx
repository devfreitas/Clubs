import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  Share,
  useWindowDimensions,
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
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ProfileStackParamList, Note } from '../../types';
import { useClubsStore } from '../../store/clubsStore';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import Skeleton from '../../components/ui/Skeleton';
import NotePaperCard from '../../components/notes/NotePaperCard';
import { noteExcerpt, noteToPlainText } from '../../lib/noteText';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Props = NativeStackScreenProps<ProfileStackParamList, 'NotesList'>;

/** Filtro: todas, sem clube ou um clube específico. */
type Filter = 'all' | 'none' | string;

export default function NotesListScreen({ route, navigation }: Props) {
  const { clubs } = useClubsStore();
  const [filter, setFilter] = useState<Filter>(route.params?.clubId ?? 'all');
  const [prevClubId, setPrevClubId] = useState(route.params?.clubId);
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { width: screenW } = useWindowDimensions();

  if (route.params?.clubId !== prevClubId) {
    setPrevClubId(route.params?.clubId);
    if (route.params?.clubId) setFilter(route.params.clubId);
  }

  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
    } catch (err) {
      console.error('Erro ao carregar anotações:', err);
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
      Alert.alert('Erro', 'Não foi possível excluir a anotação.');
      loadNotes();
    }
  }

  async function togglePin(note: Note) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const { error } = await supabase
      .from('user_notes')
      .update({ pinned: !note.pinned })
      .eq('id', note.id);
    if (error) Alert.alert('Erro', 'Não foi possível fixar a anotação.');
    loadNotes();
  }

  async function duplicateNote(note: Note) {
    if (!user) return;
    const { data, error } = await supabase
      .from('user_notes')
      .insert({
        club_id: note.club_id ?? null,
        user_id: user.id,
        title: `${note.title || 'Sem título'} (cópia)`,
        content: note.content,
        stickies: note.stickies ?? [],
      })
      .select('id')
      .single();
    if (error || !data) {
      Alert.alert('Erro', 'Não foi possível duplicar a anotação.');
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
        title: note.title || 'Anotação do Cenaculum',
        message: plain || 'Anotação em branco',
      });
    } catch {
      // cancelado
    }
  }

  function openOptions(note: Note) {
    Alert.alert(note.title || 'Sem título', undefined, [
      { text: note.pinned ? 'Desafixar' : 'Fixar no topo', onPress: () => togglePin(note) },
      { text: 'Compartilhar', onPress: () => shareNote(note) },
      { text: 'Duplicar', onPress: () => duplicateNote(note) },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Excluir anotação', 'Esta ação não pode ser desfeita.', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Excluir', style: 'destructive', onPress: () => deleteNote(note.id) },
          ]),
      },
      { text: 'Cancelar', style: 'cancel' },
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
  const heroW = Math.min(310, screenW - Spacing.xl * 2 - 24);

  const selectFilter = (key: Filter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(key);
  };

  const renderEmptyState = () => {
    if (loading) return null;
    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.emptyIconCircle,
            { backgroundColor: colors.accentMuted },
          ]}
        >
          <Ionicons
            name="document-text-outline"
            size={34}
            color={colors.accent}
          />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {notes.length === 0 ? 'Nenhuma anotação ainda' : 'Nada por aqui'}
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          {notes.length === 0
            ? 'Suas anotações são particulares. Guarde reflexões, citações e pautas vinculadas aos seus clubes.'
            : activeClub
            ? `Você ainda não tem anotações vinculadas a ${activeClub.name}.`
            : normalizedQuery
            ? 'Nenhuma anotação corresponde à busca.'
            : 'Nenhuma anotação neste filtro.'}
        </Text>
        <Button
          label={notes.length === 0 ? 'Criar primeira anotação' : 'Nova anotação'}
          onPress={createNote}
          leftIcon={<Ionicons name="add" size={18} color={colors.onAccent} />}
          style={{ width: '100%', marginTop: Spacing.sm }}
        />
      </View>
    );
  };

  const header = (
    <View>
      <ScreenHeader
        eyebrow="Seu caderno"
        title="Minhas Anotações"
        safeArea={false}
        right={
          <Pressable
            onPress={createNote}
            accessibilityRole="button"
            accessibilityLabel="Nova anotação"
            style={({ pressed }) => [
              styles.headerAddBtn,
              { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Ionicons name="add" size={18} color={colors.onAccent} />
            <Text style={[styles.headerAddText, { color: colors.onAccent }]}>
              Nova
            </Text>
          </Pressable>
        }
      />

      {/* Busca */}
      {notes.length > 0 ? (
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar por título, trecho ou post-it…"
            placeholderTextColor={colors.textDisabled}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityLabel="Limpar busca"
            >
              <Ionicons name="close-circle" size={18} color={colors.textDisabled} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Filtro por clube */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {[
          { key: 'all', label: 'Todas', color: null as string | null },
          { key: 'none', label: 'Sem clube', color: null },
          ...clubs.map((c) => ({
            key: c.id,
            label: c.name,
            color: c.color || colors.accent,
          })),
        ].map((f) => {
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
                  backgroundColor: active
                    ? colors.accent
                    : colors.surfaceElevated,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              {f.color ? (
                <View
                  style={[styles.filterDot, { backgroundColor: f.color }]}
                />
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

      {loading ? (
        <View style={{ gap: Spacing.md }}>
          <Skeleton height={116} borderRadius={Radius.lg} />
          <Skeleton height={116} borderRadius={Radius.lg} />
          <Skeleton height={116} borderRadius={Radius.lg} />
        </View>
      ) : null}

      {!loading && pinnedNotes.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Ionicons name="pin" size={13} color={colors.accent} />
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              FIXADAS
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={heroW + Spacing.md}
            decelerationRate="fast"
            contentContainerStyle={{ gap: Spacing.md, paddingRight: Spacing.md }}
          >
            {pinnedNotes.map((n) => (
              <NotePaperCard
                key={n.id}
                note={n}
                hero
                width={heroW}
                onPress={() => openNote(n)}
                onLongPress={() => openOptions(n)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {!loading && otherNotes.length > 0 ? (
        <View style={styles.sectionHead}>
          <Ionicons
            name="albums-outline"
            size={13}
            color={colors.textSecondary}
          />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {pinnedNotes.length > 0 ? 'OUTRAS ANOTAÇÕES' : 'ANOTAÇÕES'}
          </Text>
          <Text style={[styles.hint, { color: colors.textDisabled }]}>
            segure para opções
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={loading ? [] : otherNotes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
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
        renderItem={({ item }) => (
          <NotePaperCard
            note={item}
            onPress={() => openNote(item)}
            onLongPress={() => openOptions(item)}
          />
        )}
        ListEmptyComponent={
          !loading && visibleNotes.length === 0
            ? (renderEmptyState() ?? undefined)
            : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  headerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
  },
  headerAddText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 46,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    paddingVertical: 8,
  },
  filterScroll: {
    marginBottom: Spacing.xl,
    marginHorizontal: -Spacing.xl,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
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
  section: { marginBottom: Spacing.xl },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.4,
  },
  hint: {
    marginLeft: 'auto',
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.5,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.md,
  },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  useWindowDimensions,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Alert,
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
import NotePaperCard from '../../components/notes/NotePaperCard';

type Props = NativeStackScreenProps<ProfileStackParamList, 'NotesList'>;

/** Filtro: todas, sem clube ou um clube específico. */
type Filter = 'all' | 'none' | string;

export default function NotesListScreen({ route, navigation }: Props) {
  const { clubs } = useClubsStore();
  const [filter, setFilter] = useState<Filter>(route.params?.clubId ?? 'all');

  // Veio de um clube (atalho no hub): aplica o filtro daquele clube.
  useEffect(() => {
    if (route.params?.clubId) setFilter(route.params.clubId);
  }, [route.params?.clubId]);
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { width: screenW } = useWindowDimensions();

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
    loadNotes();
  }, [loadNotes]);

  // Recarrega sempre que a tela ganha foco (ao voltar do editor)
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
      await supabase.from('user_notes').delete().eq('id', noteId);
      loadNotes();
    } catch {
      Alert.alert('Erro', 'Não foi possível excluir a anotação.');
    }
  }

  async function togglePin(note: Note) {
    const { error } = await supabase
      .from('user_notes')
      .update({ pinned: !note.pinned })
      .eq('id', note.id);
    if (error) Alert.alert('Erro', 'Não foi possível fixar a anotação.');
    loadNotes();
  }

  function openOptions(note: Note) {
    Alert.alert(note.title || 'Sem título', undefined, [
      { text: note.pinned ? 'Desafixar' : 'Fixar no topo', onPress: () => togglePin(note) },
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

  async function createNote() {
    if (!user) return;
    // Nova nota já nasce vinculada ao clube do filtro ativo (se houver).
    const newNoteClubId = filter !== 'all' && filter !== 'none' ? filter : null;
    const { data, error } = await supabase
      .from('user_notes')
      .insert({ club_id: newNoteClubId, user_id: user.id, title: '', content: '{"type":"doc","content":[]}' })
      .select('id')
      .single();
    if (error || !data) {
      Alert.alert('Erro', 'Não foi possível criar a anotação.');
      return;
    }
    navigation.navigate('NoteEditor', { noteId: data.id });
  }

  const openNote = (n: Note) => navigation.navigate('NoteEditor', { noteId: n.id });

  const visibleNotes = notes.filter((n) =>
    filter === 'all' ? true : filter === 'none' ? !n.club_id : n.club_id === filter
  );
  const pinnedNotes = visibleNotes.filter((n) => n.pinned);
  const otherNotes = visibleNotes.filter((n) => !n.pinned);
  const clubColor = colors.accent;
  const activeClub = clubs.find((c) => c.id === filter);
  const GAP = Spacing.md;
  const cardW = (screenW - Spacing.xl * 2 - GAP) / 2;
  const heroW = screenW - Spacing.xl * 2 - 12;

  const renderEmptyState = () => {
    if (loading) return null;
    return (
      <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.emptyIconCircle, { backgroundColor: `${clubColor}15` }]}>
          <Ionicons name="document-text-outline" size={36} color={clubColor} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {notes.length === 0 ? 'Nenhuma anotação ainda' : 'Nada por aqui'}
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          {notes.length === 0
            ? 'Suas anotações são particulares. Guarde reflexões e trechos marcantes, vincule-as a um clube e cole post-its nos lembretes importantes.'
            : activeClub
            ? `Você ainda não tem anotações vinculadas a ${activeClub.name}.`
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
      <View style={styles.header}>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Seu caderno</Text>
        <Text style={[styles.title, { color: colors.text }]}>Minhas Anotações</Text>
      </View>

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
          ...clubs.map((c) => ({ key: c.id, label: c.name, color: c.color || colors.accent })),
        ].map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors.accent : colors.surfaceElevated,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              {f.color ? <View style={[styles.filterDot, { backgroundColor: f.color }]} /> : null}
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

      {pinnedNotes.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Ionicons name="pin" size={14} color={colors.accent} />
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>FIXADAS</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={heroW + 16}
            decelerationRate="fast"
            contentContainerStyle={{ gap: 16, paddingBottom: 18, paddingRight: 12 }}
            style={{ overflow: 'visible' }}
          >
            {pinnedNotes.map((n) => (
              <NotePaperCard
                key={n.id}
                note={n}
                hero
                width={heroW}
                height={196}
                onPress={() => openNote(n)}
                onLongPress={() => openOptions(n)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {visibleNotes.length > 0 ? (
        <View style={styles.sectionHead}>
          <Ionicons name="albums-outline" size={14} color={colors.textSecondary} />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {pinnedNotes.length > 0 ? 'OUTRAS ANOTAÇÕES' : 'ANOTAÇÕES'}
          </Text>
          <Text style={[styles.hint, { color: colors.textDisabled }]}>segure para opções</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={otherNotes}
        numColumns={2}
        key="grid"
        keyExtractor={(item) => item.id}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
        }
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={{ marginBottom: GAP + 8 }}>
            <NotePaperCard
              note={item}
              width={cardW}
              height={176}
              onPress={() => openNote(item)}
              onLongPress={() => openOptions(item)}
            />
          </View>
        )}
        ListEmptyComponent={<>{visibleNotes.length === 0 ? renderEmptyState() : null}</>}
      />

      {visibleNotes.length > 0 ? (
        <Pressable
          onPress={createNote}
          accessibilityRole="button"
          accessibilityLabel="Nova anotação"
          style={({ pressed }) => [styles.fab, { backgroundColor: colors.accent, opacity: pressed ? 0.9 : 1 }]}
        >
          <Ionicons name="add" size={22} color={colors.onAccent} />
          <Text style={[styles.fabText, { color: colors.onAccent }]}>Nova anotação</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: Spacing.xl, paddingBottom: 120 },
  header: { marginBottom: Spacing.xl },
  subtitle: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: { fontSize: Typography.size['3xl'], fontFamily: Typography.fontFamily.display },
  section: { marginBottom: Spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.md },
  sectionLabel: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.5,
  },
  hint: { marginLeft: 'auto', fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.body },
  filterScroll: { marginBottom: Spacing.xl, marginHorizontal: -Spacing.xl },
  filterRow: { gap: Spacing.sm, paddingHorizontal: Spacing.xl },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    maxWidth: 200,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterText: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodyMedium },
  fab: {
    position: 'absolute',
    right: Spacing.xl,
    bottom: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 54,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.full,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodySemiBold },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: Spacing.xl,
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

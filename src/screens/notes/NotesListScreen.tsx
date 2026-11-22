import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, Note } from '../../types';
import Button from '../../components/ui/Button';

type Props = NativeStackScreenProps<ClubsStackParamList, 'NotesList'>;

export default function NotesListScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [notes, setNotes] = useState<Note[]>([]);
  const [clubName, setClubName] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotes = useCallback(async () => {
    if (!user) return;
    try {
      // 1. Dados do clube
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
      }

      // 2. Anotações do usuário neste clube
      const { data, error } = await supabase
        .from('user_notes')
        .select('*')
        .eq('club_id', clubId)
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
  }, [clubId, user, colors.accent]);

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

  async function handleDeleteNote(noteId: string) {
    Alert.alert(
      'Excluir Anotação',
      'Tem certeza que deseja excluir esta anotação permanentemente?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.from('user_notes').delete().eq('id', noteId);
              loadNotes();
            } catch {
              Alert.alert('Erro', 'Não foi possível excluir a anotação.');
            }
          },
        },
      ]
    );
  }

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
            { backgroundColor: `${clubColor}15` },
          ]}
        >
          <Ionicons
            name="document-text-outline"
            size={36}
            color={clubColor}
          />
        </View>

        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          Nenhuma anotação ainda
        </Text>

        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Suas anotações são particulares. Use este espaço para guardar
          reflexões, dúvidas e trechos marcantes do livro ou tema atual.
        </Text>

        <Button
          label="Criar primeira anotação"
          onPress={() => navigation.navigate('NoteEditor', { clubId })}
          leftIcon={<Ionicons name="add" size={18} color={colors.onAccent} />}
          style={{ width: '100%', marginTop: Spacing.sm }}
        />
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={clubColor}
            colors={[clubColor]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                {clubName}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                Minhas Anotações
              </Text>
            </View>

            <Pressable
              onPress={() => navigation.navigate('NoteEditor', { clubId })}
              style={({ pressed }) => [
                styles.createBtn,
                {
                  backgroundColor: clubColor,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="add" size={20} color={colors.onAccent} />
              <Text style={[styles.createBtnText, { color: colors.onAccent }]}>Nova</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate('NoteEditor', {
                clubId,
                noteId: item.id,
              })
            }
            style={({ pressed }) => [
              styles.noteCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <View style={styles.noteCardContent}>
              <Text
                style={[styles.noteTitle, { color: colors.text }]}
                numberOfLines={1}
              >
                {item.title || 'Sem título'}
              </Text>

              <Text
                style={[styles.noteDate, { color: colors.textSecondary }]}
              >
                Modificado em{' '}
                {format(
                  parseISO(item.updated_at),
                  "d 'de' MMMM 'às' HH:mm",
                  { locale: ptBR }
                )}
              </Text>
            </View>

            <Pressable
              onPress={() => handleDeleteNote(item.id)}
              style={styles.deleteBtn}
              hitSlop={8}
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={colors.textDisabled}
              />
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={renderEmptyState}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  subtitle: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    justifyContent: 'center',
  },
  createBtnText: {
    fontFamily: Typography.fontFamily.bodySemiBold,
    fontSize: Typography.size.sm,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  noteCardContent: {
    flex: 1,
    gap: 4,
  },
  noteTitle: {
    fontSize: Typography.size.lg,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  noteDate: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  deleteBtn: {
    padding: Spacing.sm,
    justifyContent: 'center',
  },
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

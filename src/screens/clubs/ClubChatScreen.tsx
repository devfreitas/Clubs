import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ActivityIndicator,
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
import type { ClubsStackParamList, ClubMessage } from '../../types';

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubChat'>;

export default function ClubChatScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();

  const [messages, setMessages] = useState<ClubMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clubName, setClubName] = useState<string>('');
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isAdmin, setIsAdmin] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // ── Carregar Mensagens Iniciais e Dados do Clube ──
  const loadInitialData = useCallback(async () => {
    try {
      // 1. Dados do clube
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color, created_by')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
      }

      // 2. Papel do usuário
      if (user) {
        const { data: member } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', user.id)
          .single();

        setIsAdmin(member?.role === 'admin' || club?.created_by === user.id);
      }

      // 3. Mensagens (invertidas para lista de chat)
      const { data, error } = await supabase
        .from('messages')
        .select(`
          id,
          club_id,
          user_id,
          content,
          created_at,
          user:users (id, full_name, nickname, avatar_url)
        `)
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setMessages((data as unknown as ClubMessage[]) || []);
    } catch (err) {
      console.error('Erro ao carregar mensagens do chat:', err);
    } finally {
      setLoading(false);
    }
  }, [clubId, user, colors.accent]);

  useEffect(() => {
    loadInitialData();

    // ── Inscrição em Tempo Real (Supabase Realtime) ──
    const channel = supabase
      .channel(`club_chat:${clubId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `club_id=eq.${clubId}`,
        },
        async (payload: any) => {
          // Busca autor se não veio no payload
          const { data: author } = await supabase
            .from('users')
            .select('id, full_name, nickname, avatar_url')
            .eq('id', payload.new.user_id)
            .single();

          const incomingMsg: ClubMessage = {
            id: payload.new.id,
            club_id: payload.new.club_id,
            user_id: payload.new.user_id,
            content: payload.new.content,
            created_at: payload.new.created_at,
            user: author ?? undefined,
          };

          setMessages((prev) => {
            // Evita duplicatas se o envio local já inseriu
            if (prev.some((m) => m.id === incomingMsg.id)) return prev;
            return [incomingMsg, ...prev];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `club_id=eq.${clubId}`,
        },
        (payload: any) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clubId, loadInitialData]);

  // ── Enviar Mensagem ──
  async function handleSend() {
    const text = inputText.trim();
    if (!text || !user || sending) return;

    setSending(true);
    setInputText('');

    try {
      const { error } = await supabase.from('messages').insert({
        club_id: clubId,
        user_id: user.id,
        content: text,
      });

      if (error) throw error;
    } catch (err) {
      Alert.alert('Erro', 'Não foi possível enviar a mensagem.');
      setInputText(text); // Restaura em caso de erro
    } finally {
      setSending(false);
    }
  }

  // ── Excluir Mensagem ──
  function handleDeleteMessage(msg: ClubMessage) {
    const canDelete = msg.user_id === user?.id || isAdmin;
    if (!canDelete) return;

    Alert.alert(
      'Apagar Mensagem',
      'Deseja apagar esta mensagem para todos os membros?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.from('messages').delete().eq('id', msg.id);
            } catch {
              Alert.alert('Erro', 'Não foi possível apagar a mensagem.');
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* ── Lista de Mensagens (Invertida) ── */}
      <FlatList
        ref={flatListRef}
        data={messages}
        inverted
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: `${clubColor}15` },
              ]}
            >
              <Ionicons
                name="chatbubbles-outline"
                size={36}
                color={clubColor}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Chat do Clube
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Este é o espaço para os membros trocarem ideias sobre leituras,
              sugerirem temas e combinarem os encontros. Seja o primeiro a mandar
              uma mensagem!
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isMine = item.user_id === user?.id;
          // O apelido só aparece aqui no chat; em todo o resto vale o nome.
          const authorName =
            item.user?.nickname?.trim() || item.user?.full_name || 'Membro';

          return (
            <Pressable
              onLongPress={() => handleDeleteMessage(item)}
              style={[
                styles.messageRow,
                isMine ? styles.myRow : styles.otherRow,
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  isMine
                    ? [
                        styles.myBubble,
                        {
                          backgroundColor: clubColor,
                        },
                      ]
                    : [
                        styles.otherBubble,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ],
                ]}
              >
                {!isMine && (
                  <Pressable
                    onPress={() =>
                      navigation.navigate('MemberProfile', {
                        clubId,
                        userId: item.user_id,
                      })
                    }
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver perfil de ${authorName}`}
                  >
                    <Text
                      style={[
                        styles.authorName,
                        { color: clubColor },
                      ]}
                    >
                      {authorName}
                    </Text>
                  </Pressable>
                )}

                <Text
                  style={[
                    styles.messageText,
                    { color: isMine ? colors.onAccent : colors.text },
                  ]}
                >
                  {item.content}
                </Text>

                <Text
                  style={[
                    styles.timeText,
                    {
                      color: isMine
                        ? `${colors.onAccent}A6`
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {format(parseISO(item.created_at), 'HH:mm', { locale: ptBR })}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      {/* ── Barra de Input Inferior ── */}
      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
        ]}
      >
        <TextInput
          placeholder="Mensagem para o clube..."
          placeholderTextColor={colors.textDisabled}
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={1000}
          style={[
            styles.textInput,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        <Pressable
          onPress={handleSend}
          disabled={!inputText.trim() || sending}
          style={({ pressed }) => [
            styles.sendBtn,
            {
              backgroundColor: inputText.trim() ? clubColor : colors.surfaceElevated,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.onAccent} />
          ) : (
            <Ionicons
              name="send"
              size={18}
              color={inputText.trim() ? colors.onAccent : colors.textDisabled}
            />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  emptyContainer: {
    transform: [{ scaleY: -1 }], // Desinverte o empty state da FlatList inverted
    alignItems: 'center',
    padding: Spacing['2xl'],
    marginTop: Spacing['2xl'],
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
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.sm * 1.5,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  myRow: {
    justifyContent: 'flex-end',
  },
  otherRow: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    gap: 3,
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  authorName: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.bodyBold,
    marginBottom: 1,
  },
  messageText: {
    fontSize: Typography.size.md - 1,
    fontFamily: Typography.fontFamily.body,
    lineHeight: (Typography.size.md - 1) * 1.4,
  },
  timeText: {
    fontSize: Typography.size.xs - 2,
    fontFamily: Typography.fontFamily.body,
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 100,
    fontSize: Typography.size.md - 1,
    fontFamily: Typography.fontFamily.body,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
});

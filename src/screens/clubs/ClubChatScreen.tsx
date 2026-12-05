import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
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
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { format, parseISO, isSameDay, isSameYear, isToday, isYesterday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { readableOn } from '../../lib/colorUtils';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubMessage } from '../../types';
import Avatar from '../../components/ui/Avatar';
import { FloatingTitle } from '../../components/ui/FloatingHeader';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_SIZE = 50;
const GROUP_GAP_MS = 5 * 60 * 1000; // mensagens do mesmo autor até 5 min formam um bloco
const AVATAR = 28;

function dayLabel(iso: string): string {
  const d = parseISO(iso);
  if (isToday(d)) return 'Hoje';
  if (isYesterday(d)) return 'Ontem';
  return format(d, isSameYear(d, new Date()) ? "EEE, d 'de' MMM" : "d 'de' MMM 'de' yyyy", {
    locale: ptBR,
  });
}

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubChat'>;

export default function ClubChatScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const topInset = useHeaderInset();
  // a tab bar some aqui; o campo respeita a área segura
  const composerBottom = Math.max(insets.bottom, Spacing.sm);

  const [messages, setMessages] = useState<ClubMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [replyingTo, setReplyingTo] = useState<{
    author: string;
    excerpt: string;
  } | null>(null);
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isAdmin, setIsAdmin] = useState(false);
  const [clubName, setClubName] = useState('');
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [showJump, setShowJump] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // Título com o nome do clube e, embaixo, quantos membros participam
  useLayoutEffect(() => {
    if (!clubName) return;
    navigation.setOptions({
      title: clubName,
      headerTitle: () => (
        <FloatingTitle>
        <View style={{ alignItems: 'center' }}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.text,
              fontFamily: Typography.fontFamily.display,
              fontSize: Typography.size.lg,
              maxWidth: 240,
            }}
          >
            {clubName}
          </Text>
          {memberCount ? (
            <Text
              style={{
                color: colors.textSecondary,
                fontFamily: Typography.fontFamily.body,
                fontSize: Typography.size.xs,
              }}
            >
              {memberCount} {memberCount === 1 ? 'membro' : 'membros'}
            </Text>
          ) : null}
        </View>
        </FloatingTitle>
      ),
    });
  }, [navigation, clubName, memberCount, colors]);

  // ── Carregar Mensagens Iniciais e Dados do Clube ──
  const loadInitialData = useCallback(async () => {
    try {
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color, created_by')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
      }

      const { count } = await supabase
        .from('club_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('club_id', clubId);
      if (typeof count === 'number') setMemberCount(count);

      if (user) {
        const { data: member } = await supabase
          .from('club_members')
          .select('role')
          .eq('club_id', clubId)
          .eq('user_id', user.id)
          .single();

        setIsAdmin(member?.role === 'admin' || club?.created_by === user.id);
      }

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
        .limit(PAGE_SIZE);

      if (error) throw error;
      const list = (data as unknown as ClubMessage[]) || [];
      setMessages(list);
      setHasMore(list.length === PAGE_SIZE);
    } catch (err) {
      console.error('Erro ao carregar mensagens do chat:', err);
    } finally {
      setLoading(false);
    }
  }, [clubId, user, navigation]);

  const loadOlderMessages = useCallback(async () => {
    if (loadingMore || !hasMore || messages.length === 0) return;
    const oldest = messages[messages.length - 1];
    setLoadingMore(true);
    try {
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
        .lt('created_at', oldest.created_at)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (error) throw error;
      const older = (data as unknown as ClubMessage[]) || [];
      setHasMore(older.length === PAGE_SIZE);
      if (older.length > 0) {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...older.filter((m) => !seen.has(m.id))];
        });
      }
    } catch (err) {
      console.error('Erro ao carregar mensagens antigas:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [clubId, hasMore, loadingMore, messages]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async initial data fetch on mount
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

    const payloadContent = replyingTo
      ? `> ${replyingTo.author}: ${replyingTo.excerpt}\n\n${text}`
      : text;

    setSending(true);
    setInputText('');
    const savedReply = replyingTo;
    setReplyingTo(null);

    try {
      const { error } = await supabase.from('messages').insert({
        club_id: clubId,
        user_id: user.id,
        content: payloadContent,
      });

      if (error) throw error;
    } catch {
      Alert.alert('Erro', 'Não foi possível enviar a mensagem.');
      setInputText(text);
      setReplyingTo(savedReply);
    } finally {
      setSending(false);
    }
  }

  // ── Ações da Mensagem (Responder, Copiar, Apagar) ──
  function handleMessageActions(msg: ClubMessage, authorName: string) {
    const canDelete = msg.user_id === user?.id || isAdmin;
    const excerpt = msg.content.replace(/\s+/g, ' ').trim().slice(0, 80);

    const buttons: {
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      {
        text: 'Responder',
        onPress: () => setReplyingTo({ author: authorName, excerpt }),
      },
      {
        text: 'Copiar texto',
        onPress: () => {
          Clipboard.setStringAsync(msg.content).catch(() => {});
        },
      },
    ];

    if (canDelete) {
      buttons.push({
        text: 'Apagar',
        style: 'destructive',
        onPress: () =>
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
          ),
      });
    }

    buttons.push({ text: 'Cancelar', style: 'cancel' });
    Alert.alert(authorName, undefined, buttons);
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const away = e.nativeEvent.contentOffset.y > 420;
    if (away !== showJump) setShowJump(away);
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const myInk = readableOn(clubColor, '#262D28', '#FFFFFF');
  const canSend = inputText.trim().length > 0 && !sending;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {/* ── Lista de Mensagens (Invertida) ── */}
      <FlatList
        ref={flatListRef}
        data={messages}
        inverted
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: topInset }]}
        onEndReached={loadOlderMessages}
        onEndReachedThreshold={0.3}
        onScroll={onScroll}
        scrollEventThrottle={64}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: Spacing.md, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={colors.accent} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: `${clubColor}22` }]}>
              <Ionicons name="chatbubbles-outline" size={32} color={colors.text} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Comece a conversa
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Combine encontros, compartilhe o que está lendo e sugira temas. Segure
              uma mensagem para responder, copiar ou apagar.
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const isMine = item.user_id === user?.id;
          // O apelido só aparece aqui no chat; em todo o resto vale o nome.
          const authorName =
            item.user?.nickname?.trim() || item.user?.full_name || 'Membro';

          // vizinhas na lista: a lista é invertida, então index+1 é a mais antiga
          const older = messages[index + 1];
          const newer = messages[index - 1];
          const at = parseISO(item.created_at);
          const joinsOlder =
            !!older &&
            older.user_id === item.user_id &&
            isSameDay(parseISO(older.created_at), at) &&
            at.getTime() - parseISO(older.created_at).getTime() < GROUP_GAP_MS;
          const joinsNewer =
            !!newer &&
            newer.user_id === item.user_id &&
            isSameDay(parseISO(newer.created_at), at) &&
            parseISO(newer.created_at).getTime() - at.getTime() < GROUP_GAP_MS;
          const isFirst = !joinsOlder; // topo do bloco
          const isLast = !joinsNewer; // base do bloco
          const showDay = !older || !isSameDay(parseISO(older.created_at), at);

          const quoteMatch = item.content.match(/^> ([^\n]+)\n\n([\s\S]*)$/);
          const quoteLine = quoteMatch ? quoteMatch[1] : null;
          const bodyText = quoteMatch ? quoteMatch[2] : item.content;

          const corner = (isLastOrFirst: boolean) => (isLastOrFirst ? 4 : 8);
          const bubbleShape = isMine
            ? {
                borderTopRightRadius: isFirst ? Radius.lg : 8,
                borderBottomRightRadius: corner(isLast),
              }
            : {
                borderTopLeftRadius: isFirst ? Radius.lg : 8,
                borderBottomLeftRadius: corner(isLast),
              };

          return (
            <View>
              {showDay ? (
                <View style={styles.dayWrap}>
                  <View style={[styles.dayPill, { backgroundColor: colors.surfaceElevated }]}>
                    <Text style={[styles.dayText, { color: colors.textSecondary }]}>
                      {dayLabel(item.created_at)}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View
                style={[
                  styles.messageRow,
                  isMine ? styles.myRow : styles.otherRow,
                  { marginBottom: isLast ? Spacing.md : 2 },
                ]}
              >
                {/* Avatar só na base do bloco; nos demais, um espaço do mesmo tamanho */}
                {!isMine ? (
                  <View style={styles.avatarSlot}>
                    {isLast ? (
                      <Pressable
                        onPress={() =>
                          navigation.navigate('MemberProfile', {
                            clubId,
                            userId: item.user_id,
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Ver perfil de ${authorName}`}
                      >
                        <Avatar
                          uri={item.user?.avatar_url}
                          name={item.user?.full_name}
                          size={AVATAR}
                          color={clubColor}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                <Pressable
                  onLongPress={() => handleMessageActions(item, authorName)}
                  delayLongPress={280}
                  style={[
                    styles.bubble,
                    bubbleShape,
                    isMine
                      ? { backgroundColor: clubColor }
                      : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                  ]}
                >
                  {!isMine && isFirst ? (
                    <Text style={[styles.authorName, { color: colors.textSecondary }]}>
                      {authorName}
                    </Text>
                  ) : null}

                  {quoteLine ? (
                    <View
                      style={[
                        styles.quoteBox,
                        {
                          borderLeftColor: isMine ? myInk : clubColor,
                          backgroundColor: isMine ? 'rgba(0,0,0,0.12)' : colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={2}
                        style={[styles.quoteText, { color: isMine ? myInk : colors.textSecondary }]}
                      >
                        {quoteLine}
                      </Text>
                    </View>
                  ) : null}

                  <Text style={[styles.messageText, { color: isMine ? myInk : colors.text }]}>
                    {bodyText}
                  </Text>

                  {isLast ? (
                    <Text
                      style={[
                        styles.timeText,
                        { color: isMine ? `${myInk}B3` : colors.textDisabled },
                      ]}
                    >
                      {format(at, 'HH:mm', { locale: ptBR })}
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            </View>
          );
        }}
      />

      {/* Voltar para as mensagens mais recentes */}
      {showJump ? (
        <Pressable
          onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Ir para a última mensagem"
          style={({ pressed }) => [
            styles.jumpBtn,
            { bottom: 76 + composerBottom, backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Ionicons name="chevron-down" size={20} color={colors.text} />
        </Pressable>
      ) : null}

      {/* ── Composer ── */}
      <View style={[styles.composer, { paddingBottom: composerBottom }]}>
        {replyingTo ? (
          <View
            style={[
              styles.replyBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.replyBarLine, { backgroundColor: clubColor }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.replyAuthor, { color: colors.text }]}>
                Respondendo a {replyingTo.author}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.replyExcerpt, { color: colors.textSecondary }]}
              >
                {replyingTo.excerpt}
              </Text>
            </View>
            <Pressable
              onPress={() => setReplyingTo(null)}
              hitSlop={10}
              accessibilityLabel="Cancelar resposta"
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        <View
          style={[
            styles.field,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TextInput
            placeholder="Escreva para o clube"
            placeholderTextColor={colors.textDisabled}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            accessibilityLabel="Mensagem para o clube"
            style={[styles.textInput, { color: colors.text }]}
          />
          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Enviar mensagem"
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: canSend ? clubColor : colors.surfaceElevated,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color={myInk} />
            ) : (
              <Ionicons
                name="arrow-up"
                size={20}
                color={canSend ? myInk : colors.textDisabled}
              />
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  emptyContainer: {
    transform: [{ scaleY: -1 }], // Desinverte o empty state da FlatList inverted
    alignItems: 'center',
    padding: Spacing['2xl'],
    marginTop: Spacing['2xl'],
    gap: Spacing.sm,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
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

  // dia
  dayWrap: { alignItems: 'center', marginVertical: Spacing.md },
  dayPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  dayText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'capitalize',
  },

  // mensagens
  messageRow: { flexDirection: 'row', alignItems: 'flex-end' },
  myRow: { justifyContent: 'flex-end' },
  otherRow: { justifyContent: 'flex-start' },
  avatarSlot: { width: AVATAR, marginRight: Spacing.sm },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: Spacing.md,
    paddingTop: 7,
    paddingBottom: 7,
    borderRadius: Radius.lg,
    gap: 2,
  },
  authorName: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  quoteBox: {
    borderLeftWidth: 3,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    marginVertical: 2,
  },
  quoteText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  messageText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * 1.4,
  },
  timeText: {
    fontSize: Typography.size.xs - 1,
    fontFamily: Typography.fontFamily.body,
    alignSelf: 'flex-end',
  },

  jumpBtn: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: 84,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // composer
  composer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  replyBarLine: { width: 3, height: 28, borderRadius: 2 },
  replyAuthor: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
  replyExcerpt: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderRadius: 24,
    paddingLeft: Spacing.lg,
    paddingRight: 5,
    paddingVertical: 5,
    gap: Spacing.sm,
  },
  textInput: {
    flex: 1,
    maxHeight: 110,
    minHeight: 36,
    paddingTop: 8,
    paddingBottom: 8,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

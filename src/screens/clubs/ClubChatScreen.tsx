import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { format, parseISO, isSameDay, isSameYear, isToday, isYesterday } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LoadingMark from '../../components/ui/LoadingMark';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useUnreadStore } from '../../store/unreadStore';
import { supabase } from '../../lib/supabase';
import { readableOn } from '../../lib/colorUtils';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ClubsStackParamList, ClubMessage, MessageReaction } from '../../types';
import { FloatingTitle } from '../../components/ui/FloatingHeader';
import { useHeaderInset } from '../../hooks/useHeaderInset';
import { useT } from '../../i18n';
import MessageBubble from '../../components/chat/MessageBubble';
import ReactionSheet, { type SheetAction } from '../../components/chat/ReactionSheet';
import ReplyBar from '../../components/chat/ReplyBar';
import PinnedBar, { PINNED_BAR_HEIGHT } from '../../components/chat/PinnedBar';
import ImageViewer from '../../components/chat/ImageViewer';
import EventCard from '../../components/chat/EventCard';
import PollCard from '../../components/chat/PollCard';
import {
  authorOf,
  excerptOf,
  groupReactions,
  isRemoteUri,
  useDateLocale,
  uuid,
} from '../../components/chat/chatUtils';

const PAGE_SIZE = 50;
const GROUP_GAP_MS = 5 * 60 * 1000; // mensagens do mesmo autor até 5 min formam um bloco

const SELECT = `
  id, club_id, user_id, content, created_at, reply_to, image_url, kind, ref_id,
  user:users!messages_user_id_fkey (id, full_name, nickname, avatar_url)
`;

type Props = NativeStackScreenProps<ClubsStackParamList, 'ClubChat'>;

interface ReplyTarget {
  id: string;
  author: string;
  excerpt: string;
}

function mimeFromUri(uri: string, hint?: string | null): { ext: string; type: string } {
  if (hint && hint.startsWith('image/')) {
    const ext = hint.split('/')[1].replace('jpeg', 'jpg');
    return { ext, type: hint };
  }
  const m = uri.split('?')[0].match(/\.(\w+)$/);
  const ext = (m?.[1] ?? 'jpg').toLowerCase();
  return { ext, type: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` };
}

export default function ClubChatScreen({ route, navigation }: Props) {
  const { clubId } = route.params;
  const { colors } = useTheme();
  const t = useT();
  const locale = useDateLocale();
  const user = useAuthStore((s) => s.user);
  const insets = useSafeAreaInsets();
  const topInset = useHeaderInset();
  const [kbOpen, setKbOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKbOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKbOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const composerBottom = kbOpen ? Spacing.sm : Math.max(insets.bottom, Spacing.sm);

  const [messages, setMessages] = useState<ClubMessage[]>([]);
  const [reactions, setReactions] = useState<Record<string, MessageReaction[]>>({});
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [replyingTo, setReplyingTo] = useState<ReplyTarget | null>(null);
  const [replyCache, setReplyCache] = useState<Record<string, { author: string; excerpt: string }>>({});
  const [clubColor, setClubColor] = useState<string>(colors.accent);
  const [isAdmin, setIsAdmin] = useState(false);
  const [clubName, setClubName] = useState('');
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [pinnedMsg, setPinnedMsg] = useState<ClubMessage | null>(null);
  const [sheetMsg, setSheetMsg] = useState<ClubMessage | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<{ id: string; token: number } | null>(null);
  const [dividerId, setDividerId] = useState<string | null>(null);
  const [prevRead, setPrevRead] = useState<string | null | undefined>(undefined);
  const [focusTick, setFocusTick] = useState(0);

  const flatListRef = useRef<FlatList<ClubMessage>>(null);
  const messagesRef = useRef<ClubMessage[]>([]);
  const dividerSet = useRef(false);
  const isFocused = useRef(false);
  messagesRef.current = messages;

  const markRead = useUnreadStore((s) => s.markRead);
  const setActive = useUnreadStore((s) => s.setActive);

  const photoLabel = t('chat.photo');
  const excerptFor = useCallback(
    (m: ClubMessage) => excerptOf(m, photoLabel, t('chat.event'), t('chat.poll')),
    [photoLabel, t]
  );

  // ── Foco: chat aberto não acumula "não lidas"; guarda a leitura anterior para o marcador ──
  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      setActive(clubId);
      setFocusTick((n) => n + 1);
      void markRead(clubId).then((prev) => {
        setPrevRead((cur) => (cur === undefined ? prev : cur));
      });
      return () => {
        isFocused.current = false;
        setActive(null);
        void markRead(clubId);
      };
    }, [clubId, markRead, setActive])
  );

  // Marcador "Novas mensagens": calculado uma vez, quando as duas informações chegam
  useEffect(() => {
    if (dividerSet.current || prevRead === undefined || loading) return;
    dividerSet.current = true;
    if (!prevRead) return;
    const cutoff = new Date(prevRead).getTime();
    // a lista é do mais novo para o mais antigo: o último "novo" no array é o mais antigo dos novos
    for (let i = messagesRef.current.length - 1; i >= 0; i--) {
      const m = messagesRef.current[i];
      if (m.user_id !== user?.id && new Date(m.created_at).getTime() > cutoff) {
        setDividerId(m.id);
        return;
      }
    }
  }, [prevRead, loading, user?.id]);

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
                {memberCount === 1 ? t('chat.member1') : t('chat.members', { n: memberCount })}
              </Text>
            ) : null}
          </View>
        </FloatingTitle>
      ),
    });
  }, [navigation, clubName, memberCount, colors, t]);

  // ── Reações de um conjunto de mensagens ──
  const loadReactions = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { data } = await supabase
      .from('message_reactions')
      .select('message_id, user_id, emoji')
      .in('message_id', ids);
    const grouped: Record<string, MessageReaction[]> = {};
    for (const id of ids) grouped[id] = [];
    for (const r of (data ?? []) as MessageReaction[]) grouped[r.message_id].push(r);
    setReactions((prev) => ({ ...prev, ...grouped }));
  }, []);

  // ── Carga inicial ──
  const loadInitialData = useCallback(async () => {
    try {
      const { data: club } = await supabase
        .from('clubs')
        .select('name, color, created_by, pinned_message_id')
        .eq('id', clubId)
        .single();

      if (club) {
        setClubName(club.name);
        if (club.color) setClubColor(club.color);
        setPinnedId((club as any).pinned_message_id ?? null);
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
        .select(SELECT)
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (error) throw error;
      const list = (data as unknown as ClubMessage[]) || [];
      setMessages(list);
      setHasMore(list.length === PAGE_SIZE);
      void loadReactions(list.map((m) => m.id));
    } catch (err) {
      console.error('Erro ao carregar mensagens do chat:', err);
    } finally {
      setLoading(false);
    }
  }, [clubId, user, loadReactions]);

  const loadOlderMessages = useCallback(async () => {
    if (loadingMore || !hasMore || messages.length === 0) return;
    const oldest = messages[messages.length - 1];
    setLoadingMore(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select(SELECT)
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
        void loadReactions(older.map((m) => m.id));
      }
    } catch (err) {
      console.error('Erro ao carregar mensagens antigas:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [clubId, hasMore, loadingMore, messages, loadReactions]);

  // ── Realtime ──
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async initial data fetch on mount
    loadInitialData();

    const channel = supabase
      .channel(`club_chat:${clubId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `club_id=eq.${clubId}` },
        async (payload: any) => {
          const n = payload.new;
          // O envio otimista usa o mesmo id: só confirma, não duplica.
          if (messagesRef.current.some((m) => m.id === n.id)) {
            setMessages((prev) =>
              prev.map((m) => (m.id === n.id ? { ...m, _status: undefined, image_url: n.image_url ?? m.image_url } : m))
            );
            return;
          }
          const { data: author } = await supabase
            .from('users')
            .select('id, full_name, nickname, avatar_url')
            .eq('id', n.user_id)
            .single();

          const incoming: ClubMessage = {
            id: n.id,
            club_id: n.club_id,
            user_id: n.user_id,
            content: n.content ?? '',
            created_at: n.created_at,
            reply_to: n.reply_to,
            image_url: n.image_url,
            kind: n.kind ?? 'text',
            ref_id: n.ref_id,
            user: author ?? undefined,
          };
          setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [incoming, ...prev]));
          if (isFocused.current && incoming.user_id !== user?.id) void markRead(clubId);
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages', filter: `club_id=eq.${clubId}` },
        (payload: any) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'message_reactions' },
        (payload: any) => {
          const r = payload.new as MessageReaction;
          if (!messagesRef.current.some((m) => m.id === r.message_id)) return;
          setReactions((prev) => {
            const list = prev[r.message_id] ?? [];
            if (list.some((x) => x.user_id === r.user_id && x.emoji === r.emoji)) return prev;
            return { ...prev, [r.message_id]: [...list, r] };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'message_reactions' },
        (payload: any) => {
          const r = payload.old as MessageReaction;
          setReactions((prev) => {
            const list = prev[r.message_id];
            if (!list) return prev;
            return {
              ...prev,
              [r.message_id]: list.filter(
                (x) => !(x.user_id === r.user_id && (!r.emoji || x.emoji === r.emoji))
              ),
            };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'clubs', filter: `id=eq.${clubId}` },
        (payload: any) => setPinnedId(payload.new?.pinned_message_id ?? null)
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [clubId, loadInitialData, markRead, user?.id]);

  // ── Mensagem fixada: busca se não estiver carregada ──
  useEffect(() => {
    if (!pinnedId) {
      setPinnedMsg(null);
      return;
    }
    const local = messages.find((m) => m.id === pinnedId);
    if (local) {
      setPinnedMsg(local);
      return;
    }
    let alive = true;
    supabase
      .from('messages')
      .select(SELECT)
      .eq('id', pinnedId)
      .maybeSingle()
      .then(({ data }) => alive && setPinnedMsg((data as unknown as ClubMessage) ?? null));
    return () => {
      alive = false;
    };
    // só quando o id muda ou a mensagem chega na lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedId, messages.length]);

  // ── Citações: busca o texto de respostas cujo original não está na lista ──
  useEffect(() => {
    const missing = new Set<string>();
    for (const m of messages) {
      if (m.reply_to && !replyCache[m.reply_to] && !messages.some((x) => x.id === m.reply_to)) {
        missing.add(m.reply_to);
      }
    }
    if (missing.size === 0) return;
    let alive = true;
    supabase
      .from('messages')
      .select(SELECT)
      .in('id', [...missing])
      .then(({ data }) => {
        if (!alive) return;
        const add: Record<string, { author: string; excerpt: string }> = {};
        for (const raw of (data ?? []) as unknown as ClubMessage[]) {
          add[raw.id] = { author: authorOf(raw, t('chat.member')), excerpt: excerptFor(raw) };
        }
        for (const id of missing) if (!add[id]) add[id] = { author: '…', excerpt: '…' };
        setReplyCache((prev) => ({ ...prev, ...add }));
      });
    return () => {
      alive = false;
    };
  }, [messages, replyCache, excerptFor, t]);

  // ── Ir até uma mensagem (carrega o trecho que falta, se preciso) ──
  const scrollToMessage = useCallback(
    async (id: string) => {
      let idx = messagesRef.current.findIndex((m) => m.id === id);
      if (idx < 0) {
        const { data: target } = await supabase
          .from('messages')
          .select('created_at')
          .eq('id', id)
          .maybeSingle();
        const list = messagesRef.current;
        const oldest = list[list.length - 1];
        if (!target || !oldest) return;
        const { data } = await supabase
          .from('messages')
          .select(SELECT)
          .eq('club_id', clubId)
          .gte('created_at', target.created_at)
          .lt('created_at', oldest.created_at)
          .order('created_at', { ascending: false })
          .limit(500);
        const extra = (data as unknown as ClubMessage[]) ?? [];
        const merged = [...list, ...extra.filter((e) => !list.some((m) => m.id === e.id))];
        messagesRef.current = merged;
        setMessages(merged);
        void loadReactions(extra.map((m) => m.id));
        idx = merged.findIndex((m) => m.id === id);
        if (idx < 0) return;
        await new Promise((r) => setTimeout(r, 60));
      }
      flatListRef.current?.scrollToIndex({ index: idx, viewPosition: 0.5, animated: true });
      setHighlight({ id, token: Date.now() });
    },
    [clubId, loadReactions]
  );

  // ── Envio (otimista) ──
  const patchMessage = useCallback((id: string, patch: Partial<ClubMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const deliver = useCallback(
    async (m: ClubMessage, mimeHint?: string | null) => {
      if (!user) return;
      patchMessage(m.id, { _status: 'sending' });
      try {
        let image = m.image_url ?? null;
        if (image && !isRemoteUri(image)) {
          const { ext, type } = mimeFromUri(image, mimeHint);
          const path = `${clubId}/${m.id}.${ext}`;
          const buf = await (await fetch(image)).arrayBuffer();
          const { error: upErr } = await supabase.storage
            .from('chat-images')
            .upload(path, buf, { contentType: type, upsert: true });
          if (upErr) throw upErr;
          image = supabase.storage.from('chat-images').getPublicUrl(path).data.publicUrl;
        }
        const { error } = await supabase.from('messages').insert({
          id: m.id,
          club_id: clubId,
          user_id: user.id,
          content: m.content ?? '',
          reply_to: m.reply_to ?? null,
          image_url: image,
          kind: 'text',
        });
        // 23505: já tinha sido gravada (reenvio depois de uma resposta perdida)
        if (error && (error as any).code !== '23505') throw error;
        patchMessage(m.id, { _status: undefined, image_url: image });
      } catch {
        patchMessage(m.id, { _status: 'failed' });
      }
    },
    [user, clubId, patchMessage]
  );

  function enqueue(content: string, imageUri?: string | null, mime?: string | null) {
    if (!user) return;
    const msg: ClubMessage = {
      id: uuid(),
      club_id: clubId,
      user_id: user.id,
      content,
      created_at: new Date().toISOString(),
      reply_to: replyingTo?.id ?? null,
      image_url: imageUri ?? null,
      kind: 'text',
      user: {
        id: user.id,
        full_name: user.full_name,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
      },
      _status: 'sending',
    };
    setMessages((prev) => [msg, ...prev]);
    setReplyingTo(null);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    void deliver(msg, mime);
  }

  function handleSend() {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    enqueue(text);
  }

  async function handlePickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const caption = inputText.trim();
      setInputText('');
      enqueue(caption, asset.uri, asset.mimeType);
    } catch {
      Alert.alert(t('common.error'), t('chat.photoOpenFail'));
    }
  }

  function handleRetry(m: ClubMessage) {
    Alert.alert(t('chat.sendFail'), undefined, [
      { text: t('chat.retry'), onPress: () => void deliver(m) },
      {
        text: t('chat.discard'),
        style: 'destructive',
        onPress: () => setMessages((prev) => prev.filter((x) => x.id !== m.id)),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }

  // ── Reações, fixar, apagar ──
  async function toggleReaction(messageId: string, emoji: string) {
    if (!user) return;
    const has = (reactions[messageId] ?? []).some((r) => r.user_id === user.id && r.emoji === emoji);
    setReactions((prev) => {
      const list = prev[messageId] ?? [];
      return {
        ...prev,
        [messageId]: has
          ? list.filter((r) => !(r.user_id === user.id && r.emoji === emoji))
          : [...list.filter((r) => !(r.user_id === user.id && r.emoji === emoji)), { message_id: messageId, user_id: user.id, emoji }],
      };
    });
    const { error } = has
      ? await supabase.from('message_reactions').delete().match({ message_id: messageId, user_id: user.id, emoji })
      : await supabase.from('message_reactions').insert({ message_id: messageId, user_id: user.id, emoji });
    if (error) void loadReactions([messageId]);
  }

  async function setPin(messageId: string | null) {
    const prev = pinnedId;
    setPinnedId(messageId);
    const { error } = await supabase.rpc('pin_message', {
      p_club_id: clubId,
      p_message_id: messageId,
    });
    if (error) setPinnedId(prev);
  }

  function confirmDelete(m: ClubMessage) {
    Alert.alert(t('chat.deleteTitle'), t('chat.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.delete'),
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('messages').delete().eq('id', m.id);
          if (error) Alert.alert(t('common.error'), t('chat.deleteFail'));
        },
      },
    ]);
  }

  const sheetActions: SheetAction[] = useMemo(() => {
    const m = sheetMsg;
    if (!m) return [];
    const close = () => setSheetMsg(null);
    const author = authorOf(m, t('chat.member'));
    const list: SheetAction[] = [
      {
        key: 'reply',
        label: t('chat.reply'),
        icon: 'arrow-undo-outline',
        onPress: () => {
          close();
          setReplyingTo({ id: m.id, author, excerpt: excerptFor(m) });
        },
      },
      {
        key: 'pin',
        label: pinnedId === m.id ? t('chat.unpin') : t('chat.pin'),
        icon: pinnedId === m.id ? 'pin-outline' : 'pin',
        onPress: () => {
          close();
          void setPin(pinnedId === m.id ? null : m.id);
        },
      },
    ];
    if (m.content?.trim()) {
      list.push({
        key: 'copy',
        label: t('chat.copy'),
        icon: 'copy-outline',
        onPress: () => {
          close();
          Clipboard.setStringAsync(m.content.replace(/^> [^\n]+\n\n/, '')).catch(() => {});
        },
      });
    }
    if (m.user_id === user?.id || isAdmin) {
      list.push({
        key: 'delete',
        label: t('chat.delete'),
        icon: 'trash-outline',
        destructive: true,
        onPress: () => {
          close();
          confirmDelete(m);
        },
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetMsg, pinnedId, user?.id, isAdmin, t, excerptFor]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const away = e.nativeEvent.contentOffset.y > 420;
    if (away !== showJump) setShowJump(away);
  };

  function dayLabel(iso: string): string {
    const d = parseISO(iso);
    if (isToday(d)) return t('chat.today');
    if (isYesterday(d)) return t('chat.yesterday');
    const en = locale.code === 'en-US';
    const fmt = isSameYear(d, new Date())
      ? en ? 'EEE, MMM d' : "EEE, d 'de' MMM"
      : en ? 'MMM d, yyyy' : "d 'de' MMM 'de' yyyy";
    return format(d, fmt, { locale });
  }

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <LoadingMark size={72} />
      </View>
    );
  }

  const myInk = readableOn(clubColor, '#262D28', '#FFFFFF');
  const canSend = inputText.trim().length > 0;
  const headerHeight = topInset - Spacing.md;
  const listTop = topInset + (pinnedMsg ? PINNED_BAR_HEIGHT + Spacing.sm : 0);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        inverted
        extraData={{ reactions, highlight, dividerId, replyCache, focusTick, pinnedId }}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: listTop }]}
        onEndReached={loadOlderMessages}
        onEndReachedThreshold={0.3}
        onScroll={onScroll}
        scrollEventThrottle={64}
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={(info) => {
          flatListRef.current?.scrollToOffset({
            offset: info.averageItemLength * info.index,
            animated: false,
          });
          setTimeout(
            () =>
              flatListRef.current?.scrollToIndex({
                index: info.index,
                viewPosition: 0.5,
                animated: true,
              }),
            120
          );
        }}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: Spacing.md, alignItems: 'center' }}>
              <LoadingMark size={24} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: `${clubColor}22` }]}>
              <Ionicons name="chatbubbles-outline" size={32} color={colors.text} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('chat.emptyTitle')}</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {t('chat.emptyBody')}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const isMine = item.user_id === user?.id;
          const authorName = authorOf(item, t('chat.member'));
          const kind = item.kind ?? 'text';
          const isCard = (kind === 'event' || kind === 'poll') && !!item.ref_id;

          // a lista é invertida: index+1 é a mais antiga
          const older = messages[index + 1];
          const newer = messages[index - 1];
          const at = parseISO(item.created_at);
          const plain = (m?: ClubMessage) => !!m && (m.kind ?? 'text') === 'text';
          const joinsOlder =
            !isCard &&
            plain(older) &&
            older!.user_id === item.user_id &&
            isSameDay(parseISO(older!.created_at), at) &&
            at.getTime() - parseISO(older!.created_at).getTime() < GROUP_GAP_MS &&
            dividerId !== item.id;
          const joinsNewer =
            !isCard &&
            plain(newer) &&
            newer!.user_id === item.user_id &&
            isSameDay(parseISO(newer!.created_at), at) &&
            parseISO(newer!.created_at).getTime() - at.getTime() < GROUP_GAP_MS &&
            dividerId !== newer!.id;
          const isFirst = !joinsOlder;
          const isLast = !joinsNewer;
          const showDay = !older || !isSameDay(parseISO(older.created_at), at);

          // citação: coluna reply_to (com toque) ou o formato antigo "> autor: texto"
          let quote: { author: string; excerpt: string; onPress?: () => void } | null = null;
          if (item.reply_to) {
            const orig = messages.find((m) => m.id === item.reply_to);
            const data = orig
              ? { author: authorOf(orig, t('chat.member')), excerpt: excerptFor(orig) }
              : replyCache[item.reply_to];
            if (data) {
              quote = { ...data, onPress: () => void scrollToMessage(item.reply_to!) };
            }
          } else {
            const legacy = (item.content ?? '').match(/^> ([^\n]+)\n\n/);
            if (legacy) {
              const i = legacy[1].indexOf(': ');
              quote =
                i > 0
                  ? { author: legacy[1].slice(0, i), excerpt: legacy[1].slice(i + 2) }
                  : { author: '', excerpt: legacy[1] };
            }
          }

          const card = isCard ? (
            kind === 'event' ? (
              <EventCard
                eventId={item.ref_id!}
                color={clubColor}
                refreshKey={focusTick}
                onOpen={() => navigation.navigate('EventDetail', { eventId: item.ref_id!, clubId })}
                onLongPress={() => setSheetMsg(item)}
              />
            ) : (
              <PollCard
                pollId={item.ref_id!}
                color={clubColor}
                refreshKey={focusTick}
                onOpen={() => navigation.navigate('PollDetail', { pollId: item.ref_id!, clubId })}
                onLongPress={() => setSheetMsg(item)}
              />
            )
          ) : undefined;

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

              {dividerId === item.id ? (
                <View style={styles.newWrap} accessible accessibilityLabel={t('chat.newMessages')}>
                  <View style={[styles.newLine, { backgroundColor: clubColor }]} />
                  <Text style={[styles.newText, { color: colors.text }]}>{t('chat.newMessages')}</Text>
                  <View style={[styles.newLine, { backgroundColor: clubColor }]} />
                </View>
              ) : null}

              <MessageBubble
                msg={item}
                isMine={isMine}
                isFirst={isFirst}
                isLast={isLast}
                authorName={authorName}
                clubColor={clubColor}
                myInk={myInk}
                quote={quote}
                reactions={groupReactions(reactions[item.id], user?.id)}
                highlightToken={highlight?.id === item.id ? highlight.token : undefined}
                card={card}
                onLongPress={() => setSheetMsg(item)}
                onAvatarPress={() =>
                  navigation.navigate('MemberProfile', { clubId, userId: item.user_id })
                }
                onImagePress={setViewerUri}
                onReactionPress={(emoji) => void toggleReaction(item.id, emoji)}
                onRetry={() => handleRetry(item)}
              />
            </View>
          );
        }}
      />

      {pinnedMsg ? (
        <PinnedBar
          top={headerHeight}
          color={clubColor}
          excerpt={`${authorOf(pinnedMsg, t('chat.member'))}: ${excerptFor(pinnedMsg)}`}
          onPress={() => void scrollToMessage(pinnedMsg.id)}
          onUnpin={() => void setPin(null)}
        />
      ) : null}

      {showJump ? (
        <Pressable
          onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel={t('chat.a11yJump')}
          style={({ pressed }) => [
            styles.jumpBtn,
            {
              bottom: 76 + composerBottom + (replyingTo ? 52 : 0),
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-down" size={20} color={colors.text} />
        </Pressable>
      ) : null}

      {/* ── Composer ── */}
      <View style={[styles.composer, { paddingBottom: composerBottom }]}>
        {replyingTo ? (
          <ReplyBar
            author={replyingTo.author}
            excerpt={replyingTo.excerpt}
            color={clubColor}
            onCancel={() => setReplyingTo(null)}
          />
        ) : null}

        <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable
            onPress={handlePickPhoto}
            accessibilityRole="button"
            accessibilityLabel={t('chat.a11yAttach')}
            hitSlop={4}
            style={({ pressed }) => [styles.attachBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="image-outline" size={22} color={colors.textSecondary} />
          </Pressable>
          <TextInput
            placeholder={t('chat.placeholder')}
            placeholderTextColor={colors.textDisabled}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            accessibilityLabel={t('chat.a11yInput')}
            style={[styles.textInput, { color: colors.text }]}
          />
          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={t('chat.a11ySend')}
            accessibilityState={{ disabled: !canSend }}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: canSend ? clubColor : colors.surfaceElevated,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="arrow-up" size={20} color={canSend ? myInk : colors.textDisabled} />
          </Pressable>
        </View>
      </View>

      <ReactionSheet
        visible={!!sheetMsg}
        myEmojis={(sheetMsg ? reactions[sheetMsg.id] ?? [] : [])
          .filter((r) => r.user_id === user?.id)
          .map((r) => r.emoji)}
        actions={sheetActions}
        onReact={(emoji) => {
          const m = sheetMsg;
          setSheetMsg(null);
          if (m) void toggleReaction(m.id, emoji);
        }}
        onClose={() => setSheetMsg(null)}
      />
      <ImageViewer uri={viewerUri} onClose={() => setViewerUri(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  listContent: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md },
  emptyContainer: {
    transform: [{ scaleY: -1 }],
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
  emptyTitle: { fontSize: Typography.size.xl, fontFamily: Typography.fontFamily.display, textAlign: 'center' },
  emptySubtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.5,
  },

  dayWrap: { alignItems: 'center', marginVertical: Spacing.md },
  dayPill: { paddingHorizontal: Spacing.md, paddingVertical: 4, borderRadius: Radius.full },
  dayText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    textTransform: 'capitalize',
  },

  newWrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.md },
  newLine: { flex: 1, height: 1.5, borderRadius: 1, opacity: 0.7 },
  newText: { fontSize: Typography.size.xs, fontFamily: Typography.fontFamily.bodyBold, letterSpacing: 0.4 },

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

  composer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderRadius: 24,
    paddingLeft: 6,
    paddingRight: 5,
    paddingVertical: 5,
    gap: Spacing.xs,
  },
  attachBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  textInput: {
    flex: 1,
    maxHeight: 110,
    minHeight: 36,
    paddingTop: 8,
    paddingBottom: 8,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

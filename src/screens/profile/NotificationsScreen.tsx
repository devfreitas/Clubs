import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, isToday, isTomorrow } from 'date-fns';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { t, useLang, dateLocale } from '../../i18n';
import LoadingMark from '../../components/ui/LoadingMark';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useClubsStore } from '../../store/clubsStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import ScreenHeader from '../../components/ui/ScreenHeader';
import type { MainTabParamList } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';

interface NoticeItem {
  id: string;
  kind: 'event_soon' | 'rsvp_pending' | 'poll_pending';
  clubId: string;
  clubName: string;
  clubColor: string;
  title: string;
  subtitle: string;
  badge: string;
  targetId: string;
  sortDate: number;
}

export default function NotificationsScreen() {
  const tabInset = useTabBarInset();
  useLang();
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { clubs } = useClubsStore();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotices = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const clubIds = clubs.map((c) => c.id);
      if (clubIds.length === 0) {
        setNotices([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const clubMap = new Map(
        clubs.map((c) => [c.id, { name: c.name, color: c.color || colors.accent }])
      );

      const nowIso = new Date().toISOString();

      // Busca encontros futuros e votações em aberto dos clubes do usuário
      const [eventsRes, rsvpsRes, pollsRes, votesRes] = await Promise.all([
        supabase
          .from('events')
          .select('id, club_id, title, date, location')
          .in('club_id', clubIds)
          .gte('date', nowIso)
          .order('date', { ascending: true })
          .limit(30),
        supabase
          .from('rsvps')
          .select('event_id, status')
          .eq('user_id', user.id),
        supabase
          .from('polls')
          .select('id, club_id, question, closes_at, created_at')
          .in('club_id', clubIds)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('poll_votes')
          .select('poll_id')
          .eq('user_id', user.id),
      ]);

      const rsvpMap = new Map<string, string>(
        (rsvpsRes.data ?? []).map((r: any) => [r.event_id, r.status])
      );
      const votedPollIds = new Set<string>(
        (votesRes.data ?? []).map((v: any) => v.poll_id)
      );

      const items: NoticeItem[] = [];
      const nowMs = Date.now();

      for (const ev of eventsRes.data ?? []) {
        const clubInfo = clubMap.get(ev.club_id);
        if (!clubInfo) continue;

        const parsed = parseISO(ev.date);
        const eventMs = parsed.getTime();
        const myStatus = rsvpMap.get(ev.id);
        const soon = isToday(parsed) || isTomorrow(parsed);

        if (soon) {
          const dayLabel = isToday(parsed) ? t('a.notif.today') : t('a.notif.tomorrow');
          const timeLabel = format(parsed, 'HH:mm', { locale: dateLocale() });
          items.push({
            id: `soon-${ev.id}`,
            kind: 'event_soon',
            clubId: ev.club_id,
            clubName: clubInfo.name,
            clubColor: clubInfo.color,
            title: ev.title,
            subtitle: `${t('a.notif.dayAt', { day: dayLabel, time: timeLabel })}${ev.location ? ` · ${ev.location}` : ''}`,
            badge: dayLabel.toUpperCase(),
            targetId: ev.id,
            sortDate: eventMs,
          });
        } else if (!myStatus) {
          items.push({
            id: `rsvp-${ev.id}`,
            kind: 'rsvp_pending',
            clubId: ev.club_id,
            clubName: clubInfo.name,
            clubColor: clubInfo.color,
            title: ev.title,
            subtitle: format(parsed, t('a.fmt.weekdayShortTime'), { locale: dateLocale() }),
            badge: t('a.notif.badgeRsvp'),
            targetId: ev.id,
            sortDate: eventMs,
          });
        }
      }

      for (const poll of pollsRes.data ?? []) {
        const clubInfo = clubMap.get(poll.club_id);
        if (!clubInfo) continue;

        const isClosed =
          poll.closes_at != null && new Date(poll.closes_at).getTime() <= nowMs;
        if (isClosed || votedPollIds.has(poll.id)) continue;

        items.push({
          id: `poll-${poll.id}`,
          kind: 'poll_pending',
          clubId: poll.club_id,
          clubName: clubInfo.name,
          clubColor: clubInfo.color,
          title: poll.question,
          subtitle: poll.closes_at
            ? t('c.poll.closesOn', { date: format(parseISO(poll.closes_at), t('c.fmt.dayMonth'), { locale: dateLocale() }) })
            : t('a.notif.pollWaiting'),
          badge: t('a.notif.badgePoll'),
          targetId: poll.id,
          sortDate: new Date(poll.created_at).getTime(),
        });
      }

      // Lembretes urgentes primeiro, depois votações e confirmações
      items.sort((a, b) => {
        const rank = (k: NoticeItem['kind']) =>
          k === 'event_soon' ? 0 : k === 'poll_pending' ? 1 : 2;
        const diff = rank(a.kind) - rank(b.kind);
        return diff !== 0 ? diff : a.sortDate - b.sortDate;
      });

      setNotices(items);
    } catch (err) {
      console.error('Erro ao carregar avisos:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubs, colors.accent, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    loadNotices();
  }, [loadNotices]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadNotices();
    });
    return unsubscribe;
  }, [navigation, loadNotices]);

  function openNotice(item: NoticeItem) {
    if (item.kind === 'poll_pending') {
      (navigation as any).navigate('Clubs', {
        screen: 'PollDetail',
        params: { pollId: item.targetId, clubId: item.clubId },
      });
    } else {
      (navigation as any).navigate('Clubs', {
        screen: 'EventDetail',
        params: { eventId: item.targetId, clubId: item.clubId },
      });
    }
  }

  const iconForKind = (kind: NoticeItem['kind']): keyof typeof Ionicons.glyphMap => {
    switch (kind) {
      case 'event_soon':
        return 'alarm-outline';
      case 'poll_pending':
        return 'bar-chart-outline';
      case 'rsvp_pending':
        return 'calendar-outline';
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadNotices();
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <ScreenHeader eyebrow={t('a.notif.eyebrow')} title={t('nav.notices')} />

        {loading ? (
          <View style={styles.loadingWrap}>
            <LoadingMark size={72} />
          </View>
        ) : notices.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: `${colors.accent}15` },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={36}
                color={colors.accent}
              />
            </View>

            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('a.notif.allCaught')}
            </Text>

            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {t('a.notif.allCaughtBody')}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {notices.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => openNotice(item)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <View
                  style={[styles.accentBar, { backgroundColor: item.clubColor }]}
                />
                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: `${item.clubColor}1A` },
                      ]}
                    >
                      <Ionicons
                        name={iconForKind(item.kind)}
                        size={12}
                        color={item.clubColor}
                      />
                      <Text
                        style={[styles.badgeText, { color: item.clubColor }]}
                      >
                        {item.badge}
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.clubName, { color: colors.textSecondary }]}
                    >
                      {item.clubName}
                    </Text>
                  </View>

                  <Text
                    numberOfLines={2}
                    style={[styles.cardTitle, { color: colors.text }]}
                  >
                    {item.title}
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={[styles.cardSub, { color: colors.textSecondary }]}
                  >
                    {item.subtitle}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textDisabled}
                />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  loadingWrap: {
    paddingVertical: Spacing['3xl'],
    alignItems: 'center',
  },
  list: {
    gap: Spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    paddingRight: Spacing.md,
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  cardBody: {
    flex: 1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    gap: 4,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.6,
  },
  clubName: {
    flexShrink: 1,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
  },
  cardTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size.md * 1.3,
  },
  cardSub: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  emptyCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing['2xl'],
    alignItems: 'center',
    marginTop: 0,
  },
  iconCircle: {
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
  },
});

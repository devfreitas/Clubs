import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO, startOfDay, isToday } from 'date-fns';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { cacheGet, cacheSet } from '../../lib/cache';
import EmptyState from '../../components/ui/EmptyState';
import { useT, dateLocale } from '../../i18n';
import { Typography, Spacing, Radius } from '../../constants/theme';
import ScreenHeader from '../../components/ui/ScreenHeader';
import type { AgendaStackParamList, ClubEvent, RsvpStatus } from '../../types';
import { useTabBarInset } from '../../hooks/useTabBarInset';

interface AgendaEventItem extends ClubEvent {
  club_name: string;
  club_color: string;
  my_rsvp: RsvpStatus | null;
}

interface DayGroup {
  key: string;
  date: Date;
  events: AgendaEventItem[];
}

type AgendaRow =
  | { kind: 'month'; key: string; label: string }
  | { kind: 'day'; day: DayGroup };

type Props = NativeStackScreenProps<AgendaStackParamList, 'AgendaList'>;

export default function AgendaListScreen({ navigation }: Props) {
  const tabInset = useTabBarInset();
  const { colors } = useTheme();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [events, setEvents] = useState<AgendaEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const t = useT();

  const loadAgenda = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;
      if (!currentUserId) return;

      // 1. Busca todos os eventos dos clubes do usuário (graças à política RLS de events)
      const { data: eventsData, error } = await supabase
        .from('events')
        .select(`
          *,
          club:clubs (name, color),
          rsvps (status, user_id)
        `)
        .order('date', { ascending: tab === 'upcoming' });

      if (error) throw error;

      const formatted: AgendaEventItem[] = (eventsData || []).map((e: any) => {
        const myRsvpObj = e.rsvps?.find((r: any) => r.user_id === currentUserId);
        return {
          id: e.id,
          club_id: e.club_id,
          title: e.title,
          description: e.description,
          date: e.date,
          location: e.location,
          created_by: e.created_by,
          created_at: e.created_at,
          club_name: e.club?.name || t('b.clubFallback'),
          club_color: e.club?.color || colors.accent,
          my_rsvp: (myRsvpObj?.status as RsvpStatus) ?? null,
        };
      });

      setEvents(formatted);
      setLoadFailed(false);
      void cacheSet(`agenda.${currentUserId}.${tab}`, formatted);
    } catch (err) {
      const { data: { session: s2 } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } } as any));
      const cached = s2?.user?.id ? await cacheGet<AgendaEventItem[]>(`agenda.${s2.user.id}.${tab}`) : null;
      if (cached) setEvents(cached.value);
      else setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, colors.accent]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/tab change
    loadAgenda();
  }, [loadAgenda]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAgenda();
  };

  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

  // "Próximos" começa no início de hoje: os encontros de hoje que já passaram
  // continuam visíveis (riscados), como numa agenda de verdade.
  const rows = useMemo<AgendaRow[]>(() => {
    const todayStart = startOfDay(new Date());
    const list = events.filter((e) => {
      const d = parseISO(e.date);
      return tab === 'upcoming' ? d >= todayStart : d < todayStart;
    });

    const out: AgendaRow[] = [];
    let currentMonth = '';
    let currentDay: DayGroup | null = null;

    list.forEach((e) => {
      const d = parseISO(e.date);
      const monthKey = format(d, 'yyyy-MM');
      const dayKey = format(d, 'yyyy-MM-dd');

      if (monthKey !== currentMonth) {
        currentMonth = monthKey;
        out.push({
          kind: 'month',
          key: monthKey,
          label: format(d, t('c.fmt.monthYear'), { locale: dateLocale() }),
        });
      }
      if (!currentDay || currentDay.key !== dayKey) {
        currentDay = { key: dayKey, date: d, events: [] };
        out.push({ kind: 'day', day: currentDay });
      }
      currentDay.events.push(e);
    });

    // Em "Próximos", sempre mostra o marcador de hoje, mesmo sem encontros.
    if (tab === 'upcoming') {
      const hasToday = out.some((r) => r.kind === 'day' && isToday(r.day.date));
      if (!hasToday) {
        const todayRow: AgendaRow = {
          kind: 'day',
          day: { key: 'today', date: new Date(), events: [] },
        };
        // Antes de tudo (hoje vem sempre antes dos próximos dias).
        out.unshift(todayRow);
      }
    }
    return out;
  }, [events, tab]);

  const hasEvents = rows.some((r) => r.kind === 'day' && r.day.events.length > 0);

  const renderEmptyState = () => {
    if (loading) return null;
    if (loadFailed) {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title={t('agenda.loadError')}
          subtitle={t('common.errorHint')}
          actionLabel={t('common.retry')}
          onAction={() => { setLoadFailed(false); setLoading(true); void loadAgenda(); }}
        />
      );
    }
    return (
      <EmptyState
        icon={tab === 'upcoming' ? 'calendar-outline' : 'time-outline'}
        title={tab === 'upcoming' ? t('agenda.emptyUpcoming') : t('agenda.emptyPast')}
        subtitle={tab === 'upcoming' ? t('agenda.emptyUpcomingBody') : t('agenda.emptyPastBody')}
      />
    );
  };

  const openEvent = (item: AgendaEventItem) =>
    navigation.navigate('EventDetail', { eventId: item.id, clubId: item.club_id });

  const renderRow = ({ item: row }: { item: AgendaRow }) => {
    if (row.kind === 'month') {
      return (
        <View style={styles.row}>
          <View style={styles.dateCol} />
          <View style={styles.lineCol}>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
          </View>
          <Text style={[styles.monthLabel, { color: colors.textSecondary }]}>
            {row.label}
          </Text>
        </View>
      );
    }

    const { day } = row;
    const today = isToday(day.date);
    const weekday = format(day.date, 'EEE', { locale: dateLocale() })
      .replace('.', '')
      .toUpperCase();
    const expanded = !!expandedDays[day.key];
    const visible = expanded ? day.events : day.events.slice(0, MAX_VISIBLE);
    const hidden = day.events.length - visible.length;

    return (
      <View style={[styles.row, styles.dayRow, { borderTopColor: colors.border }]}>
        {/* Data */}
        <View style={styles.dateCol}>
          {today ? (
            <View style={[styles.todayBadge, { backgroundColor: colors.accent }]}>
              <Text style={[styles.todayLabel, { color: colors.onAccent }]}>{t('c.agenda.todayCaps')}</Text>
              <Text style={[styles.todayNumber, { color: colors.onAccent }]}>
                {format(day.date, 'd')}
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.weekday, { color: colors.textSecondary }]}>
                {weekday}
              </Text>
              <Text style={[styles.dayNumber, { color: colors.text }]}>
                {format(day.date, 'd')}
              </Text>
            </>
          )}
        </View>

        {/* Linha do tempo */}
        <View style={styles.lineCol}>
          <View style={[styles.line, { backgroundColor: colors.border }]} />
          <View
            style={[
              styles.node,
              today
                ? { backgroundColor: colors.accent, borderColor: colors.accent }
                : { backgroundColor: colors.background, borderColor: colors.textDisabled },
            ]}
          />
        </View>

        {/* Encontros do dia */}
        <View style={styles.eventsCol}>
          {day.events.length === 0 ? (
            <Text style={[styles.emptyDay, { color: colors.textSecondary }]}>
              {t('c.agenda.nothingToday')}
            </Text>
          ) : (
            visible.map((ev) => {
              const done = parseISO(ev.date) < new Date();
              const confirmed = ev.my_rsvp === 'going';
              const maybe = ev.my_rsvp === 'maybe';
              return (
                <Pressable
                  key={ev.id}
                  onPress={() => openEvent(ev)}
                  accessibilityRole="button"
                  accessibilityLabel={`${ev.title}, ${format(parseISO(ev.date), 'HH:mm')}, ${ev.club_name}`}
                  style={({ pressed }) => [styles.eventRow, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Text style={[styles.time, { color: colors.textSecondary }]}>
                    {format(parseISO(ev.date), 'HH:mm')}
                  </Text>
                  <View
                    style={[
                      styles.dot,
                      confirmed
                        ? { backgroundColor: ev.club_color, borderColor: ev.club_color }
                        : { backgroundColor: 'transparent', borderColor: ev.club_color },
                    ]}
                  />
                  <View style={styles.eventText}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.eventTitle,
                        {
                          color: done ? colors.textSecondary : colors.text,
                          textDecorationLine: done ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {ev.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.eventMeta, { color: colors.textDisabled }]}
                    >
                      {ev.club_name}
                      {ev.location ? `  ·  ${ev.location}` : ''}
                    </Text>
                  </View>
                  {confirmed ? (
                    <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                  ) : maybe ? (
                    <Ionicons name="help-circle-outline" size={18} color={colors.textSecondary} />
                  ) : null}
                </Pressable>
              );
            })
          )}

          {hidden > 0 || (expanded && day.events.length > MAX_VISIBLE) ? (
            <Pressable
              onPress={() => setExpandedDays((p) => ({ ...p, [day.key]: !expanded }))}
              hitSlop={8}
              style={styles.moreBtn}
            >
              <Text style={[styles.moreText, { color: colors.textSecondary }]}>
                {expanded ? 'mostrar menos' : `+ ${hidden} ${hidden === 1 ? 'encontro' : 'encontros'}`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={rows}
        keyExtractor={(item, i) =>
          item.kind === 'month' ? `m-${item.key}` : `d-${item.day.key}-${i}`
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: tabInset }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader
              eyebrow={t('c.agenda.eyebrow')}
              title={t('nav.agenda')}
            />

            {/* Abas de Filtro: Próximos vs Passados */}
            <View
              style={[
                styles.tabContainer,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Pressable
                onPress={() => setTab('upcoming')}
                style={[
                  styles.tabButton,
                  tab === 'upcoming' && {
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    {
                      color:
                        tab === 'upcoming'
                          ? colors.accent
                          : colors.textSecondary,
                      fontFamily:
                        tab === 'upcoming'
                          ? Typography.fontFamily.bodyBold
                          : Typography.fontFamily.bodyMedium,
                    },
                  ]}
                >
                  {t('c.agenda.upcomingShort')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('past')}
                style={[
                  styles.tabButton,
                  tab === 'past' && {
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    {
                      color:
                        tab === 'past'
                          ? colors.accent
                          : colors.textSecondary,
                      fontFamily:
                        tab === 'past'
                          ? Typography.fontFamily.bodyBold
                          : Typography.fontFamily.bodyMedium,
                    },
                  ]}
                >
                  {t('c.agenda.pastShort')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.legend}>
              <View style={[styles.legendDot, { backgroundColor: colors.textSecondary, borderColor: colors.textSecondary }]} />
              <Text style={[styles.legendText, { color: colors.textSecondary }]}>confirmado</Text>
              <View style={[styles.legendDot, { borderColor: colors.textSecondary }]} />
              <Text style={[styles.legendText, { color: colors.textSecondary }]}>pendente</Text>
            </View>
          </View>
        }
        renderItem={renderRow}
        ListFooterComponent={
          <>{!hasEvents ? renderEmptyState() : null}</>
        }
      />
    </View>
  );
}

const MAX_VISIBLE = 3;
const DATE_COL = 52;
const LINE_COL = 28;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: 140, // espaço para a tab bar flutuante
  },
  header: {
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonText: {
    fontSize: Typography.size.sm,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'flex-end',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    marginLeft: Spacing.sm,
  },
  legendText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  row: {
    flexDirection: 'row',
  },
  dayRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.md,
    minHeight: 72,
  },
  dateCol: {
    width: DATE_COL,
    alignItems: 'flex-start',
    paddingTop: 2,
  },
  weekday: {
    fontSize: 10,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.2,
  },
  dayNumber: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * 1.15,
  },
  todayBadge: {
    width: 46,
    height: 54,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayLabel: {
    fontSize: 9,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 1.2,
  },
  todayNumber: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * 1.15,
  },
  lineCol: {
    width: LINE_COL,
    alignItems: 'center',
  },
  line: {
    position: 'absolute',
    top: -Spacing.md,
    bottom: -Spacing.md,
    width: 1.5,
  },
  node: {
    marginTop: 10,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  eventsCol: {
    flex: 1,
    gap: 2,
  },
  monthLabel: {
    flex: 1,
    paddingVertical: Spacing.md,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 48,
  },
  time: {
    width: 40,
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.8,
  },
  eventText: {
    flex: 1,
    gap: 1,
  },
  eventTitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodyMedium,
    lineHeight: Typography.size.md * 1.3,
  },
  eventMeta: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
  emptyDay: {
    paddingTop: 4,
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    fontStyle: 'italic',
  },
  moreBtn: {
    paddingLeft: 40 + Spacing.sm + 9 + Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  moreText: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyMedium,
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
  },
});

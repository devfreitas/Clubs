import React, { useEffect, useState, useCallback } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabParamList } from '../types';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/authStore';
import { useClubsStore } from '../store/clubsStore';
import { supabase } from '../lib/supabase';
import AppTabBar from './AppTabBar';
import { useT } from '../i18n';

// Tab navigators / screens
import ClubsNavigator from './ClubsNavigator';
import AgendaNavigator from './AgendaNavigator';
import NotificationsScreen from '../screens/profile/NotificationsScreen';
import ProfileNavigator from './ProfileNavigator';

const Tab = createBottomTabNavigator<MainTabParamList>();

type IconName = React.ComponentProps<typeof Ionicons>['name'];
import { useTotalUnread, useUnreadSync } from '../store/unreadStore';

function tabIcon(active: IconName, inactive: IconName) {
  return function TabIcon({
    focused,
    color,
    size,
  }: {
    focused: boolean;
    color: string;
    size: number;
  }) {
    return (
      <Ionicons name={focused ? active : inactive} size={size} color={color} />
    );
  };
}

export default function MainTabNavigator() {
  const t = useT();
  useUnreadSync();
  const totalUnread = useTotalUnread();
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { clubs } = useClubsStore();
  const [pendingNotices, setPendingNotices] = useState(0);

  const refreshNoticeCount = useCallback(async () => {
    if (!user || clubs.length === 0) {
      setPendingNotices(0);
      return;
    }
    try {
      const clubIds = clubs.map((c) => c.id);
      const nowIso = new Date().toISOString();
      const [eventsRes, rsvpsRes, pollsRes, votesRes] = await Promise.all([
        supabase.from('events').select('id').in('club_id', clubIds).gte('date', nowIso).limit(30),
        supabase.from('rsvps').select('event_id').eq('user_id', user.id),
        supabase.from('polls').select('id, closes_at').in('club_id', clubIds).limit(30),
        supabase.from('poll_votes').select('poll_id').eq('user_id', user.id),
      ]);
      const rsvpSet = new Set((rsvpsRes.data ?? []).map((r: any) => r.event_id));
      const voteSet = new Set((votesRes.data ?? []).map((v: any) => v.poll_id));
      const nowMs = Date.now();
      const pendingEvents = (eventsRes.data ?? []).filter((e: any) => !rsvpSet.has(e.id)).length;
      const pendingPolls = (pollsRes.data ?? []).filter(
        (p: any) =>
          (p.closes_at == null || new Date(p.closes_at).getTime() > nowMs) &&
          !voteSet.has(p.id)
      ).length;
      setPendingNotices(pendingEvents + pendingPolls);
    } catch {
      // silencioso
    }
  }, [clubs, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount/deps change
    refreshNoticeCount();
  }, [refreshNoticeCount]);

  return (
    <Tab.Navigator
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tab.Screen
        name="Clubs"
        component={ClubsNavigator}
        options={{
          title: t('nav.clubs'),
          tabBarBadge: totalUnread > 0 ? totalUnread : undefined,
          tabBarIcon: tabIcon('people', 'people-outline'),
        }}
      />
      <Tab.Screen
        name="Agenda"
        component={AgendaNavigator}
        options={{
          title: t('nav.agenda'),
          tabBarIcon: tabIcon('calendar', 'calendar-outline'),
        }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        listeners={{
          focus: () => {
            refreshNoticeCount();
          },
        }}
        options={{
          title: t('nav.notices'),
          tabBarBadge: pendingNotices > 0 ? pendingNotices : undefined,
          tabBarIcon: tabIcon('notifications', 'notifications-outline'),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileNavigator}
        options={{
          title: t('nav.profile'),
          tabBarIcon: tabIcon('person', 'person-outline'),
        }}
      />
    </Tab.Navigator>
  );
}

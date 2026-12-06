import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AgendaStackParamList } from '../types';
import { useT } from '../i18n';
import { useTheme } from '../hooks/useTheme';
import { getFloatingStackScreenOptions } from './headerOptions';

import AgendaListScreen from '../screens/agenda/AgendaListScreen';
import EventDetailScreen from '../screens/agenda/EventDetailScreen';
import EventAgendaScreen from '../screens/agenda/EventAgendaScreen';
import EventMinutesScreen from '../screens/agenda/EventMinutesScreen';
import MemberProfileScreen from '../screens/clubs/MemberProfileScreen';

const Stack = createNativeStackNavigator<AgendaStackParamList>();

export default function AgendaNavigator() {
  const t = useT();
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={getFloatingStackScreenOptions(colors)}
    >
      <Stack.Screen
        name="AgendaList"
        component={AgendaListScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: t('a.nav.event') }}
      />
      <Stack.Screen
        name="EventAgenda"
        component={EventAgendaScreen as any}
        options={{ title: t('a.nav.agenda') }}
      />
      <Stack.Screen
        name="EventMinutes"
        component={EventMinutesScreen as any}
        options={{ title: t('a.nav.minutes') }}
      />
      <Stack.Screen
        name="MemberProfile"
        component={MemberProfileScreen as any}
        options={{ title: t('a.nav.profile') }}
      />
    </Stack.Navigator>
  );
}

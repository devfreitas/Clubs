import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ClubsStackParamList } from '../types';
import { useT } from '../i18n';
import { useTheme } from '../hooks/useTheme';
import { getFloatingStackScreenOptions, getStackScreenOptions } from './headerOptions';

// Screens
import ClubListScreen from '../screens/clubs/ClubListScreen';
import ClubHubScreen from '../screens/clubs/ClubHubScreen';
import CreateClubScreen from '../screens/clubs/CreateClubScreen';
import JoinClubScreen from '../screens/clubs/JoinClubScreen';
import EditClubScreen from '../screens/clubs/EditClubScreen';
import ClubMembersScreen from '../screens/clubs/ClubMembersScreen';
import MemberProfileScreen from '../screens/clubs/MemberProfileScreen';
import ClubChatScreen from '../screens/clubs/ClubChatScreen';
import EventDetailScreen from '../screens/agenda/EventDetailScreen';
import CreateEventScreen from '../screens/agenda/CreateEventScreen';
import ClubEventsListScreen from '../screens/agenda/ClubEventsListScreen';
import PollsListScreen from '../screens/polls/PollsListScreen';
import PollDetailScreen from '../screens/polls/PollDetailScreen';
import CreatePollScreen from '../screens/polls/CreatePollScreen';
import ClubCyclesScreen from '../screens/clubs/ClubCyclesScreen';
import CycleDetailScreen from '../screens/clubs/CycleDetailScreen';
import SuggestionsScreen from '../screens/clubs/SuggestionsScreen';
import InviteShareScreen from '../screens/clubs/InviteShareScreen';
import EventAgendaScreen from '../screens/agenda/EventAgendaScreen';
import EventMinutesScreen from '../screens/agenda/EventMinutesScreen';

const Stack = createNativeStackNavigator<ClubsStackParamList>();

export default function ClubsNavigator() {
  const t = useT();
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={getFloatingStackScreenOptions(colors)}
    >
      <Stack.Screen
        name="ClubList"
        component={ClubListScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ClubHub"
        component={ClubHubScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: '' }}
      />
      <Stack.Screen
        name="CreateClub"
        component={CreateClubScreen}
        options={{
          ...getStackScreenOptions(colors),
          headerTransparent: false,
          headerBackVisible: undefined,
          headerLeft: undefined,
          headerTitle: undefined,
          presentation: 'modal',
          title: t('a.nav.newClub'),
        }}
      />
      <Stack.Screen
        name="JoinClub"
        component={JoinClubScreen}
        options={{
          ...getStackScreenOptions(colors),
          headerTransparent: false,
          headerBackVisible: undefined,
          headerLeft: undefined,
          headerTitle: undefined,
          presentation: 'modal',
          title: t('a.nav.joinClub'),
        }}
      />
      <Stack.Screen
        name="EditClub"
        component={EditClubScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.settings') }}
      />
      <Stack.Screen
        name="ClubMembers"
        component={ClubMembersScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.members') }}
      />
      <Stack.Screen
        name="MemberProfile"
        component={MemberProfileScreen}
        options={{ title: t('a.nav.profile') }}
      />
      <Stack.Screen
        name="ClubChat"
        component={ClubChatScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.chat') }}
      />
      <Stack.Screen
        name="ClubEventsList"
        component={ClubEventsListScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.events') }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: t('a.nav.event') }}
      />
      <Stack.Screen
        name="CreateEvent"
        component={CreateEventScreen}
        options={{
          ...getStackScreenOptions(colors),
          headerTransparent: false,
          headerBackVisible: undefined,
          headerLeft: undefined,
          headerTitle: undefined,
          presentation: 'modal',
          title: t('a.nav.newEvent'),
        }}
      />
      <Stack.Screen
        name="PollsList"
        component={PollsListScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.polls') }}
      />
      <Stack.Screen
        name="PollDetail"
        component={PollDetailScreen}
        options={{ title: t('a.nav.poll') }}
      />
      <Stack.Screen
        name="CreatePoll"
        component={CreatePollScreen}
        options={{
          ...getStackScreenOptions(colors),
          headerTransparent: false,
          headerBackVisible: undefined,
          headerLeft: undefined,
          headerTitle: undefined,
          presentation: 'modal',
          title: t('a.nav.newPoll'),
        }}
      />
      <Stack.Screen
        name="ClubCycles"
        component={ClubCyclesScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.cycles') }}
      />
      <Stack.Screen
        name="CycleDetail"
        component={CycleDetailScreen}
        options={{ title: t('a.nav.cycle') }}
      />
      <Stack.Screen
        name="Suggestions"
        component={SuggestionsScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.suggestions') }}
      />
      <Stack.Screen
        name="EventAgenda"
        component={EventAgendaScreen}
        options={{ title: t('a.nav.agenda') }}
      />
      <Stack.Screen
        name="EventMinutes"
        component={EventMinutesScreen}
        options={{ title: t('a.nav.minutes') }}
      />
      <Stack.Screen
        name="InviteShare"
        component={InviteShareScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: t('a.nav.invite') }}
      />
    </Stack.Navigator>
  );
}

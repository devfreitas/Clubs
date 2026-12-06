import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ClubsStackParamList } from '../types';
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
          title: 'Novo Clube',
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
          title: 'Entrar num Clube',
        }}
      />
      <Stack.Screen
        name="EditClub"
        component={EditClubScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Configurações' }}
      />
      <Stack.Screen
        name="ClubMembers"
        component={ClubMembersScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Membros' }}
      />
      <Stack.Screen
        name="MemberProfile"
        component={MemberProfileScreen}
        options={{ title: 'Perfil' }}
      />
      <Stack.Screen
        name="ClubChat"
        component={ClubChatScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Chat do Clube' }}
      />
      <Stack.Screen
        name="ClubEventsList"
        component={ClubEventsListScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Encontros' }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: 'Encontro' }}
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
          title: 'Novo Encontro',
        }}
      />
      <Stack.Screen
        name="PollsList"
        component={PollsListScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Votações' }}
      />
      <Stack.Screen
        name="PollDetail"
        component={PollDetailScreen}
        options={{ title: 'Votação' }}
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
          title: 'Nova Votação',
        }}
      />
      <Stack.Screen
        name="ClubCycles"
        component={ClubCyclesScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Leituras e filmes' }}
      />
      <Stack.Screen
        name="CycleDetail"
        component={CycleDetailScreen}
        options={{ title: 'Ciclo' }}
      />
      <Stack.Screen
        name="Suggestions"
        component={SuggestionsScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Sugestões' }}
      />
      <Stack.Screen
        name="EventAgenda"
        component={EventAgendaScreen}
        options={{ title: 'Pauta' }}
      />
      <Stack.Screen
        name="EventMinutes"
        component={EventMinutesScreen}
        options={{ title: 'Ata' }}
      />
      <Stack.Screen
        name="InviteShare"
        component={InviteShareScreen}
        getId={({ params }) => (params as any)?.clubId}
        options={{ title: 'Convidar' }}
      />
    </Stack.Navigator>
  );
}

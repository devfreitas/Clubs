import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ClubsStackParamList } from '../types';
import { useTheme } from '../hooks/useTheme';
import { Typography } from '../constants/theme';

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
import NotesListScreen from '../screens/notes/NotesListScreen';
import NoteEditorScreen from '../screens/notes/NoteEditorScreen';
import PollsListScreen from '../screens/polls/PollsListScreen';
import PollDetailScreen from '../screens/polls/PollDetailScreen';
import CreatePollScreen from '../screens/polls/CreatePollScreen';

const Stack = createNativeStackNavigator<ClubsStackParamList>();

export default function ClubsNavigator() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontFamily: Typography.fontFamily.displayRegular,
          fontSize: Typography.size.lg,
        },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="ClubList"
        component={ClubListScreen}
        options={{ title: 'Meus Clubes' }}
      />
      <Stack.Screen
        name="ClubHub"
        component={ClubHubScreen}
        options={{ title: '' }}
      />
      <Stack.Screen
        name="CreateClub"
        component={CreateClubScreen}
        options={{ title: 'Novo Clube', presentation: 'modal' }}
      />
      <Stack.Screen
        name="JoinClub"
        component={JoinClubScreen}
        options={{ title: 'Entrar num Clube', presentation: 'modal' }}
      />
      <Stack.Screen
        name="EditClub"
        component={EditClubScreen}
        options={{ title: 'Configurações do Clube' }}
      />
      <Stack.Screen
        name="ClubMembers"
        component={ClubMembersScreen}
        options={{ title: 'Membros' }}
      />
      <Stack.Screen
        name="MemberProfile"
        component={MemberProfileScreen}
        options={{ title: 'Perfil do Membro' }}
      />
      <Stack.Screen
        name="ClubChat"
        component={ClubChatScreen}
        options={{ title: 'Chat do Clube' }}
      />
      <Stack.Screen
        name="ClubEventsList"
        component={ClubEventsListScreen}
        options={{ title: 'Encontros do Clube' }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: 'Encontro' }}
      />
      <Stack.Screen
        name="CreateEvent"
        component={CreateEventScreen}
        options={{ title: 'Novo Encontro', presentation: 'modal' }}
      />
      <Stack.Screen
        name="NotesList"
        component={NotesListScreen}
        options={{ title: 'Anotações' }}
      />
      <Stack.Screen
        name="NoteEditor"
        component={NoteEditorScreen}
        options={{ title: 'Editor', presentation: 'fullScreenModal' }}
      />
      <Stack.Screen
        name="PollsList"
        component={PollsListScreen}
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
        options={{ title: 'Nova Votação', presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}

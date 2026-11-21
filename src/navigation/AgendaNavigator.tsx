import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AgendaStackParamList } from '../types';
import { useTheme } from '../hooks/useTheme';
import { Typography } from '../constants/theme';

import AgendaListScreen from '../screens/agenda/AgendaListScreen';
import EventDetailScreen from '../screens/agenda/EventDetailScreen';

const Stack = createNativeStackNavigator<AgendaStackParamList>();

export default function AgendaNavigator() {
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
        name="AgendaList"
        component={AgendaListScreen}
        options={{ title: 'Agenda' }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: 'Encontro' }}
      />
    </Stack.Navigator>
  );
}

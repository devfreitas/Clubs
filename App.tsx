import 'react-native-url-polyfill/auto';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  Lora_400Regular,
  Lora_700Bold,
} from '@expo-google-fonts/lora';

import { useAuthStore } from './src/store/authStore';
import { ThemeProvider, useTheme } from './src/hooks/useTheme';
import RootNavigator from './src/navigation/RootNavigator';
import OfflineBanner from './src/components/ui/OfflineBanner';
import ErrorBoundary from './src/components/ui/ErrorBoundary';
import IntroAnimation from './src/components/ui/IntroAnimation';
import { markIntroSeen, readIntroMode } from './src/lib/introSeen';
import appConfig from './app.json';

const APP_VERSION = appConfig.expo.version;
import { supabase } from './src/lib/supabase';
import { USER_PUBLIC_COLUMNS } from './src/lib/userColumns';
import { navigationRef } from './src/navigation/navigationRef';
import { startLinkListener, consumePendingJoin } from './src/lib/authLinks';
import { useLangStore } from './src/i18n';

// Mantém o splash visível enquanto as fontes carregam
SplashScreen.preventAutoHideAsync();

function AppContent() {
  const { isDark, colors } = useTheme();
  const { initialize, setUser } = useAuthStore();
  const isInitialized = useAuthStore((st) => st.isInitialized);
  const [showIntro, setShowIntro] = useState(true);
  const [introMode, setIntroMode] = useState<'full' | 'short' | null>(null);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Lora_400Regular,
    Lora_700Bold,
  });

  // Primeira abertura (ou após atualizar): animação completa. Depois: versão curta.
  useEffect(() => {
    readIntroMode(APP_VERSION).then((mode) => {
      setIntroMode(mode);
      void markIntroSeen(APP_VERSION);
    });
  }, []);

  // A abertura nativa só sai quando o primeiro quadro da animação já está na tela
  // (mesma placa, mesmo lugar): sem piscada. Sem animação, sai direto.
  useEffect(() => {
    if (fontsLoaded && !showIntro) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, showIntro]);

  useEffect(() => {
    initialize();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Sem await de chamadas ao Supabase dentro do callback (pode travar a sessão).
      setTimeout(async () => {
        if (session?.user) {
          const { data: profile } = await supabase
            .from('users')
            .select(USER_PUBLIC_COLUMNS)
            .eq('id', session.user.id)
            .single();
          setUser(
            profile ? { ...profile, email: session.user.email } : null
          );
        } else {
          setUser(null);
        }
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Idioma salvo e links de convite
  useEffect(() => {
    void useLangStore.getState().hydrate();
    return startLinkListener();
  }, []);

  // Depois do login: abre o convite que chegou antes de entrar
  const userId = useAuthStore((st) => st.user?.id);
  useEffect(() => {
    if (!userId) return;
    const timer = setTimeout(() => consumePendingJoin(), 600);
    return () => clearTimeout(timer);
  }, [userId]);

  // Não renderiza nada enquanto as fontes não estiverem prontas
  if (!fontsLoaded) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <NavigationContainer
      ref={navigationRef}
      onReady={() => consumePendingJoin()}
      theme={{
        dark: isDark,
        colors: {
          primary: colors.accent,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
          notification: colors.accent,
        },
        fonts: {
          regular: { fontFamily: 'Inter_400Regular', fontWeight: '400' },
          medium: { fontFamily: 'Inter_500Medium', fontWeight: '500' },
          bold: { fontFamily: 'Inter_700Bold', fontWeight: '700' },
          heavy: { fontFamily: 'Inter_700Bold', fontWeight: '900' },
        },
      }}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ErrorBoundary>
        <RootNavigator />
      </ErrorBoundary>
      <OfflineBanner />
    </NavigationContainer>
    {showIntro && introMode ? (
      <IntroAnimation
        ready={isInitialized}
        mode={introMode}
        onFirstFrame={() => {
          SplashScreen.hideAsync();
        }}
        onDone={() => setShowIntro(false)}
      />
    ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

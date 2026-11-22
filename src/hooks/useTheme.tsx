import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { Colors } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';

type ColorScheme = 'dark' | 'light';
type ThemeColors = typeof Colors.dark | typeof Colors.light;

interface ThemeContextValue {
  scheme: ColorScheme;
  colors: ThemeColors;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  scheme: 'dark',
  colors: Colors.dark,
  isDark: true,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const preference = useThemeStore((s) => s.preference);
  // 'system' segue o aparelho; sem informação do sistema, usa o escuro.
  const scheme: ColorScheme =
    preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const colors = Colors[scheme];

  return (
    <ThemeContext.Provider value={{ scheme, colors, isDark: scheme === 'dark' }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

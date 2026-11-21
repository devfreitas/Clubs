import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { Colors } from '../constants/theme';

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
  // Default to dark; respect system only if set
  const scheme: ColorScheme = system === 'light' ? 'light' : 'dark';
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

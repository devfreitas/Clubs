/**
 * Paletas do Cenaculum.
 * Claro: sálvia + creme.   Escuro: taupe quente.
 * `onAccent` é a cor de texto/ícone sobre `accent` (botão primário, aba ativa,
 * balão próprio do chat) — nunca use um hex fixo para isso.
 */
export const Colors = {
  dark: {
    background: '#2F2C2A',
    surface: '#383431',
    surfaceElevated: '#423D39',
    border: '#4F4742',
    accent: '#C8BBAF',
    accentMuted: 'rgba(200,187,175,0.14)',
    onAccent: '#2F2C2A',
    error: '#C26A62',
    success: '#7FB08A',
    text: '#E7DED6',
    textSecondary: '#A5968A',
    textDisabled: '#6E625B',
    white: '#FFFFFF',
  },
  light: {
    background: '#F4F1EA',
    surface: '#D9DED6',
    surfaceElevated: '#F4F1EA',
    border: '#B7C2B3',
    accent: '#4E5A52',
    accentMuted: 'rgba(78,90,82,0.12)',
    onAccent: '#F4F1EA',
    error: '#8B2E2E',
    success: '#2E6B45',
    text: '#262D28',
    textSecondary: '#4E5A52',
    textDisabled: '#7D8A7A',
    white: '#FFFFFF',
  },
} as const;

export const Typography = {
  fontFamily: {
    display: 'Lora_700Bold',
    displayRegular: 'Lora_400Regular',
    body: 'Inter_400Regular',
    bodyMedium: 'Inter_500Medium',
    bodySemiBold: 'Inter_600SemiBold',
    bodyBold: 'Inter_700Bold',
  },
  size: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 10,
  },
} as const;

/**
 * Linguagem de movimento do app.
 * As curvas são cubic-bezier (use com `Easing.bezier(...Motion.easing.emphasized)`).
 * "emphasized" é a curva padrão do Material 3; "standard" serve para mudanças pequenas.
 */
export const Motion = {
  duration: {
    fast: 150,
    base: 250,
    slow: 400,
    emphasized: 500,
  },
  easing: {
    emphasized: [0.2, 0, 0, 1],
    standard: [0.4, 0, 0.2, 1],
    accelerate: [0.3, 0, 1, 1],
    pen: [0.45, 0, 0.2, 1],
  },
} as const;

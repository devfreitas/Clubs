export const Colors = {
  dark: {
    background: '#0F0D0B',
    surface: '#1A1714',
    surfaceElevated: '#231F1B',
    border: '#2C2825',
    accent: '#C9A84C',
    accentMuted: 'rgba(201,168,76,0.15)',
    error: '#A84C4C',
    success: '#4CA86B',
    text: '#F2EDE7',
    textSecondary: '#9B9188',
    textDisabled: '#5A5450',
    white: '#FFFFFF',
  },
  light: {
    background: '#F5F0EB',
    surface: '#FFFFFF',
    surfaceElevated: '#FDFBF8',
    border: '#E8E0D6',
    accent: '#A07830',
    accentMuted: 'rgba(160,120,48,0.12)',
    error: '#8B2E2E',
    success: '#2E6B45',
    text: '#1C1A18',
    textSecondary: '#6B6560',
    textDisabled: '#B0A89E',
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

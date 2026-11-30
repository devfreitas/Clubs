import React, { useEffect, useState } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing } from '../../constants/theme';
import CenaculumLogo from '../../components/ui/CenaculumLogo';

export default function SplashScreen() {
  const { colors } = useTheme();
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [fade]);

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: colors.background, opacity: fade },
      ]}
    >
      <CenaculumLogo size={88} pulse />
      <Text style={[styles.wordmark, { color: colors.text }]}>Cenaculum</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  wordmark: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    letterSpacing: -0.3,
  },
});

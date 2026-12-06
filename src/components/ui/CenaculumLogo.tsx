import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, type StyleProp, type ImageStyle } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { useT } from '../../i18n';

const LOGO_LIGHT = require('../../../assets/Cenaculum t5.png');
const LOGO_DARK = require('../../../assets/Cenaculum t7.png');

interface Props {
  size?: number;
  /** Pulso suave contínuo (útil na tela de carregamento/splash). */
  pulse?: boolean;
  style?: StyleProp<ImageStyle>;
}

/**
 * Emblema oficial do Cenaculum com adaptação automática ao tema claro/escuro.
 */
export default function CenaculumLogo({ size = 44, pulse = false, style }: Props) {
  const t = useT();
  const { isDark } = useTheme();
  const [scale] = useState(() => new Animated.Value(pulse ? 0.94 : 1));

  useEffect(() => {
    if (!pulse) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.03,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.96,
          duration: 1100,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Image
        source={isDark ? LOGO_DARK : LOGO_LIGHT}
        style={[
          styles.logo,
          { width: size, height: size, borderRadius: size * 0.24 },
          style,
        ]}
        resizeMode="contain"
        accessibilityLabel={t('a.logo.label')}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  logo: {
    overflow: 'hidden',
  },
});

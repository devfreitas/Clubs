import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Defs, Mask, Path } from 'react-native-svg';
import { useTheme } from '../../hooks/useTheme';
import { useT } from '../../i18n';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { LOGO_GLYPH_PATH, LOGO_STROKES, LOGO_VIEWBOX } from './logoPaths';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const INK = { dark: '#A49689', light: '#6F625A' };
const PEN = 92;

interface Props {
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Miniatura da animação de abertura: a logo se monta em loop.
 * Substitui o indicador de carregamento padrão. Com "reduzir movimento", fica estática.
 */
export default function LoadingMark({ size = 64, style }: Props) {
  const t = useT();
  const { isDark } = useTheme();
  const reduce = useReduceMotion();
  const side = useRef(new Animated.Value(reduce ? 1 : 0)).current; // arcos laterais
  const top = useRef(new Animated.Value(reduce ? 1 : 0)).current; // arco central
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduce) {
      side.setValue(1);
      top.setValue(1);
      fade.setValue(1);
      return;
    }
    const ease = Easing.bezier(0.22, 0.61, 0.36, 1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(side, { toValue: 1, duration: 800, easing: ease, useNativeDriver: false }),
          Animated.timing(top, { toValue: 1, duration: 650, delay: 550, easing: ease, useNativeDriver: false }),
        ]),
        Animated.delay(350),
        Animated.timing(fade, { toValue: 0, duration: 260, useNativeDriver: false }),
        Animated.parallel([
          Animated.timing(side, { toValue: 0, duration: 1, useNativeDriver: false }),
          Animated.timing(top, { toValue: 0, duration: 1, useNativeDriver: false }),
        ]),
        Animated.timing(fade, { toValue: 1, duration: 1, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, side, top, fade]);

  const dash = (id: 'p1' | 'p2' | 'p3', v: Animated.Value) => {
    const len = LOGO_STROKES[id].len;
    return (
      <AnimatedPath
        d={LOGO_STROKES[id].d}
        stroke="#fff"
        strokeWidth={PEN}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={[len, len]}
        strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
      />
    );
  };

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={[styles.box, { width: size, height: size }, style]}
    >
      <Animated.View style={{ opacity: fade }}>
        <Svg width={size} height={size} viewBox={`0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}`}>
          <Defs>
            <Mask id="load" maskUnits="userSpaceOnUse" x={0} y={0} width={LOGO_VIEWBOX} height={LOGO_VIEWBOX}>
              {dash('p1', side)}
              {dash('p3', side)}
              {dash('p2', top)}
            </Mask>
          </Defs>
          <Path d={LOGO_GLYPH_PATH} fill={INK[isDark ? 'dark' : 'light']} mask="url(#load)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Página inteira carregando: miniatura ao centro. */
export function LoadingView({ style, size = 72 }: { style?: StyleProp<ViewStyle>; size?: number }) {
  return (
    <View style={[styles.full, style]}>
      <LoadingMark size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  full: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

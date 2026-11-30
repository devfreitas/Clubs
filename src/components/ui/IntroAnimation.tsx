import React, { useEffect, useRef } from 'react';
import {
  Animated,
  AccessibilityInfo,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Defs, Mask, Path, Image as SvgImage } from 'react-native-svg';
import { useTheme } from '../../hooks/useTheme';
import { Typography } from '../../constants/theme';
import { LOGO_STROKES, LOGO_VIEWBOX } from './logoPaths';

/**
 * Abertura do app: a logo do Cenaculum é "desenhada" como um traço único
 * de arcada gótica, da esquerda para a direita (arco, arco, arco), com a
 * placa surgindo por baixo e o nome aparecendo letra a letra.
 *
 * Técnica: a imagem da logo é revelada por uma máscara; dentro da máscara,
 * traços grossos percorrem as linhas centrais dos arcos (logoPaths.ts).
 * O quadro final é idêntico ao emblema oficial.
 */

const ASSETS = {
  dark: {
    plate: require('../../../assets/intro/plate-dark.png'),
    glyph: require('../../../assets/intro/glyph-dark.png'),
  },
  light: {
    plate: require('../../../assets/intro/plate-light.png'),
    glyph: require('../../../assets/intro/glyph-light.png'),
  },
};

const SIZE = 176;
const PEN = 92; // espessura do traço da máscara (cobre o arco e os espinhos)
const WORD = 'Cenaculum'.split('');

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface Props {
  onDone: () => void;
}

export default function IntroAnimation({ onDone }: Props) {
  const { colors, isDark } = useTheme();
  const assets = isDark ? ASSETS.dark : ASSETS.light;
  const doneRef = useRef(false);

  const plate = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const p1 = useRef(new Animated.Value(0)).current;
  const p2 = useRef(new Animated.Value(0)).current;
  const p3 = useRef(new Animated.Value(0)).current;
  const settle = useRef(new Animated.Value(0)).current;
  const letters = useRef(WORD.map(() => new Animated.Value(0))).current;
  const exit = useRef(new Animated.Value(0)).current;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    let cancelled = false;
    let anim: Animated.CompositeAnimation | null = null;
    const out = Easing.out(Easing.cubic);
    const draw = (v: Animated.Value, duration: number) =>
      Animated.timing(v, {
        toValue: 1,
        duration,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false, // propriedades do SVG não rodam no driver nativo
      });

    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;

      if (reduce) {
        [plate, p1, p2, p3, ...letters].forEach((v) => v.setValue(1));
        anim = Animated.sequence([
          Animated.delay(700),
          Animated.timing(exit, { toValue: 1, duration: 250, useNativeDriver: true }),
        ]);
      } else {
        anim = Animated.sequence([
          Animated.timing(plate, { toValue: 1, duration: 420, easing: out, useNativeDriver: true }),
          Animated.parallel([
            draw(p1, 700),
            Animated.sequence([Animated.delay(330), draw(p2, 620)]),
            Animated.sequence([Animated.delay(700), draw(p3, 720)]),
          ]),
          // a obra termina: a placa respira e a luz se espalha
          Animated.parallel([
            Animated.sequence([
              Animated.timing(settle, { toValue: 1, duration: 260, easing: out, useNativeDriver: true }),
              Animated.timing(settle, { toValue: 0, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
            ]),
            Animated.timing(glow, { toValue: 1, duration: 1100, easing: out, useNativeDriver: true }),
            Animated.stagger(
              45,
              letters.map((l) =>
                Animated.timing(l, { toValue: 1, duration: 380, easing: out, useNativeDriver: true })
              )
            ),
          ]),
          Animated.delay(550),
          Animated.timing(exit, {
            toValue: 1,
            duration: 420,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]);
      }
      anim.start(({ finished }) => {
        if (finished) finish();
      });
    });

    return () => {
      cancelled = true;
      anim?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stroke = (d: string, len: number, v: Animated.Value) => (
    <AnimatedPath
      d={d}
      stroke="#fff"
      strokeWidth={PEN}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      strokeDasharray={[len, len]}
      strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
      // esconde o ponto inicial do traço no instante zero
      strokeOpacity={v.interpolate({ inputRange: [0, 0.03, 1], outputRange: [0, 1, 1] })}
    />
  );

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        {
          backgroundColor: colors.background,
          opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        },
      ]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={finish}
        accessibilityLabel="Pular abertura"
      />

      <Animated.View
        pointerEvents="none"
        style={{
          alignItems: 'center',
          transform: [
            { scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
          ],
        }}
      >
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          {/* Ondas que se espalham quando o traço se completa */}
          {[0, 0.25].map((delay, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: SIZE,
                height: SIZE,
                borderRadius: SIZE * 0.26,
                borderWidth: 1.5,
                borderColor: colors.accent,
                opacity: glow.interpolate({
                  inputRange: [0, delay, delay + 0.15, 1],
                  outputRange: [0, 0, 0.55, 0],
                }),
                transform: [
                  {
                    scale: glow.interpolate({
                      inputRange: [0, delay, 1],
                      outputRange: [1, 1, 1.55 + i * 0.25],
                    }),
                  },
                ],
              }}
            />
          ))}

          <Animated.View
            style={{
              width: SIZE,
              height: SIZE,
              opacity: plate,
              transform: [
                {
                  scale: Animated.multiply(
                    plate.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }),
                    settle.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] })
                  ),
                },
              ],
            }}
          >
            <Image source={assets.plate} style={{ width: SIZE, height: SIZE }} resizeMode="contain" />
            <View style={{ position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE }}>
              <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}`}>
                <Defs>
                  <Mask
                    id="draw"
                    maskUnits="userSpaceOnUse"
                    x={0}
                    y={0}
                    width={LOGO_VIEWBOX}
                    height={LOGO_VIEWBOX}
                  >
                    {stroke(LOGO_STROKES.p1.d, LOGO_STROKES.p1.len, p1)}
                    {stroke(LOGO_STROKES.p2.d, LOGO_STROKES.p2.len, p2)}
                    {stroke(LOGO_STROKES.p3.d, LOGO_STROKES.p3.len, p3)}
                  </Mask>
                </Defs>
                <SvgImage
                  href={assets.glyph}
                  x={0}
                  y={0}
                  width={LOGO_VIEWBOX}
                  height={LOGO_VIEWBOX}
                  preserveAspectRatio="xMidYMid meet"
                  mask="url(#draw)"
                />
              </Svg>
            </View>
          </Animated.View>
        </View>

        {/* Nome, letra a letra */}
        <View style={styles.wordRow}>
          {WORD.map((ch, i) => (
            <Animated.Text
              key={i}
              style={[
                styles.wordmark,
                {
                  color: colors.text,
                  opacity: letters[i],
                  transform: [
                    { translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                  ],
                },
              ]}
            >
              {ch}
            </Animated.Text>
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  wordRow: {
    flexDirection: 'row',
    marginTop: 30,
  },
  wordmark: {
    fontSize: 34,
    fontFamily: Typography.fontFamily.display,
    letterSpacing: 1,
  },
});

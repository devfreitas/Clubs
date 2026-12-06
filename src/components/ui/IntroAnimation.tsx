import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Mask,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { useTheme } from '../../hooks/useTheme';
import { Motion, Typography } from '../../constants/theme';
import { getIntroTarget } from '../../lib/introTarget';
import { LOGO_GLYPH_PATH, LOGO_STROKES, LOGO_VIEWBOX } from './logoPaths';
import { useT } from '../../i18n';

/**
 * Abertura do app: "a reunião".
 *
 * Cenáculo é a sala onde um grupo se reúne, e a logo é uma arcada. A cena conta isso:
 *   1. Quatro pontos de luz (os membros) chegam de lados diferentes da tela.
 *   2. Cada par se encontra erguendo um arco, do pé de um até o pé do outro.
 *   3. Os dois arcos se unem pelo arco do meio e a sala se ilumina.
 *   4. O nome se reúne: as letras das pontas convergem para o centro.
 *
 * - Primeiro quadro idêntico à abertura nativa (placa centralizada), sem salto.
 * - Duração acompanha o carregamento: sai assim que o app está pronto.
 * - O emblema "pousa" na logo da primeira tela (login) em vez de só dissolver.
 *
 * Tudo roda na thread de interface (Reanimated), então não engasga enquanto o
 * JavaScript inicia sessão e rede.
 */

// Cores do emblema oficial em cada tema
const PLATE = {
  dark: require('../../../assets/intro/plate-dark.png'),
  light: require('../../../assets/intro/plate-light.png'),
};
const INK = { dark: '#A49689', light: '#6F625A' };

export const INTRO_EMBLEM_SIZE = 176; // = imageWidth da abertura nativa (app.json)
const SIZE = INTRO_EMBLEM_SIZE;
const PEN_LEAD = 15; // traço fino, na frente
const PEN_BODY = 92; // "tinta" que cobre o arco e os espinhos
const WORD = 'Cenaculum'.split('');
const DOT = 10; // diâmetro dos "membros" que chegam
const GLOW = SIZE * 2.4;

// Os quatro pés da arcada (quadro 640): onde cada membro se encontra com o outro.
const FEET = [
  { x: 70, y: 522 }, // pé externo esquerdo  → início do arco 1
  { x: 207, y: 402 }, // pé interno esquerdo  ← fim do arco 1
  { x: 434, y: 406 }, // pé interno direito   → início do arco 3
  { x: 569, y: 522 }, // pé externo direito   ← fim do arco 3
] as const

const bez = (c: readonly number[]) => Easing.bezier(c[0], c[1], c[2], c[3]);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Haptics = { impactAsync: (s: any) => Promise<void>; ImpactFeedbackStyle: { Light: any } } | null;
let haptics: Haptics = null;
try {
  // opcional: se o expo-haptics não estiver instalado, só não vibra
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  haptics = require('expo-haptics');
} catch {
  haptics = null;
}

interface Props {
  /** Fontes e sessão prontos: a abertura pode sair. */
  ready: boolean;
  /** 'full' na primeira vez; 'short' nas seguintes. */
  mode: 'full' | 'short';
  /** Chamado quando o primeiro quadro já está na tela (esconder a abertura nativa). */
  onFirstFrame?: () => void;
  onDone: () => void;
}

type StrokeKey = keyof typeof LOGO_STROKES;

function Stroke({ id, p }: { id: StrokeKey; p: SharedValue<number> }) {
  const s = LOGO_STROKES[id];
  const lead = useAnimatedProps(() => ({
    strokeDashoffset: s.len * (1 - p.value),
    strokeOpacity: interpolate(p.value, [0, 0.02, 1], [0, 1, 1], Extrapolation.CLAMP),
  }));
  const body = useAnimatedProps(() => {
    const b = interpolate(p.value, [0.12, 1], [0, 1], Extrapolation.CLAMP);
    return {
      strokeDashoffset: s.len * (1 - b),
      strokeOpacity: interpolate(b, [0, 0.03, 1], [0, 1, 1], Extrapolation.CLAMP),
    };
  });
  return (
    <>
      <AnimatedPath
        d={s.d}
        stroke="#fff"
        strokeWidth={PEN_BODY}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={[s.len, s.len]}
        animatedProps={body}
      />
      <AnimatedPath
        d={s.d}
        stroke="#fff"
        strokeWidth={PEN_LEAD}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={[s.len, s.len]}
        animatedProps={lead}
      />
    </>
  );
}

/** Ponto de luz que acompanha a ponta do traço (fora da máscara, por cima da logo). */
function Head({ id, p, tone }: { id: StrokeKey; p: SharedValue<number>; tone: string }) {
  const s = LOGO_STROKES[id];
  const head = useAnimatedProps(() => {
    const t = Math.min(Math.max(p.value, 0), 1);
    return {
      cx: interpolate(t, s.t as unknown as number[], s.x as unknown as number[]),
      cy: interpolate(t, s.t as unknown as number[], s.y as unknown as number[]),
      opacity: interpolate(t, [0, 0.04, 0.9, 1], [0, 1, 1, 0], Extrapolation.CLAMP),
    };
  });
  return <AnimatedCircle r={8} fill={tone} animatedProps={head} />;
}

/** Os membros que chegam: voam em arco até um pé da arcada e passam o bastão ao traço. */
function Member({
  from,
  to,
  order,
  bend,
  fly,
  p,
  role,
  ink,
  core,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  order: number;
  bend: number;
  fly: SharedValue<number>;
  p: SharedValue<number>;
  /** 'start': vira a ponta do traço; 'end': espera o traço chegar. */
  role: 'start' | 'end';
  ink: string;
  core: string;
}) {
  const style = useAnimatedStyle(() => {
    const local = interpolate(
      fly.value,
      [order * 0.07, 0.72 + order * 0.07],
      [0, 1],
      Extrapolation.CLAMP
    );
    const e = 1 - Math.pow(1 - local, 3);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const arc = Math.sin(Math.PI * local) * bend;
    const x = from.x + dx * e - dy * arc;
    const y = from.y + dy * e + dx * arc;
    const hand =
      role === 'start'
        ? interpolate(p.value, [0, 0.05], [1, 0], Extrapolation.CLAMP)
        : interpolate(p.value, [0.86, 1], [1, 0], Extrapolation.CLAMP);
    return {
      opacity: interpolate(local, [0, 0.12], [0, 1], Extrapolation.CLAMP) * hand,
      transform: [
        { translateX: x - DOT / 2 },
        { translateY: y - DOT / 2 },
        { scale: 1 + 0.5 * Math.sin(Math.PI * Math.min(local * 1.0, 1)) * (1 - local) },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.member, { backgroundColor: ink }, style]}
    >
      <View style={[styles.memberCore, { backgroundColor: core }]} />
    </Animated.View>
  );
}

/** Letras das pontas chegam primeiro e convergem para o centro, como num encontro. */
function Letter({ ch, i, word }: { ch: string; i: number; word: SharedValue<number> }) {
  const { colors } = useTheme();
  const c = (WORD.length - 1) / 2;
  const off = (i - c) / c; // −1 … 1
  const start = (1 - Math.abs(off)) * 0.5;
  const style = useAnimatedStyle(() => {
    const t = interpolate(word.value, [start, start + 0.5], [0, 1], Extrapolation.CLAMP);
    const e = 1 - Math.pow(1 - t, 3);
    return { opacity: t, transform: [{ translateX: off * 54 * (1 - e) }] };
  });
  return (
    <Animated.Text style={[styles.letter, { color: colors.text }, style]}>{ch}</Animated.Text>
  );
}

export default function IntroAnimation({ ready, mode, onFirstFrame, onDone }: Props) {
  const t = useT();
  const { colors, isDark } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const tone = isDark ? 'dark' : 'light';

  const fly = useSharedValue(0); // chegada dos quatro membros
  const p1 = useSharedValue(0); // arco esquerdo
  const p2 = useSharedValue(0); // arco do meio
  const p3 = useSharedValue(0); // arco direito
  const word = useSharedValue(0);
  const glow = useSharedValue(0);
  const exit = useSharedValue(0);
  // destino do "pouso": deslocamento (do centro da tela) e escala
  const land = useSharedValue({ tx: 0, ty: 0, scale: 1, active: 0 });

  const [minElapsed, setMinElapsed] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const exiting = useRef(false);
  const doneRef = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  // Posição (em px da tela) de cada pé da arcada e de onde cada membro parte
  const k = SIZE / LOGO_VIEWBOX;
  const left0 = W / 2 - SIZE / 2;
  const top0 = H / 2 - SIZE / 2;
  const foot = (i: number) => ({ x: left0 + FEET[i].x * k, y: top0 + FEET[i].y * k });
  const members = [
    { from: { x: -30, y: H * 0.8 }, to: foot(0), bend: 0.2, role: 'start' as const, p: p1 },
    { from: { x: W * 0.3, y: -30 }, to: foot(1), bend: -0.18, role: 'end' as const, p: p1 },
    { from: { x: W * 0.7, y: -30 }, to: foot(2), bend: 0.18, role: 'start' as const, p: p3 },
    { from: { x: W + 30, y: H * 0.8 }, to: foot(3), bend: -0.2, role: 'end' as const, p: p3 },
  ];

  // ── Sequência de entrada ──────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      const pen = bez(Motion.easing.pen);
      const out = bez(Motion.easing.emphasized);
      const draw = (delay: number, dur: number) =>
        withDelay(delay, withTiming(1, { duration: dur, easing: pen }));
      const lamp = (delay: number, up: number, down: number) =>
        withDelay(
          delay,
          withSequence(
            withTiming(1, { duration: up, easing: out }),
            withTiming(0.3, { duration: down, easing: Easing.inOut(Easing.quad) })
          )
        );

      if (reduce) {
        [fly, p1, p2, p3, word].forEach((v) => (v.value = 1));
        glow.value = 0.3;
        later(() => setMinElapsed(true), 700);
        return;
      }

      if (mode === 'full') {
        // 1) os membros chegam  2) cada par ergue um arco  3) os arcos se unem
        fly.value = withTiming(1, { duration: 1300, easing: Easing.linear });
        p1.value = draw(1150, 1250);
        p3.value = draw(1150, 1250);
        p2.value = draw(2200, 950);
        // 4) a sala se ilumina e o nome se reúne
        glow.value = lamp(2900, 600, 1100);
        word.value = withDelay(2650, withTiming(1, { duration: 1300, easing: Easing.linear }));
        later(() => haptics?.impactAsync(haptics.ImpactFeedbackStyle.Light).catch(() => {}), 3100);
        later(() => setMinElapsed(true), 4300);
      } else {
        fly.value = withTiming(1, { duration: 380, easing: Easing.linear });
        p1.value = draw(260, 480);
        p3.value = draw(260, 480);
        p2.value = draw(620, 400);
        glow.value = lamp(850, 380, 500);
        word.value = withDelay(540, withTiming(1, { duration: 600, easing: Easing.linear }));
        later(() => setMinElapsed(true), 1450);
      }
    });
    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Saída: quando o tempo mínimo passou e o app está pronto (ou toque) ──
  useEffect(() => {
    if (exiting.current) return;
    if (!(skipped || (minElapsed && ready))) return;
    exiting.current = true;

    (async () => {
      // dá um instante para a primeira tela montar e assentar a animação dela
      await new Promise((r) => setTimeout(r, skipped ? 0 : 140));
      const target = await getIntroTarget();
      if (target) {
        land.value = {
          tx: target.x + target.width / 2 - W / 2,
          ty: target.y + target.height / 2 - H / 2,
          scale: target.width / SIZE,
          active: 1,
        };
      }
      exit.value = withTiming(
        1,
        { duration: Motion.duration.emphasized + 120, easing: bez(Motion.easing.emphasized) }
      );
      later(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDone();
      }, Motion.duration.emphasized + 160);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minElapsed, ready, skipped]);

  // ── Estilos animados ──────────────────────────────────────────────────
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0.35, 1], [1, 0], Extrapolation.CLAMP),
  }));
  const emblemStyle = useAnimatedStyle(() => {
    const l = land.value;
    const e = exit.value;
    const sc = l.active ? 1 + (l.scale - 1) * e : 1 + 0.06 * e;
    return {
      opacity: l.active
        ? interpolate(e, [0.82, 1], [1, 0], Extrapolation.CLAMP)
        : interpolate(e, [0, 0.9], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: l.tx * e }, { translateY: l.ty * e }, { scale: sc }],
    };
  });
  const wordStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0, 0.3], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: -10 * exit.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.8 + 0.3 * glow.value }],
  }));

  const onLayout = useMemo(
    () => (_: LayoutChangeEvent) => {
      onFirstFrame?.();
    },
    [onFirstFrame]
  );

  const lampColor = isDark ? '#CDB48E' : '#E0C792';
  const memberCore = isDark ? '#F4EDE6' : '#FFFFFF';

  return (
    <Animated.View
      onLayout={onLayout}
      accessible
      accessibilityLabel={t('a.intro.opening')}
      style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: colors.background }, overlayStyle]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setSkipped(true)}
        accessibilityLabel={t('a.intro.skip')}
      />

      {/* Emblema, centralizado como na abertura nativa */}
      <Animated.View pointerEvents="none" style={[styles.emblem, { top: top0, left: left0 }, emblemStyle]}>
        {/* Luz da sala, atrás da placa */}
        <Animated.View style={[styles.glow, glowStyle]}>
          <Svg width={GLOW} height={GLOW}>
            <Defs>
              <RadialGradient id="lamp" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={lampColor} stopOpacity="0.6" />
                <Stop offset="0.55" stopColor={lampColor} stopOpacity="0.2" />
                <Stop offset="1" stopColor={lampColor} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#lamp)" />
          </Svg>
        </Animated.View>

        <Image source={PLATE[tone]} style={{ width: SIZE, height: SIZE }} resizeMode="contain" />
        <View style={styles.svgLayer}>
          <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}`}>
            <Defs>
              <Mask id="draw" maskUnits="userSpaceOnUse" x={0} y={0} width={LOGO_VIEWBOX} height={LOGO_VIEWBOX}>
                <Stroke id="p1" p={p1} />
                <Stroke id="p2" p={p2} />
                <Stroke id="p3" p={p3} />
              </Mask>
            </Defs>
            <Path d={LOGO_GLYPH_PATH} fill={INK[tone]} mask="url(#draw)" />
            {/* ponto de luz acompanhando a ponta de cada traço */}
            <Head id="p1" p={p1} tone={memberCore} />
            <Head id="p2" p={p2} tone={memberCore} />
            <Head id="p3" p={p3} tone={memberCore} />
          </Svg>
        </View>
      </Animated.View>

      {/* Os quatro membros que chegam */}
      {members.map((m, i) => (
        <Member
          key={i}
          order={i}
          from={m.from}
          to={m.to}
          bend={m.bend}
          fly={fly}
          p={m.p}
          role={m.role}
          ink={INK[tone]}
          core={memberCore}
        />
      ))}

      {/* Nome: as letras das pontas convergem para o centro */}
      <Animated.View
        pointerEvents="none"
        style={[styles.wordRow, { top: H / 2 + SIZE / 2 + 28 }, wordStyle]}
      >
        {WORD.map((ch, i) => (
          <Letter key={i} ch={ch} i={i} word={word} />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 100,
  },
  emblem: {
    position: 'absolute',
    width: INTRO_EMBLEM_SIZE,
    height: INTRO_EMBLEM_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: GLOW,
    height: GLOW,
    left: -(GLOW - INTRO_EMBLEM_SIZE) / 2,
    top: -(GLOW - INTRO_EMBLEM_SIZE) / 2,
  },
  member: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberCore: {
    width: DOT * 0.42,
    height: DOT * 0.42,
    borderRadius: DOT,
  },
  svgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: INTRO_EMBLEM_SIZE,
    height: INTRO_EMBLEM_SIZE,
  },
  wordRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  letter: {
    fontSize: 34,
    fontFamily: Typography.fontFamily.display,
    letterSpacing: 1,
  },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import { Motion } from '../../constants/theme';
import { useReduceMotion } from '../../hooks/useReduceMotion';

interface Props {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}

/** Entrada suave (fade + subida curta) com os tokens Motion. Respeita "reduzir movimento". */
export default function FadeIn({ children, delay = 0, distance = 12, style }: Props) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) return;
    Animated.timing(v, {
      toValue: 1,
      delay,
      duration: Motion.duration.slow,
      easing: Easing.bezier(...Motion.easing.emphasized),
      useNativeDriver: true,
    }).start();
  }, [v, delay, reduce]);

  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

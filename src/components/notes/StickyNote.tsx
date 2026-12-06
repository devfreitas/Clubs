import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Typography, Radius } from '../../constants/theme';
import { readableOn } from '../../lib/colorUtils';
import type { Sticky } from '../../types';
import { t } from '../../i18n';

export const STICKY_COLORS = ['#F6D85F', '#F2A66B', '#A9D18E', '#8FC3E8', '#EFA3B8'];

/** Inclinação estável (−4° a +4°) derivada do id, para não "pular" a cada render. */
export function tiltFor(id: string, range = 4): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return ((h % 9) - 4) * (range / 4);
}

interface Props {
  sticky: Sticky;
  size?: number;
  onPress?: () => void;
  /** Mostra o texto completo em fonte maior (editor) ou só uma prévia (miniatura). */
  mini?: boolean;
  tilt?: number;
}

/** Um post-it: papel colorido com aba superior mais clara e sombra suave. */
export default function StickyNote({ sticky, size = 104, onPress, mini, tilt }: Props) {
  const ink = readableOn(sticky.color, '#2B2620', '#FFFFFF');
  const deg = tilt ?? tiltFor(sticky.id);

  const body = (
    <View
      style={[
        styles.paper,
        {
          width: size,
          height: size,
          backgroundColor: sticky.color,
          transform: [{ rotate: `${deg}deg` }],
        },
      ]}
    >
      <View style={styles.tab} />
      {!mini ? (
        <Text
          numberOfLines={5}
          style={[styles.text, { color: ink, fontSize: size > 90 ? Typography.size.sm : 12 }]}
        >
          {sticky.text}
        </Text>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('c.sticky.a11y', { text: sticky.text })}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  paper: {
    borderRadius: Radius.sm,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  tab: {
    height: 14,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  text: {
    padding: 9,
    fontFamily: Typography.fontFamily.display,
    lineHeight: 18,
  },
});

import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Motion } from '../../constants/theme';
import { useT } from '../../i18n';
import { QUICK_EMOJIS, useReduceMotion } from './chatUtils';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface SheetAction {
  key: string;
  label: string;
  icon: IconName;
  destructive?: boolean;
  onPress: () => void;
}

interface Props {
  visible: boolean;
  myEmojis: string[];
  actions: SheetAction[];
  onReact: (emoji: string) => void;
  onClose: () => void;
}

/** Folha inferior: barra de emojis em cima, ações da mensagem embaixo. */
export default function ReactionSheet({ visible, myEmojis, actions, onReact, onClose }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: reduce ? 0 : Motion.duration.base,
      easing: Easing.bezier(...Motion.easing.emphasized),
      useNativeDriver: true,
    }).start();
  }, [visible, reduce, anim]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[styles.backdrop, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} accessibilityRole="button" />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
            paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
          },
        ]}
      >
        <View style={[styles.grab, { backgroundColor: colors.border }]} />
        <View style={styles.emojiRow} accessibilityLabel={t('chat.reactions')}>
          {QUICK_EMOJIS.map((e) => {
            const mine = myEmojis.includes(e);
            return (
              <Pressable
                key={e}
                onPress={() => onReact(e)}
                accessibilityRole="button"
                accessibilityState={{ selected: mine }}
                accessibilityLabel={e}
                style={({ pressed }) => [
                  styles.emojiBtn,
                  { backgroundColor: mine ? colors.accentMuted : 'transparent', opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={styles.emoji}>{e}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {actions.map((a) => (
          <Pressable
            key={a.key}
            onPress={a.onPress}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name={a.icon} size={20} color={a.destructive ? colors.error : colors.text} />
            <Text style={[styles.actionText, { color: a.destructive ? colors.error : colors.text }]}>{a.label}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.42)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  grab: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: Spacing.sm },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.xs },
  emojiBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 26 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48, paddingHorizontal: Spacing.sm },
  actionText: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodyMedium },
});

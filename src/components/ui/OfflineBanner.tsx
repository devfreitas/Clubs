import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useOnline } from '../../hooks/useOnline';
import { Motion, Typography, Spacing, Radius } from '../../constants/theme';
import { useT } from '../../i18n';

/** Pílula no topo enquanto não há conexão. */
export default function OfflineBanner() {
  const online = useOnline();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const t = useT();
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(v, {
      toValue: online ? 0 : 1,
      duration: Motion.duration.base,
      easing: Easing.bezier(...Motion.easing.standard),
      useNativeDriver: true,
    }).start();
  }, [online, v]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        {
          top: insets.top + Spacing.xs,
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        },
      ]}
    >
      <View style={[styles.pill, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
        <Ionicons name="cloud-offline-outline" size={14} color={colors.textSecondary} />
        <Text style={[styles.text, { color: colors.text }]}>
          {t('common.offline')} · {t('common.offlineHint')}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1000 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1,
    paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full, maxWidth: '92%',
  },
  text: { fontFamily: Typography.fontFamily.bodyMedium, fontSize: Typography.size.xs },
});

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Keyboard,
  Platform,
  LayoutAnimation,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { Typography, Spacing, Radius, Shadow } from '../constants/theme';

const ICON_SIZE = 22;
const ITEM_SIZE = 48; // alvo de toque (≥ 44pt)

/** No Android o teclado empurra a tab bar; escondemos enquanto ele está aberto. */
function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return visible;
}

/**
 * Tab bar flutuante do Cenaculum.
 * - Cápsula só com ícones; a aba ativa se expande numa pílula de destaque com o rótulo.
 * - A cápsula fica em fluxo normal (não sobreposta), então nenhuma tela
 *   precisa de padding extra para o conteúdo não ficar escondido.
 * - Respeita a área segura inferior.
 */
export default function AppTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();

  // Anima a expansão/contração da pílula ao trocar de aba
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    LayoutAnimation.configureNext(
      LayoutAnimation.create(180, 'easeInEaseOut', 'opacity')
    );
  }, [state.index]);

  if (keyboardVisible) return null;

  return (
    <View
      style={[
        styles.outer,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, Spacing.md),
        },
      ]}
    >
      <View
        style={[
          styles.capsule,
          Shadow.md,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : (options.title ?? route.name);
          const hasBadge = options.tabBarBadge != null;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              style={({ pressed }) => [
                styles.item,
                focused && [styles.itemActive, { backgroundColor: colors.accent }],
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <View>
                {options.tabBarIcon?.({
                  focused,
                  color: focused ? colors.onAccent : colors.textSecondary,
                  size: ICON_SIZE,
                })}

                {hasBadge && !focused ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: colors.error,
                        borderColor: colors.surfaceElevated,
                      },
                    ]}
                  />
                ) : null}
              </View>

              {focused ? (
                <Text
                  numberOfLines={1}
                  style={[styles.label, { color: colors.onAccent }]}
                >
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  item: {
    height: ITEM_SIZE,
    minWidth: ITEM_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.full,
  },
  itemActive: {
    paddingHorizontal: Spacing.lg,
  },
  label: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 0.2,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: Radius.full,
    borderWidth: 1.5,
  },
});

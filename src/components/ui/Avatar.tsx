import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Typography } from '../../constants/theme';

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  /** Cor de realce (borda e iniciais). Padrão: accent do tema. */
  color?: string;
  borderWidth?: number;
}

export function getInitials(name?: string | null) {
  if (!name || !name.trim()) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return parts[0][0].toUpperCase();
}

/** Foto de perfil circular, com iniciais como fallback. */
export default function Avatar({
  uri,
  name,
  size = 44,
  color,
  borderWidth = 1,
}: AvatarProps) {
  const { colors } = useTheme();
  const tint = color ?? colors.accent;
  const [failed, setFailed] = React.useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset error state when uri changes
  React.useEffect(() => setFailed(false), [uri]);

  const showImage = !!uri && !failed;

  return (
    <View
      accessible={false}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth,
          borderColor: showImage ? colors.border : tint,
          backgroundColor: `${tint}22`,
        },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={{ width: size, height: size }}
          resizeMode="cover"
        />
      ) : (
        <Text
          style={[
            styles.initials,
            { color: tint, fontSize: Math.max(11, size * 0.36) },
          ]}
        >
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontFamily: Typography.fontFamily.display,
  },
});

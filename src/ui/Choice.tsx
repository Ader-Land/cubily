import React from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

interface ChoiceProps {
  title: string;
  detail: string;
  onPress: () => void;
  /** Ekrandaki asıl iş. */
  main?: boolean;
  /** Başlığın sağında duran küçük gösterge. */
  aside?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Ne yapacağı altında yazan büyük düğme. */
export function Choice({ title, detail, onPress, main, aside, style }: ChoiceProps) {
  const { colors } = useTheme();
  const ink = main && { color: colors.onAccent };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.box,
        { backgroundColor: main ? colors.accent : colors.raised },
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.top}>
        <Txt variant="heading" style={ink}>
          {title}
        </Txt>
        {aside}
      </View>
      <Txt quiet style={ink}>
        {detail}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, gap: 2 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pressed: { opacity: 0.65 },
});

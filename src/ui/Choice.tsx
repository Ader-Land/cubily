import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

interface ChoiceProps {
  title: string;
  detail: string;
  onPress: () => void;
  /** Ekrandaki asıl iş. */
  main?: boolean;
}

/** Ne yapacağı altında yazan büyük düğme. */
export function Choice({ title, detail, onPress, main }: ChoiceProps) {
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
      ]}
    >
      <Txt variant="heading" style={ink}>
        {title}
      </Txt>
      <Txt quiet style={ink}>
        {detail}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, gap: 2 },
  pressed: { opacity: 0.65 },
});

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  action?: { label: string; onPress: () => void; disabled?: boolean };
}

/** Her ekranın başlığı: geri, ekranın adı ve sağda tek bir iş. */
export function Header({ title, onBack, action }: HeaderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={onBack}
          hitSlop={8}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <View style={[styles.chevron, { borderColor: colors.ink }]} />
        </Pressable>
      )}
      <Txt variant="title" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </Txt>
      {action && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: action.disabled }}
          disabled={action.disabled}
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.raised },
            pressed && styles.pressed,
          ]}
        >
          <Txt variant="label" quiet={action.disabled}>
            {action.label}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 8 },
  back: { width: 32, height: 44, justifyContent: 'center' },
  chevron: {
    width: 13,
    height: 13,
    marginLeft: 5,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    transform: [{ rotate: '45deg' }],
  },
  title: { flex: 1 },
  action: { paddingHorizontal: 14, height: 44, borderRadius: 10, justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});

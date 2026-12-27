import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import type { Mode } from './useSolutions';

interface ModeSwitchProps {
  modes: readonly Mode[];
  selected: Mode;
  counts: Partial<Record<Mode, number>>;
  onSelect: (mode: Mode) => void;
}

export function ModeSwitch({ modes, selected, counts, onSelect }: ModeSwitchProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={t('solution.mode')} style={styles.row}>
      {modes.map(mode => {
        const active = mode === selected;
        const count = counts[mode];
        return (
          <Pressable
            key={mode}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(mode)}
            style={[styles.tab, active && { borderBottomColor: colors.accent }]}
          >
            <Txt variant="label" quiet={!active}>
              {t(`solution.${mode}`)}
            </Txt>
            <Txt quiet style={styles.count}>
              {count === undefined ? ' ' : t('solution.moveCount', { count })}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 24 },
  tab: { minWidth: 84, paddingVertical: 8, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  count: { fontSize: 14, lineHeight: 19 },
});

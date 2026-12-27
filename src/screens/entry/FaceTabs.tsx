import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { State } from '../../engine/types';
import { entryCount } from '../../puzzles/entry';
import type { PuzzleDefinition } from '../../puzzles/types';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';

interface FaceTabsProps {
  puzzle: PuzzleDefinition;
  state: State;
  selected?: number;
  onSelect: (face: number) => void;
}

/** Yüzler, giriş sırasıyla. Altlarındaki çizgi yüz boyandıkça dolar. */
export function FaceTabs({ puzzle, state, selected, onSelect }: FaceTabsProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {puzzle.entryFaces.map(({ face, name }) => {
        const { done, total } = entryCount(puzzle, state, face);
        const active = face === selected;
        return (
          <Pressable
            key={face}
            accessibilityRole="tab"
            accessibilityLabel={t('entry.face', { name: t(name.key), done, total })}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(face)}
            style={styles.tab}
          >
            <Txt variant="label" quiet={!active} maxFontSizeMultiplier={1.2}>
              {t(name.key)}
            </Txt>
            <View style={[styles.track, { backgroundColor: colors.raised }]}>
              <View
                style={{
                  ...styles.fill,
                  backgroundColor: colors.accent,
                  width: `${(done / total) * 100}%`,
                }}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  tab: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', gap: 6 },
  track: { alignSelf: 'stretch', height: 5, borderRadius: 2.5, overflow: 'hidden' },
  fill: { height: 5 },
});

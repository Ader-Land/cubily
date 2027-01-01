import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import type { PuzzleDefinition } from '../puzzles/types';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

const TILE = 46;
/** `3Rw2` gibi dört harfli hamlelerin geçtiği şeritte kutular hep birlikte genişler. */
const WIDE_TILE = 62;
const GAP = 4;

interface MoveStripProps {
  puzzle: PuzzleDefinition;
  tokens: readonly string[];
  /** Şeritteki ilk hamlenin çözümdeki sırası. */
  offset: number;
  index: number;
  /** Verilmezse hamlelere dokunulamaz. */
  onSelect?: (index: number) => void;
}

/** Hamleler sırayla durur, sıradaki hamle işaretlidir. Dokunulan hamleye gidilir. */
export function MoveStrip({ puzzle, tokens, offset, index, onSelect }: MoveStripProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const current = index - offset;
  const width = tokens.some(token => token.length > 3) ? WIDE_TILE : TILE;

  useEffect(() => {
    // Sıradaki hamleden önceki iki hamle de görünür kalsın.
    scroll.current?.scrollTo({ x: Math.max(0, (current - 2) * (width + GAP)), animated: true });
  }, [current, offset, width]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      {tokens.map((token, i) => {
        const active = i === current;
        const { key, params } = puzzle.describeTurn(token);
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={t(key, { ...params })}
            accessibilityState={{ selected: active }}
            disabled={!onSelect}
            onPress={() => onSelect?.(offset + i)}
            style={[styles.tile, { width }, active && { backgroundColor: colors.accent }]}
          >
            <Txt
              variant="move"
              quiet={i < current}
              maxFontSizeMultiplier={1.1}
              style={active && { color: colors.onAccent }}
            >
              {token}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, height: TILE, marginHorizontal: -20 },
  content: { gap: GAP, paddingHorizontal: 20 },
  tile: {
    height: TILE,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ScreenProps } from '../../navigation/routes';
import { puzzles } from '../../puzzles';
import { PuzzleStill } from '../../render/PuzzlePicture';
import { useSaved } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Choice } from '../../ui/Choice';
import { Header } from '../../ui/Header';
import { unfinished } from './progress';

/** Küplerim: yarım kalan iş ve küp türleri. */
export function HomeScreen({ navigation }: ScreenProps<'Home'>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { cubes, last, lessons } = useSaved();
  const recent = puzzles.find(p => p.id === last);
  const work = recent && unfinished(recent, cubes[recent.id]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header title={t('home.title')} />
        {recent && work && (
          <Choice
            main
            title={t('progress.continue')}
            detail={`${t(recent.name.key)}: ${t(work.text.key, { ...work.text.params })}`}
            onPress={() => {
              navigation.navigate('Puzzle', { puzzleId: recent.id });
              navigation.navigate(
                work.screen,
                { puzzleId: recent.id, own: true },
              );
            }}
          />
        )}
        {puzzles.map(puzzle => (
          <Pressable
            key={puzzle.id}
            accessibilityRole="button"
            onPress={() => navigation.navigate('Puzzle', { puzzleId: puzzle.id })}
            style={({ pressed }) => [styles.puzzle, pressed && styles.pressed]}
          >
            <PuzzleStill
              puzzle={puzzle}
              state={cubes[puzzle.id]?.state ?? puzzle.core.solved}
              style={styles.picture}
            />
            <Txt variant="heading">{t(puzzle.name.key)}</Txt>
            <Txt quiet style={styles.lessons}>
              {t('learn.progress', {
                done: lessons[puzzle.id]?.length ?? 0,
                total: puzzle.lessons.length,
              })}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  puzzle: { alignItems: 'center', paddingVertical: 16, gap: 8 },
  picture: { width: 260, height: 260 },
  lessons: { marginTop: -6 },
  pressed: { opacity: 0.65 },
});

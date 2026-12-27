import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ScreenProps } from '../../navigation/routes';
import { puzzles } from '../../puzzles';
import { PuzzleStill } from '../../render/PuzzlePicture';
import { useSaved } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Choice } from '../../ui/Choice';
import { Header } from '../../ui/Header';
import { Tiles } from '../../ui/Tiles';
import { unfinished } from './progress';

/** Küplerim: küp türleri, yarım kalan iş ve sıradaki ders. */
export function HomeScreen({ navigation }: ScreenProps<'Home'>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { cubes, last, lessons } = useSaved();
  const recent = puzzles.find(p => p.id === last) ?? puzzles[0];
  const { id: puzzleId } = recent;
  const work = unfinished(recent, cubes[puzzleId]);
  const doneOf = (id: string) => lessons[id] ?? [];
  const lesson = recent.lessons.find(l => !doneOf(puzzleId).includes(l.id));
  /** Tek küp türü varken ekranı doldurur, çoğalınca ikişer dizilir. */
  const single = puzzles.length === 1;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header
          title={t('home.title')}
          action={{ label: t('settings.title'), onPress: () => navigation.navigate('Settings') }}
        />
        <View style={styles.puzzles}>
          {puzzles.map(puzzle => {
            const progress = { done: doneOf(puzzle.id).length, total: puzzle.lessons.length };
            return (
              <Pressable
                key={puzzle.id}
                accessibilityRole="button"
                accessibilityLabel={`${t(puzzle.name.key)}. ${t('learn.progress', progress)}`}
                onPress={() => navigation.navigate('Puzzle', { puzzleId: puzzle.id })}
                style={({ pressed }) => [
                  single ? styles.single : styles.half,
                  pressed && styles.pressed,
                ]}
              >
                <PuzzleStill
                  puzzle={puzzle}
                  state={cubes[puzzle.id]?.state ?? puzzle.core.solved}
                  style={styles.picture}
                />
                <Txt variant="heading">{t(puzzle.name.key)}</Txt>
                <Tiles total={progress.total} filled={progress.done} />
              </Pressable>
            );
          })}
        </View>
        {work && (
          <Choice
            main
            title={t('progress.continue')}
            detail={`${t(recent.name.key)}: ${t(work.text.key, { ...work.text.params })}`}
            onPress={() => {
              navigation.navigate('Puzzle', { puzzleId });
              navigation.navigate(work.screen, { puzzleId, own: true });
            }}
          />
        )}
        {lesson && (
          <Choice
            main={!work}
            title={t('learn.nextUp')}
            detail={`${single ? '' : `${t(recent.name.key)}, `}${t(lesson.name.key)}: ${t(lesson.goal.key)}`}
            onPress={() => {
              navigation.navigate('Puzzle', { puzzleId });
              navigation.navigate('Learn', { puzzleId });
              navigation.navigate('Lesson', { puzzleId, lessonId: lesson.id });
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  puzzles: {
    flexGrow: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
  },
  single: { width: '100%', alignItems: 'center', gap: 8, paddingBottom: 16 },
  half: { width: '48%', alignItems: 'center', gap: 8, paddingBottom: 24 },
  picture: { width: '100%', aspectRatio: 1 },
  pressed: { opacity: 0.65 },
});

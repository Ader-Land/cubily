import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type ScreenProps, puzzleOf } from '../../navigation/routes';
import { PuzzleView } from '../../render/PuzzleView';
import { buildTimeline } from '../../render/timeline';
import { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { useSaved } from '../../storage/savedCubes';
import { useTheme } from '../../theme/theme';
import { Choice } from '../../ui/Choice';
import { Header } from '../../ui/Header';
import { Tiles } from '../../ui/Tiles';
import { unfinished } from '../home/progress';

/** Bir küp türüyle yapılabilecekler. */
export function PuzzleScreen({ navigation, route }: ScreenProps<'Puzzle'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { cubes, lessons } = useSaved();
  const saved = cubes[puzzle.id];
  const lessonsDone = lessons[puzzle.id]?.length ?? 0;
  const work = unfinished(puzzle, saved);
  const { yaw, pitch } = usePuzzleAngle(puzzle.angle);
  const clock = useSharedValue(0);
  const hint = useSharedValue(false);
  const timeline = React.useMemo(
    () => buildTimeline(puzzle.core, saved?.state ?? puzzle.core.solved, []),
    [puzzle, saved?.state],
  );
  const name = t(puzzle.name.key);
  const params = { puzzleId: puzzle.id };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <Header title={name} onBack={navigation.goBack} />
      <PuzzleView {...{ puzzle, timeline, clock, hint, yaw, pitch }} label={name} style={styles.puzzle} />
      <View style={styles.choices}>
        {work && (
          <Choice
            main
            title={t('progress.continue')}
            detail={t(work.text.key, { ...work.text.params })}
            onPress={() => navigation.navigate(work.screen, { ...params, own: true })}
          />
        )}
        {work?.screen !== 'Entry' && (
          <Choice
            main={!work}
            title={t('puzzle.solve')}
            detail={t('puzzle.solveHint')}
            onPress={() => navigation.navigate('Entry', { ...params, own: true })}
          />
        )}
        <Choice
          title={t('puzzle.learn')}
          detail={t('learn.progress', { done: lessonsDone, total: puzzle.lessons.length })}
          aside={<Tiles total={puzzle.lessons.length} filled={lessonsDone} />}
          onPress={() => navigation.navigate('Learn', params)}
        />
        <View style={styles.pair}>
          <Choice
            title={t('play.title')}
            detail={t('puzzle.playHint')}
            onPress={() => navigation.navigate('Play', params)}
            style={styles.half}
          />
          <Choice
            title={t('puzzle.random')}
            detail={t('puzzle.randomHint')}
            onPress={() => navigation.navigate('Solution', { ...params, own: false })}
            style={styles.half}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 16 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  choices: { gap: 12 },
  pair: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});

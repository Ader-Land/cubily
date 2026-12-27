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
import { unfinished } from '../home/progress';

/** Bir küp türüyle yapılabilecekler. */
export function PuzzleScreen({ navigation, route }: ScreenProps<'Puzzle'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const saved = useSaved().cubes[puzzle.id];
  const work = unfinished(puzzle, saved);
  const { yaw, pitch } = usePuzzleAngle();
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
          title={t('puzzle.random')}
          detail={t('puzzle.randomHint')}
          onPress={() => navigation.navigate('Solution', { ...params, own: false })}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 16 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  choices: { gap: 12 },
});

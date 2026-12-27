import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { puzzleOf, type ScreenProps } from '../../navigation/routes';
import { DEFAULT_ANGLE, LEFT_ANGLE } from '../../render/camera';
import { PuzzleStill } from '../../render/PuzzlePicture';
import { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { saveLessonDone } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/Button';
import { Header } from '../../ui/Header';
import { Try } from './Try';
import { Watch } from './Watch';

/** Bir ders: anlatım, sonra her durum için önce örnek, sonra "sıra sende". */
export function LessonScreen({ navigation, route }: ScreenProps<'Lesson'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const at = puzzle.lessons.findIndex(l => l.id === route.params.lessonId);
  const lesson = puzzle.lessons[at];
  const following = puzzle.lessons[at + 1];

  // 0 anlatım; sonra her durum için iki sayfa; en sonda bitiş.
  const [page, setPage] = useState(0);
  const last = lesson.cases.length * 2 + 1;
  const caseAt = (p: number) => lesson.cases[Math.floor((p - 1) / 2)];
  const angleAt = (p: number) => (caseAt(p)?.fromLeft ? LEFT_ANGLE : DEFAULT_ANGLE);
  const view = usePuzzleAngle();
  const goOn = () => {
    view.lookAt(angleAt(page + 1));
    if (page + 1 === last) {
      saveLessonDone(puzzle.id, lesson.id);
    }
    setPage(page + 1);
  };

  const renderPage = () => {
    if (page > 0 && page < last) {
      const Page = page % 2 === 1 ? Watch : Try;
      return <Page key={page} {...{ puzzle, view }} lessonCase={caseAt(page)} angle={angleAt(page)} onNext={goOn} />;
    }
    const finished = page === last;
    return (
      <>
        <PuzzleStill puzzle={puzzle} state={lesson.picture} style={styles.puzzle} />
        <View style={styles.notes}>
          {finished ? (
            <>
              <Txt variant="heading">{t('learn.lessonDone')}</Txt>
              <Txt>
                {following
                  ? t('learn.following', { name: t(following.name.key) })
                  : t('learn.allDone', { name: t(puzzle.name.key) })}
              </Txt>
            </>
          ) : (
            lesson.intro.map(({ key }) => <Txt key={key}>{t(key)}</Txt>)
          )}
        </View>
        {finished ? (
          <View style={styles.actions}>
            <Button
              main={!following}
              label={t('learn.back')}
              onPress={navigation.goBack}
              style={!following && styles.grow}
            />
            {following && (
              <Button
                main
                label={t('learn.nextLesson')}
                onPress={() =>
                  navigation.replace('Lesson', { puzzleId: puzzle.id, lessonId: following.id })
                }
                style={styles.grow}
              />
            )}
          </View>
        ) : (
          <Button main label={t('learn.start')} onPress={goOn} />
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <Header title={t(lesson.name.key)} onBack={navigation.goBack} />
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: last, now: page }}
        style={[styles.track, { backgroundColor: colors.raised }]}
      >
        <View
          style={{
            ...styles.fill,
            backgroundColor: colors.accent,
            width: `${(page / last) * 100}%`,
          }}
        />
      </View>
      {renderPage()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  track: { height: 5, borderRadius: 2.5, overflow: 'hidden' },
  fill: { height: 5 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  notes: { gap: 10, marginBottom: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1 },
});

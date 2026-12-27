import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Controls } from '../../player/Controls';
import { MoveStrip } from '../../player/MoveStrip';
import { planTeaching } from '../../player/plan';
import { usePlayback } from '../../player/usePlayback';
import type { LessonCase, PuzzleDefinition } from '../../puzzles/types';
import type { Angle } from '../../render/camera';
import { PuzzleView } from '../../render/PuzzleView';
import type { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { Txt } from '../../theme/Txt';
import { Button } from '../../ui/Button';

export interface CaseProps {
  puzzle: PuzzleDefinition;
  lessonCase: LessonCase;
  view: ReturnType<typeof usePuzzleAngle>;
  /** Bu durumun en iyi göründüğü bakış açısı. */
  angle: Angle;
  onNext: () => void;
}

/** Durumun anlatımı ve oynatılan örneği. */
export function Watch({ puzzle, lessonCase, view, angle, onNext }: CaseProps) {
  const { t } = useTranslation();
  const { start, text, moves, focus } = lessonCase;
  const plan = useMemo(
    () => planTeaching(puzzle, start, [{ stage: '', text, prepare: [], moves, focus }]),
    [puzzle, start, text, moves, focus],
  );
  const player = usePlayback(plan);
  const { index } = player;
  const atEnd = index >= moves.length;
  const [viewMoved, setViewMoved] = useState(false);
  const move = atEnd ? undefined : t(puzzle.describeTurn(moves[index]).key);

  return (
    <>
      <PuzzleView
        {...{ puzzle, timeline: plan.timeline, clock: player.clock, hint: player.hint }}
        yaw={view.yaw}
        pitch={view.pitch}
        onTurned={() => setViewMoved(true)}
        label={move ? t('solution.cube', { name: t(puzzle.name.key), move }) : t(puzzle.name.key)}
        style={styles.puzzle}
      />
      <ScrollView style={styles.notes}>
        <Txt>{t(text.key, { ...text.params })}</Txt>
      </ScrollView>
      <View style={styles.moves}>
        <MoveStrip
          puzzle={puzzle}
          tokens={moves}
          offset={0}
          index={index}
          onSelect={player.jump}
        />
        <Txt variant="label">{move ?? t('learn.watched')}</Txt>
      </View>
      <Controls
        playing={player.playing}
        atStart={index === 0}
        atEnd={atEnd}
        ready
        speed={player.speed}
        viewMoved={viewMoved}
        onToggle={player.toggle}
        onStep={player.step}
        onSpeed={player.changeSpeed}
        onResetView={() => {
          view.lookAt(angle);
          setViewMoved(false);
        }}
      />
      <Button main={atEnd} label={t('learn.yourTurn')} onPress={onNext} style={styles.next} />
    </>
  );
}

const styles = StyleSheet.create({
  puzzle: { flex: 1, marginHorizontal: -20 },
  notes: { flexGrow: 0, maxHeight: 124 },
  moves: { gap: 8, marginTop: 10, marginBottom: 14 },
  next: { marginTop: 12 },
});

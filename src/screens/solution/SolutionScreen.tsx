import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { puzzleOf, type ScreenProps } from '../../navigation/routes';
import type { Message } from '../../puzzles/types';
import { DEFAULT_ANGLE } from '../../render/camera';
import { PuzzleView } from '../../render/PuzzleView';
import { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { getSaved, type Mode, saveCube } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Header } from '../../ui/Header';
import { Controls } from '../../player/Controls';
import { ModeSwitch } from './ModeSwitch';
import { MoveStrip } from '../../player/MoveStrip';
import { planFast, segmentAt } from '../../player/plan';
import { usePlayback } from '../../player/usePlayback';
import { useSolutions } from './useSolutions';

/** Kullanıcının girdiği küpün ya da rastgele bir küpün çözümünü oynatır. */
export function SolutionScreen({ navigation, route }: ScreenProps<'Solution'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const say = ({ key, params }: Message) => t(key, { ...params });

  const [own] = useState(() => (route.params.own ? getSaved().cubes[puzzle.id] : undefined));
  const { start, plans, shuffle } = useSolutions(puzzle, own?.state);
  const [mode, setMode] = useState<Mode>(
    own?.solution?.mode ?? (puzzle.solveFast ? 'fast' : 'teaching'),
  );
  const idle = React.useMemo(() => planFast(puzzle, start, []), [puzzle, start]);
  const plan = plans?.[mode] ?? idle;
  const { tokens } = plan.timeline;
  const player = usePlayback(plan);
  const { index } = player;

  const { yaw, pitch, lookAt } = usePuzzleAngle();
  const [viewMoved, setViewMoved] = useState(false);
  const resetView = () => {
    lookAt(DEFAULT_ANGLE);
    setViewMoved(false);
  };

  const segment = segmentAt(plan.segments, index);
  const ready = plans !== undefined;
  const solved = ready && !segment;
  const total = tokens.length;

  // Yarım bırakılan çözüm kaldığı hamleden açılır, sonra her hamlede yeri kaydedilir.
  const { jump } = player;
  const resumed = useRef(false);
  useEffect(() => {
    if (!own || !ready) {
      return;
    }
    if (!resumed.current) {
      resumed.current = true;
      const place = Math.min(own.solution?.index ?? 0, total);
      if (place > 0) {
        jump(place);
        return;
      }
    }
    saveCube(puzzle.id, { state: start, solution: { mode, index, total } });
  }, [own, ready, puzzle, start, mode, index, total, jump]);
  const move = segment && say(puzzle.describeTurn(tokens[index]));
  const name = say(puzzle.name);
  const modes = (['fast', 'teaching'] as const).filter(m => m === 'teaching' || puzzle.solveFast);
  const stageIndex = segment?.stage ? puzzle.stages.indexOf(segment.stage) : -1;

  const renderNotes = () => {
    if (!ready) {
      return <Txt quiet>{t('solution.searching')}</Txt>;
    }
    if (solved) {
      return (
        <>
          <Txt variant="heading">{t('solution.solved')}</Txt>
          <Txt quiet>{t('solution.solvedHint')}</Txt>
        </>
      );
    }
    const hold = index === 0 ? say(puzzle.hold) : undefined;
    if (!segment?.stage || !segment.text) {
      return (
        <Txt quiet>{hold ?? t('solution.remaining', { count: tokens.length - index })}</Txt>
      );
    }
    return (
      <>
        <View
          accessible
          accessibilityLabel={`${t('solution.stage', {
            index: stageIndex + 1,
            total: puzzle.stages.length,
          })}, ${t(`${puzzle.id}.stages.${segment.stage}`)}`}
          style={styles.stage}
        >
          <Txt variant="heading">{t(`${puzzle.id}.stages.${segment.stage}`)}</Txt>
          <View style={styles.tiles}>
            {puzzle.stages.map((id, i) => (
              <View
                key={id}
                style={[
                  styles.tile,
                  { borderColor: colors.accent },
                  i <= stageIndex && { backgroundColor: colors.accent },
                ]}
              />
            ))}
          </View>
        </View>
        {hold && <Txt>{hold}</Txt>}
        <Txt>{say(segment.text)}</Txt>
      </>
    );
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <Header
        title={name}
        onBack={navigation.goBack}
        action={
          own
            ? {
                label: t('solution.edit'),
                onPress: () => navigation.popTo('Entry', { puzzleId: puzzle.id, own: true }),
              }
            : {
                label: t('solution.shuffle'),
                disabled: !ready,
                onPress: () => {
                  player.jump(0);
                  shuffle();
                },
              }
        }
      />
      <ModeSwitch
        modes={modes}
        selected={mode}
        counts={{
          fast: plans?.fast?.timeline.tokens.length,
          teaching: plans?.teaching?.timeline.tokens.length,
        }}
        onSelect={next => {
          player.jump(0);
          setMode(next);
        }}
      />
      <PuzzleView
        puzzle={puzzle}
        timeline={plan.timeline}
        clock={player.clock}
        hint={player.hint}
        yaw={yaw}
        pitch={pitch}
        onTurned={() => setViewMoved(true)}
        label={
          move ? t('solution.cube', { name, move }) : solved ? t('solution.cubeSolved', { name }) : name
        }
        style={styles.puzzle}
      />
      <ScrollView
        key={segment?.from ?? 'end'}
        style={mode === 'teaching' ? styles.notesTall : styles.notes}
        contentContainerStyle={styles.notesContent}
      >
        {renderNotes()}
      </ScrollView>
      <View style={styles.moves}>
        {segment && (
          <MoveStrip
            key={segment.from}
            puzzle={puzzle}
            tokens={tokens.slice(segment.from, segment.to)}
            offset={segment.from}
            index={index}
            onSelect={player.jump}
          />
        )}
        <Txt variant="label">{move ?? ' '}</Txt>
      </View>
      <Controls
        playing={player.playing}
        atStart={index === 0}
        atEnd={solved}
        ready={ready && tokens.length > 0}
        speed={player.speed}
        viewMoved={viewMoved}
        onToggle={player.toggle}
        onStep={player.step}
        onSpeed={player.changeSpeed}
        onResetView={resetView}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  notes: { flexGrow: 0, height: 56 },
  notesTall: { flexGrow: 0, height: 158 },
  notesContent: { gap: 4 },
  stage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tiles: { flexDirection: 'row', gap: 3 },
  tile: { width: 11, height: 11, borderRadius: 3, borderWidth: 1.5 },
  moves: { height: 82, gap: 8, justifyContent: 'flex-end', marginBottom: 14 },
});

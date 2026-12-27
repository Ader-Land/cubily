import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Message, PuzzleDefinition } from '../../puzzles/types';
import { DEFAULT_PITCH, DEFAULT_YAW } from '../../render/camera';
import { PuzzleView } from '../../render/PuzzleView';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Controls } from './Controls';
import { ModeSwitch } from './ModeSwitch';
import { MoveStrip } from './MoveStrip';
import { planFast, segmentAt } from './plan';
import { usePlayback } from './usePlayback';
import { type Mode, useSolutions } from './useSolutions';

const FULL_TURN = 2 * Math.PI;

export function SolutionScreen({ puzzle }: { puzzle: PuzzleDefinition }) {
  const { colors, dark } = useTheme();
  const { t } = useTranslation();
  const say = ({ key, params }: Message) => t(key, { ...params });

  const { start, plans, shuffle } = useSolutions(puzzle);
  const [mode, setMode] = useState<Mode>(puzzle.solveFast ? 'fast' : 'teaching');
  const idle = React.useMemo(() => planFast(puzzle, start, []), [puzzle, start]);
  const plan = plans?.[mode] ?? idle;
  const { tokens } = plan.timeline;
  const player = usePlayback(plan);
  const { index } = player;

  const yaw = useSharedValue(DEFAULT_YAW);
  const pitch = useSharedValue(DEFAULT_PITCH);
  const [viewMoved, setViewMoved] = useState(false);
  const resetView = () => {
    // En yakın tam tura döner, küp boşuna fırıl fırıl dönmez.
    const rounds = Math.round((yaw.value - DEFAULT_YAW) / FULL_TURN);
    yaw.value = withTiming(DEFAULT_YAW + rounds * FULL_TURN);
    pitch.value = withTiming(DEFAULT_PITCH);
    setViewMoved(false);
  };

  const segment = segmentAt(plan.segments, index);
  const ready = plans !== undefined;
  const solved = ready && !segment;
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
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View style={styles.header}>
        <Txt variant="title" accessibilityRole="header">
          {name}
        </Txt>
        <Pressable
          accessibilityRole="button"
          disabled={!ready}
          onPress={() => {
            player.jump(0);
            shuffle();
          }}
          style={({ pressed }) => [
            styles.shuffle,
            { backgroundColor: colors.raised },
            pressed && styles.pressed,
          ]}
        >
          <Txt variant="label">{t('solution.shuffle')}</Txt>
        </Pressable>
      </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  shuffle: { paddingHorizontal: 14, height: 44, borderRadius: 10, justifyContent: 'center' },
  pressed: { opacity: 0.65 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  notes: { flexGrow: 0, height: 56 },
  notesTall: { flexGrow: 0, height: 158 },
  notesContent: { gap: 4 },
  stage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tiles: { flexDirection: 'row', gap: 3 },
  tile: { width: 11, height: 11, borderRadius: 3, borderWidth: 1.5 },
  moves: { height: 82, gap: 8, justifyContent: 'flex-end', marginBottom: 14 },
});

import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scramble } from '../../engine/random';
import { puzzleOf, type ScreenProps } from '../../navigation/routes';
import { DEFAULT_ANGLE } from '../../render/camera';
import { PuzzlePlay } from '../../render/PuzzlePlay';
import { useBoard } from '../../render/useBoard';
import { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { getSaved, type PlayedCube, savePlay } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/Button';
import { Confirm } from '../../ui/Confirm';
import { cheer, tick } from '../../ui/haptics';
import { Header } from '../../ui/Header';

const NEW_GAME = { moves: 0, history: [], scrambled: false };

/** Serbest oyun: karıştır, parmağınla çevir. */
export function PlayScreen({ navigation, route }: ScreenProps<'Play'>) {
  const puzzle = puzzleOf(route);
  const { core } = puzzle;
  const { colors } = useTheme();
  const { t } = useTranslation();

  const [game, setGame] = useState<PlayedCube>(
    () => getSaved().play[puzzle.id] ?? { ...NEW_GAME, state: core.solved },
  );
  /** Hamleler arka arkaya hızlı gelebilir; her biri bir öncekinin sonucunu görmeli. */
  const latest = useRef(game);
  const board = useBoard(puzzle, game.state);
  const { yaw, pitch, lookAt, turnAround } = usePuzzleAngle();
  const [viewMoved, setViewMoved] = useState(false);
  const [asking, setAsking] = useState(false);

  const update = (next: PlayedCube) => {
    latest.current = next;
    setGame(next);
    savePlay(puzzle.id, next);
  };

  const onTurn = (token: string) => {
    const { state, moves, history, scrambled } = latest.current;
    const next = core.apply(state, [token]);
    update({ state: next, moves: moves + 1, history: [...history, token], scrambled });
    if (scrambled && core.isSolved(next)) {
      cheer();
      turnAround();
    } else {
      tick();
    }
  };

  const undo = () => {
    const { state, moves, history, scrambled } = latest.current;
    const [back] = core.invert(history.slice(-1));
    board.turn(back);
    update({
      state: core.apply(state, [back]),
      moves: moves - 1,
      history: history.slice(0, -1),
      scrambled,
    });
  };

  const mix = () => {
    setAsking(false);
    const state = core.apply(
      core.solved,
      scramble(core, puzzle.scrambleFamilies, puzzle.scrambleLength),
    );
    board.load(state);
    update({ ...NEW_GAME, state, scrambled: true });
  };

  const solved = core.isSolved(game.state);
  /** Karıştırınca kaybolacak bir oyun var mı? */
  const losing = game.scrambled && game.moves > 0 && !solved;
  const name = t(puzzle.name.key);
  const status = !solved
    ? t('play.moves', { count: game.moves })
    : game.scrambled && game.moves > 0
    ? t('play.solved', { count: game.moves })
    : t('play.start');

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <Header title={t('play.title')} onBack={navigation.goBack} />
      <PuzzlePlay
        {...{ puzzle, board, yaw, pitch, onTurn }}
        enabled
        onTurned={() => setViewMoved(true)}
        label={t('play.cube', { name })}
        style={styles.puzzle}
      />
      <View style={styles.notes} accessibilityLiveRegion="polite">
        <Txt variant="heading">{status}</Txt>
        <Txt quiet>{t('play.howTo')}</Txt>
      </View>
      <View style={styles.actions}>
        <Button label={t('play.undo')} disabled={game.history.length === 0} onPress={undo} />
        <Button
          label={t('solution.resetViewShort')}
          disabled={!viewMoved}
          onPress={() => {
            lookAt(DEFAULT_ANGLE);
            setViewMoved(false);
          }}
        />
        <Button main label={t('play.shuffle')} onPress={() => (losing ? setAsking(true) : mix())} style={styles.grow} />
      </View>
      <Confirm
        visible={asking}
        title={t('play.askTitle')}
        detail={t('play.askDetail', { count: game.moves })}
        action={t('play.shuffle')}
        onConfirm={mix}
        onCancel={() => setAsking(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  puzzle: { flex: 1 },
  notes: { gap: 4, minHeight: 90 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  grow: { flex: 1 },
});

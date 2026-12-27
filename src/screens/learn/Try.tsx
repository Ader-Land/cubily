import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { MoveStrip } from '../../player/MoveStrip';
import { PuzzlePlay } from '../../render/PuzzlePlay';
import { useBoard } from '../../render/useBoard';
import { Txt } from '../../theme/Txt';
import { Button } from '../../ui/Button';
import { buzz, tick } from '../../ui/haptics';
import { judge } from './practice';
import type { CaseProps } from './Watch';

/** Yanlış dönüş görülsün diye geri almadan önce beklenen süre. */
const WRONG_MS = 450;

/** Aynı durum, bu kez küpü kullanıcı çevirir. */
export function Try({ puzzle, lessonCase, view, angle, onNext }: CaseProps) {
  const { t } = useTranslation();
  const { start, moves, focus } = lessonCase;
  const board = useBoard(puzzle, start, focus);
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState<{ made: string; right: boolean }>();
  const [reverting, setReverting] = useState(false);
  /**
   * Hamleler ekran yenilenmeden arka arkaya gelebilir; sayım bu yüzden burada tutulur.
   * `extra`: geri alınacak yanlış hamleler.
   */
  const run = useRef({ index: 0, amount: 0, extra: [] as string[] });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const done = index >= moves.length;
  const expected = moves[index];

  const revert = () => {
    puzzle.core.invert(run.current.extra).forEach(board.turn);
    run.current.extra = [];
    board.point(moves[run.current.index]);
    setReverting(false);
  };

  const onTurn = (token: string) => {
    const now = run.current;
    if (now.extra.length > 0) {
      now.extra.push(token);
      return;
    }
    if (now.index >= moves.length) {
      return;
    }
    const { result, amount } = judge(puzzle.core, moves[now.index], now.amount, token);
    if (result === 'wrong') {
      buzz();
      now.extra = [token];
      setNote({ made: token, right: false });
      setReverting(true);
      timer.current = setTimeout(revert, WRONG_MS);
      return;
    }
    tick();
    now.amount = amount;
    setNote(result === 'partial' ? { made: token, right: true } : undefined);
    if (result === 'done') {
      now.index += 1;
      setIndex(now.index);
      board.point();
    }
  };

  const restart = () => {
    clearTimeout(timer.current);
    run.current = { index: 0, amount: 0, extra: [] };
    setReverting(false);
    setNote(undefined);
    setIndex(0);
    board.load(start, focus);
    view.lookAt(angle);
  };

  const message = done
    ? t('learn.right')
    : note
    ? t(note.right ? 'learn.half' : 'learn.wrong', { made: note.made, expected })
    : t(puzzle.describeTurn(expected).key);

  return (
    <>
      <PuzzlePlay
        {...{ puzzle, board, onTurn }}
        yaw={view.yaw}
        pitch={view.pitch}
        enabled={!done && !reverting}
        onTurned={() => {}}
        label={t('play.cube', { name: t(puzzle.name.key) })}
        style={styles.puzzle}
      />
      <Txt variant="heading">{t('learn.yourTurn')}</Txt>
      <Txt quiet>{t('learn.tryHint')}</Txt>
      <View style={styles.moves} accessibilityLiveRegion="polite">
        <MoveStrip puzzle={puzzle} tokens={moves} offset={0} index={index} />
        <Txt variant="label">{message}</Txt>
      </View>
      <View style={styles.actions}>
        <Button label={t('learn.hint')} disabled={done} onPress={() => board.point(expected)} />
        <Button label={t('learn.restart')} onPress={restart} />
        <Button main label={t('learn.next')} disabled={!done} onPress={onNext} style={styles.grow} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  puzzle: { flex: 1 },
  moves: { gap: 8, marginTop: 14 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  grow: { flex: 1 },
});

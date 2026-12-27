import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { State } from '../../engine/types';
import { puzzleOf, type ScreenProps } from '../../navigation/routes';
import {
  blankState,
  clear,
  colorsLeft,
  type Entry,
  entryCount,
  fixedStickers,
  paint,
  select,
  startEntry,
  undo,
} from '../../puzzles/entry';
import type { ValidationIssue } from '../../puzzles/types';
import { DEFAULT_ANGLE, faceAngle, pieceAngle } from '../../render/camera';
import { PuzzleView } from '../../render/PuzzleView';
import { buildTimeline } from '../../render/timeline';
import { usePuzzleAngle } from '../../render/usePuzzleAngle';
import { getSaved, saveCube } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Header } from '../../ui/Header';
import { FaceTabs } from './FaceTabs';
import { Palette } from './Palette';

const NO_ISSUES: readonly ValidationIssue[] = [];

/** Renk girişi. Küp boyanacak yüzü öne çevirir; dokunulan renk işaretli kareye gider. */
export function EntryScreen({ navigation, route }: ScreenProps<'Entry'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { stickers, faces } = puzzle.core.geometry;

  const [entry, setEntry] = useState(() =>
    startEntry(puzzle, getSaved().cubes[puzzle.id]?.state),
  );
  const { state, cursor } = entry;
  const { done, total } = entryCount(puzzle, state);
  const full = done === total;
  const issues = useMemo(
    () => (full ? puzzle.validate(state) : NO_ISSUES),
    [puzzle, state, full],
  );
  /** Karesi seçilmeden bakılan yüz; hepsi doluyken anlamlıdır. */
  const [browsed, setBrowsed] = useState<number>();
  const [shownIssue, setShownIssue] = useState(0);
  const face = cursor === undefined ? browsed : stickers[cursor].face;

  const { yaw, pitch, lookAt } = usePuzzleAngle(
    face === undefined ? DEFAULT_ANGLE : faceAngle(faces[face].normal),
  );
  const clock = useSharedValue(0);
  const hint = useSharedValue(false);
  const showFace = (next: number) => lookAt(faceAngle(faces[next].normal));

  const fixed = useMemo(() => fixedStickers(puzzle), [puzzle]);
  const timeline = useMemo(() => {
    const marked = cursor === undefined ? issues[shownIssue]?.stickers ?? [] : [cursor];
    return { ...buildTimeline(puzzle.core, state, []), focus: [marked] };
  }, [puzzle, state, cursor, issues, shownIssue]);
  const empty = useMemo(() => blankState(puzzle), [puzzle]);
  const untouched = (s: State) => s.every((c, i) => c === empty[i]);

  useEffect(() => {
    // İlk çözüm bekletmesin; ekranın açılış hareketi bitince yüklenir.
    const timer = setTimeout(() => puzzle.prepareFast?.(), 600);
    return () => clearTimeout(timer);
  }, [puzzle]);

  const update = (next: Entry) => {
    setEntry(next);
    if (next.state === state) {
      return;
    }
    saveCube(puzzle.id, untouched(next.state) ? undefined : { state: next.state });
    setShownIssue(0);
    setBrowsed(undefined);
    if (next.cursor !== undefined) {
      showFace(stickers[next.cursor].face);
      return;
    }
    // Bitti: sorun varsa yerini, yoksa küpün tamamını göster. Düzeltme sürerken bakış yerinde
    // kalır, çünkü kullanıcı aynı yüzde bir kareyi daha düzeltecek olabilir.
    const [issue] = puzzle.validate(next.state);
    if (!issue || !full) {
      showIssue(issue);
    }
  };

  const showIssue = (issue?: ValidationIssue) => {
    const marked = (issue?.stickers ?? []).map(i => stickers[i]);
    const piece = marked.filter(s => s.piece === marked[0].piece);
    lookAt(piece.length > 0 ? pieceAngle(piece.map(s => s.normal)) : DEFAULT_ANGLE);
  };

  const goToFace = (next: number) => {
    const places = stickers.filter(s => s.face === next && !fixed[s.index]).map(s => s.index);
    const blank = places.find(i => state[i] < 0);
    if (blank !== undefined || cursor !== undefined) {
      setEntry(select(entry, blank ?? places[0]));
    }
    setBrowsed(next);
    showFace(next);
  };

  const pick = (sticker: number) => {
    if (!fixed[sticker]) {
      setEntry(select(entry, sticker));
    }
  };

  const solve = () => navigation.popTo('Solution', { puzzleId: puzzle.id, own: true });

  const name = t(puzzle.name.key);
  const current = puzzle.entryFaces.find(f => f.face === face);
  const canSolve = full && issues.length === 0;

  const renderNotes = () => {
    if (issues.length > 0) {
      return (
        <>
          <Txt variant="heading">{t('entry.problem')}</Txt>
          <Txt quiet>{t('entry.problemHint')}</Txt>
          {issues.map((issue, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityHint={t('entry.showIssue')}
              disabled={issue.stickers.length === 0}
              onPress={() => {
                setShownIssue(i);
                setEntry({ ...entry, cursor: undefined });
                showIssue(issue);
              }}
              style={[
                styles.issue,
                { borderLeftColor: i === shownIssue ? colors.accent : colors.raised },
              ]}
            >
              <Txt>{t(issue.key, { ...issue.params })}</Txt>
            </Pressable>
          ))}
        </>
      );
    }
    if (canSolve) {
      return (
        <>
          <Txt variant="heading">{t('entry.ready')}</Txt>
          <Txt quiet>{t('entry.readyHint')}</Txt>
        </>
      );
    }
    return (
      current && (
        <>
          <Txt variant="heading">{t(current.hold.key)}</Txt>
          <Txt quiet>{t('entry.left', { count: total - done })}</Txt>
        </>
      )
    );
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <Header
        title={t('entry.title')}
        onBack={navigation.goBack}
        action={{
          label: t('entry.clear'),
          disabled: untouched(state),
          onPress: () => update(clear(puzzle, entry)),
        }}
      />
      <FaceTabs puzzle={puzzle} state={state} selected={face} onSelect={goToFace} />
      <PuzzleView
        {...{ puzzle, timeline, clock, hint, yaw, pitch }}
        onPick={pick}
        label={
          current && cursor !== undefined
            ? t('entry.cube', {
                name: t(current.name.key),
                place: stickers.filter(s => s.face === face && s.index <= cursor).length,
              })
            : t('entry.cubeIdle', { name })
        }
        style={styles.puzzle}
      />
      <ScrollView style={styles.notes} contentContainerStyle={styles.notesContent}>
        {renderNotes()}
      </ScrollView>
      <Palette
        puzzle={puzzle}
        left={colorsLeft(puzzle, state)}
        disabled={cursor === undefined}
        onPick={color => update(paint(puzzle, entry, color))}
      />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: entry.past.length === 0 }}
          disabled={entry.past.length === 0}
          onPress={() => update(undo(entry))}
          style={({ pressed }) => [
            styles.undo,
            { backgroundColor: colors.raised },
            pressed && styles.pressed,
          ]}
        >
          <Txt variant="label" quiet={entry.past.length === 0}>
            {t('entry.undo')}
          </Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSolve }}
          disabled={!canSolve}
          onPress={solve}
          style={({ pressed }) => [
            styles.solve,
            { backgroundColor: canSolve ? colors.accent : colors.raised },
            pressed && styles.pressed,
          ]}
        >
          <Txt variant="label" quiet={!canSolve} style={canSolve && { color: colors.onAccent }}>
            {t('entry.solve')}
          </Txt>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  puzzle: { flex: 1, marginHorizontal: -20 },
  notes: { flexGrow: 0, height: 148 },
  notesContent: { gap: 4, paddingBottom: 8 },
  issue: { borderLeftWidth: 4, paddingLeft: 12, minHeight: 32, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  undo: { height: 52, paddingHorizontal: 20, borderRadius: 12, justifyContent: 'center' },
  solve: { flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});

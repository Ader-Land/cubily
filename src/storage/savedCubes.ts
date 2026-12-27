import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { State } from '../engine/types';
import { puzzles } from '../puzzles';
import { BLANK } from '../puzzles/entry';
import type { PuzzleDefinition } from '../puzzles/types';

const KEY = 'cubes';

export type Mode = 'fast' | 'teaching';

export interface SolutionProgress {
  mode: Mode;
  index: number;
  total: number;
}

/** Kullanıcının renklerini girdiği küp. */
export interface SavedCube {
  state: State;
  /** Çözümü izlemeye başladıysa kaldığı yer. */
  solution?: SolutionProgress;
}

/** Serbest oyunda bırakılan küp. */
export interface PlayedCube {
  state: State;
  moves: number;
  /** Geri alınabilecek hamleler, sondakiler en yeni. */
  history: readonly string[];
  /** Karıştırıldı mı? Çözülünce kutlanır. */
  scrambled: boolean;
}

export const THEMES = ['system', 'light', 'dark'] as const;
export const SPEEDS = [0.5, 1, 2] as const;

export interface Settings {
  theme: (typeof THEMES)[number];
  /** Çözümler ve örnekler bu hızda oynar. */
  speed: (typeof SPEEDS)[number];
  vibrate: boolean;
}

export interface Saved {
  cubes: Readonly<Record<string, SavedCube>>;
  /** Son uğraşılan küp türü. */
  last?: string;
  play: Readonly<Record<string, PlayedCube>>;
  /** Küp türüne göre biten dersler. */
  lessons: Readonly<Record<string, readonly string[]>>;
  settings: Settings;
}

const DEFAULTS: Settings = { theme: 'system', speed: 1, vibrate: true };
const EMPTY: Saved = { cubes: {}, play: {}, lessons: {}, settings: DEFAULTS };
let saved = EMPTY;
const listeners = new Set<() => void>();

const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;

function readSolution(raw: any): SolutionProgress | undefined {
  const known = raw?.mode === 'fast' || raw?.mode === 'teaching';
  return known && isCount(raw.index) && isCount(raw.total)
    ? { mode: raw.mode, index: raw.index, total: raw.total }
    : undefined;
}

function readSettings(raw: any): Settings {
  return {
    theme: THEMES.find(x => x === raw?.theme) ?? DEFAULTS.theme,
    speed: SPEEDS.find(x => x === raw?.speed) ?? DEFAULTS.speed,
    vibrate: typeof raw?.vibrate === 'boolean' ? raw.vibrate : DEFAULTS.vibrate,
  };
}

/** Bu küp türüne ait, renkleri `lowest` ve üstü olan bir durum mu? */
function fits({ core, colors }: PuzzleDefinition, state: unknown, lowest: number): state is State {
  return (
    Array.isArray(state) &&
    state.length === core.solved.length &&
    state.every(c => Number.isInteger(c) && c >= lowest && c < colors.length)
  );
}

/** Dosya eski sürümden kalmış ya da bozulmuş olabilir; yalnızca anlamlı kayıtlar alınır. */
function read(text: string | null): Saved {
  let raw: any;
  try {
    raw = JSON.parse(text ?? '{}');
  } catch {
    return EMPTY;
  }
  const cubes: Record<string, SavedCube> = {};
  const play: Record<string, PlayedCube> = {};
  const lessons: Record<string, string[]> = {};
  for (const puzzle of puzzles) {
    const { id } = puzzle;
    const cube = raw?.cubes?.[id];
    if (fits(puzzle, cube?.state, BLANK)) {
      cubes[id] = { state: cube.state, solution: readSolution(cube.solution) };
    }
    const played = raw?.play?.[id];
    if (fits(puzzle, played?.state, 0) && isCount(played.moves)) {
      const { turns } = puzzle.core;
      const known = Array.isArray(played.history) && played.history.every((x: any) => turns.has(x));
      play[id] = {
        ...{ state: played.state, moves: played.moves, scrambled: played.scrambled === true },
        history: known ? played.history : [],
      };
    }
    const done: unknown = raw?.lessons?.[id];
    if (Array.isArray(done)) {
      lessons[id] = puzzle.lessons.map(l => l.id).filter(l => done.includes(l));
    }
  }
  return {
    ...{ cubes, play, lessons },
    last: raw?.last in cubes ? raw.last : undefined,
    settings: readSettings(raw?.settings),
  };
}

function set(next: Saved): void {
  saved = next;
  listeners.forEach(notify => notify());
}

/** Uygulama açılırken bir kez çağrılır. */
export async function loadSaved(): Promise<void> {
  set(read(await AsyncStorage.getItem(KEY).catch(() => null)));
}

export const getSaved = (): Saved => saved;

function save(changes: Partial<Saved>): void {
  set({ ...saved, ...changes });
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(error =>
    console.warn('Kaydedilemedi', error),
  );
}

/** Küpü kaydeder; `cube` verilmezse kaydı siler. */
export function saveCube(id: string, cube?: SavedCube): void {
  const cubes = { ...saved.cubes };
  delete cubes[id];
  save(cube ? { cubes: { ...cubes, [id]: cube }, last: id } : { cubes, last: undefined });
}

export const savePlay = (id: string, played: PlayedCube): void =>
  save({ play: { ...saved.play, [id]: played } });

export function saveLessonDone(id: string, lesson: string): void {
  const done = saved.lessons[id] ?? [];
  if (!done.includes(lesson)) {
    save({ lessons: { ...saved.lessons, [id]: [...done, lesson] } });
  }
}

export const saveSettings = (changes: Partial<Settings>): void =>
  save({ settings: { ...saved.settings, ...changes } });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSaved = (): Saved => useSyncExternalStore(subscribe, getSaved);

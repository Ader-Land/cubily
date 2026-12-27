import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { State } from '../engine/types';
import { puzzles } from '../puzzles';
import { BLANK } from '../puzzles/entry';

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

export interface Saved {
  cubes: Readonly<Record<string, SavedCube>>;
  /** Son uğraşılan küp türü. */
  last?: string;
}

let saved: Saved = { cubes: {} };
const listeners = new Set<() => void>();

const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;

function readSolution(raw: any): SolutionProgress | undefined {
  const known = raw?.mode === 'fast' || raw?.mode === 'teaching';
  return known && isCount(raw.index) && isCount(raw.total)
    ? { mode: raw.mode, index: raw.index, total: raw.total }
    : undefined;
}

/** Dosya eski sürümden kalmış ya da bozulmuş olabilir; yalnızca anlamlı kayıtlar alınır. */
function read(text: string | null): Saved {
  let raw: any;
  try {
    raw = JSON.parse(text ?? '{}');
  } catch {
    return { cubes: {} };
  }
  const cubes: Record<string, SavedCube> = {};
  for (const { id, core, colors } of puzzles) {
    const state: unknown = raw?.cubes?.[id]?.state;
    const fits =
      Array.isArray(state) &&
      state.length === core.solved.length &&
      state.every(c => Number.isInteger(c) && c >= BLANK && c < colors.length);
    if (fits) {
      cubes[id] = { state, solution: readSolution(raw.cubes[id].solution) };
    }
  }
  return { cubes, last: raw?.last in cubes ? raw.last : undefined };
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

/** Küpü kaydeder; `cube` verilmezse kaydı siler. */
export function saveCube(id: string, cube?: SavedCube): void {
  const cubes = { ...saved.cubes };
  delete cubes[id];
  set(cube ? { cubes: { ...cubes, [id]: cube }, last: id } : { cubes });
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(error =>
    console.warn('Küp kaydedilemedi', error),
  );
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSaved = (): Saved => useSyncExternalStore(subscribe, getSaved);

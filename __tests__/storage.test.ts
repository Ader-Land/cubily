import AsyncStorage from '@react-native-async-storage/async-storage';
import { cube3 } from '../src/puzzles/cube3';
import { blankState } from '../src/puzzles/entry';
import { unfinished } from '../src/screens/home/progress';
import { getSaved, loadSaved, saveCube } from '../src/storage/savedCubes';

const { solved } = cube3.core;

test('kaydedilen küp yeniden açılınca geri gelir', async () => {
  saveCube('cube3', { state: solved, solution: { mode: 'teaching', index: 12, total: 90 } });
  const before = getSaved();
  await loadSaved();
  expect(getSaved()).toEqual(before);
  expect(getSaved().last).toBe('cube3');
  saveCube('cube3');
  await loadSaved();
  expect(getSaved()).toEqual({ cubes: {}, last: undefined });
});

test.each([
  'bozuk{',
  '[]',
  '{"cubes":{"cube3":{"state":[1,2]}},"last":"cube3"}',
  JSON.stringify({ cubes: { cube3: { state: solved.map(() => 9) } } }),
  JSON.stringify({ cubes: { baska: { state: solved } }, last: 'baska' }),
])('bozuk kayıt uygulamayı durdurmaz', async text => {
  await AsyncStorage.setItem('cubes', text);
  await loadSaved();
  expect(getSaved()).toEqual({ cubes: {}, last: undefined });
});

test('yarım kalan işi tanır', () => {
  const at = (index: number) =>
    unfinished(cube3, { state: solved, solution: { mode: 'fast', index, total: 20 } });
  expect(unfinished(cube3)).toBeUndefined();
  expect(unfinished(cube3, { state: blankState(cube3) })?.text.params).toEqual({ done: 6, total: 54 });
  expect(unfinished(cube3, { state: solved })?.screen).toBe('Entry');
  expect(at(5)?.screen).toBe('Solution');
  expect(at(20)).toBeUndefined();
});

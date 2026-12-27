import AsyncStorage from '@react-native-async-storage/async-storage';
import { cube3 } from '../src/puzzles/cube3';
import { blankState } from '../src/puzzles/entry';
import { unfinished } from '../src/screens/home/progress';
import { getSaved, loadSaved, saveCube, saveLessonDone, savePlay, saveSettings } from '../src/storage/savedCubes';

const { solved } = cube3.core;
const settings = { theme: 'system', speed: 1, vibrate: true };
const EMPTY = { cubes: {}, play: {}, lessons: {}, last: undefined, settings };

test('kaydedilen küp yeniden açılınca geri gelir', async () => {
  saveCube('cube3', { state: solved, solution: { mode: 'teaching', index: 12, total: 90 } });
  const before = getSaved();
  await loadSaved();
  expect(getSaved()).toEqual(before);
  expect(getSaved().last).toBe('cube3');
  saveCube('cube3');
  await loadSaved();
  expect(getSaved()).toEqual(EMPTY);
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
  expect(getSaved()).toEqual(EMPTY);
});

test('oyun ve biten dersler geri gelir, tanınmayan ders atılır', async () => {
  const played = { state: cube3.core.apply(solved, 'R U'), moves: 2, history: ['R', 'U'], scrambled: true };
  savePlay('cube3', played);
  saveLessonDone('cube3', 'whiteCross');
  saveLessonDone('cube3', 'basics');
  saveLessonDone('cube3', 'basics');
  saveLessonDone('cube3', 'eskiDers');
  await loadSaved();
  expect(getSaved().play).toEqual({ cube3: played });
  expect(getSaved().lessons).toEqual({ cube3: ['basics', 'whiteCross'] });
  // Geçmişi olmayan eski kayıt ve tanınmayan hamle, oyunu bozmaz.
  for (const history of [undefined, ['R', 'Q7']]) {
    await AsyncStorage.setItem('cubes', JSON.stringify({ play: { cube3: { ...played, history } } }));
    await loadSaved();
    expect(getSaved().play.cube3).toEqual({ ...played, history: [] });
  }
  savePlay('cube3', played);
  saveLessonDone('cube3', 'basics');
  saveLessonDone('cube3', 'whiteCross');
  // Küpü silmek dersleri ve oyunu silmez.
  saveCube('cube3');
  await loadSaved();
  expect(getSaved().lessons.cube3).toHaveLength(2);
  expect(getSaved().play.cube3).toEqual(played);
});

test.each([
  { play: { cube3: { state: solved.map(() => -1), moves: 0 } } },
  { play: { cube3: { state: solved, moves: -3 } } },
  { play: 5, lessons: { cube3: 'basics' } },
])('bozuk oyun ve ders kaydı atılır', async raw => {
  await AsyncStorage.setItem('cubes', JSON.stringify(raw));
  await loadSaved();
  expect(getSaved()).toMatchObject({ play: {}, lessons: {} });
  expect(Object.keys(getSaved().play)).toEqual([]);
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

test('ayarlar geri gelir, tanınmayan değerin yerine varsayılan konur', async () => {
  saveSettings({ theme: 'dark', vibrate: false });
  saveSettings({ speed: 2 });
  await loadSaved();
  expect(getSaved().settings).toEqual({ theme: 'dark', speed: 2, vibrate: false });
  await AsyncStorage.setItem(
    'cubes',
    JSON.stringify({ settings: { theme: 'pembe', speed: 40, vibrate: 'evet' } }),
  );
  await loadSaved();
  expect(getSaved().settings).toEqual(settings);
});

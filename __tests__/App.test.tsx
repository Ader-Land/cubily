import React from 'react';
import ReactTestRenderer, {
  act,
  type ReactTestInstance,
} from 'react-test-renderer';
import { Appearance, Vibration } from 'react-native';
import App from '../App';
import { seededRandom } from '../src/engine/random';
import { cube2 } from '../src/puzzles/cube2';
import { cube3 } from '../src/puzzles/cube3';
import { cube4 } from '../src/puzzles/cube4';
import { fixedStickers } from '../src/puzzles/entry';
import { pyraminx } from '../src/puzzles/pyraminx';
import { skewb } from '../src/puzzles/skewb';
import { PuzzlePlay } from '../src/render/PuzzlePlay';
import tr from '../src/i18n/tr.json';
import { getSaved } from '../src/storage/savedCubes';
import { randomCube2 } from './cube2/helpers';
import { randomCube } from './cube3/helpers';
import { BIG_CUBES, randomBigCube } from './bigCubes/helpers';
import { randomCube4 } from './cube4/helpers';
import { randomPyraminx } from './pyraminx/helpers';
import { randomSkewb } from './skewb/helpers';
import { slotStickers } from '../src/puzzles/cube3/cubies';

const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));
const COLORS = ['beyaz', 'kırmızı', 'yeşil', 'sarı', 'turuncu', 'mavi'];

let app: ReactTestRenderer.ReactTestRenderer;
const textsIn = (node: ReactTestInstance) =>
  node
    .findAll(n => (n.type as string) === 'Text')
    .map(n => n.children.join(''));
/** Son açılan ekran öndedir; aynı yazı arkadakinde de olabilir. */
const button = (name: string) => {
  const found = app.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole &&
      (n.props.accessibilityLabel?.startsWith(name) ||
        textsIn(n).includes(name)),
  );
  if (found.length === 0) {
    throw new Error(
      `Düğme yok: ${name}. Ekranda: ${textsIn(app.root).join(' | ')}`,
    );
  }
  return found[found.length - 1];
};
const press = (name: string) =>
  act(async () => {
    const { disabled, onPress } = button(name).props;
    if (disabled) {
      throw new Error(`Düğme kapalı: ${name}`);
    }
    onPress();
  });
const shows = (text: string | RegExp) =>
  textsIn(app.root).some(x =>
    typeof text === 'string' ? x === text : text.test(x),
  );
const waitFor = async (text: string | RegExp) => {
  for (let i = 0; i < 150 && !shows(text); i++) {
    await act(() => wait(50));
  }
  expect(textsIn(app.root).join('\n')).toMatch(text);
};
const open = async () => {
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await waitFor('Küplerim');
};

beforeEach(open);
afterEach(() => act(async () => app.unmount()));

test('rastgele küpü iki yoldan çözer', async () => {
  await press('3x3 Küp');
  await press('Rastgele küp');
  await waitFor(/^\d+ hamle$/m);
  expect(shows('Küpü beyaz üstte, yeşil önde olacak şekilde tut.')).toBe(true);
  await press('Öğretici');
  expect(shows('Beyaz artı')).toBe(true);
  // Rastgele küp kullanıcının kaydına karışmaz.
  expect(getSaved().cubes).toEqual({});
}, 30000);

test('girilen küp hatasıyla yakalanır, düzeltilince çözülür ve kaldığı yerden açılır', async () => {
  const cube = randomCube(seededRandom(9));
  const wrong = [...cube];
  const [a, b] = slotStickers('UF');
  [wrong[a], wrong[b]] = [wrong[b], wrong[a]];

  await press('3x3 Küp');
  await press('Küpümü çöz');
  expect(shows('Yeşil merkez sana, beyaz merkez yukarı baksın.')).toBe(true);
  const paintAll = async (state: readonly number[], count: number) => {
    const places = cube3.entryFaces.flatMap(({ face }) =>
      [0, 1, 2, 3, 5, 6, 7, 8].map(i => face * 9 + i),
    );
    for (const place of places.slice(0, count)) {
      await press(COLORS[state[place]]);
    }
  };
  await paintAll(wrong, 48);
  expect(shows(/^Bir kenar ters dönmüş/)).toBe(true);
  expect(button('Çözümü göster').props.disabled).toBe(true);

  await press('Temizle');
  await paintAll(cube, 10);
  await act(async () => app.unmount());
  await open();
  expect(shows('3x3 Küp: Renk girişi, 16/54 yer')).toBe(true);
  await press('Kaldığın yerden devam et');
  expect(shows('Kırmızı merkez sana, beyaz merkez yukarı baksın.')).toBe(true);

  await press('Temizle');
  await paintAll(cube, 48);
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  expect(getSaved().cubes.cube3.state).toEqual(cube);
  expect(getSaved().cubes.cube3.solution).toMatchObject({
    mode: 'fast',
    index: 0,
  });
}, 30000);

/** Küpü parmakla çevirmenin yerine geçer. */
const turn = (...tokens: string[]) =>
  act(async () => {
    const found = app.root.findAll(n => n.type === PuzzlePlay);
    tokens.forEach(token => found[found.length - 1].props.onTurn(token));
  });

test('serbest oyunda hamleler sayılır, geri alınır ve çözülünce haber verilir', async () => {
  await press('3x3 Küp');
  await press('Serbest oyna');
  expect(shows('Küp çözülmüş durumda')).toBe(true);
  await turn('R', 'M');
  expect(shows('2 hamle')).toBe(true);
  await press('Geri al');
  expect(getSaved().play.cube3).toMatchObject({
    state: cube3.core.apply(cube3.core.solved, 'R'),
    moves: 1,
  });
  await press('Karıştır');
  expect(shows('0 hamle')).toBe(true);
  const { state } = getSaved().play.cube3;
  expect(cube3.core.isSolved(state)).toBe(false);
  // Hamle yapılmışken karıştırmak önce sorar.
  await turn('R');
  await press('Karıştır');
  expect(shows('Yeni küp karıştırılsın mı?')).toBe(true);
  await press('Vazgeç');
  expect(shows('Yeni küp karıştırılsın mı?')).toBe(false);
  // Ekrandan çıkıp dönünce de geri alınabilir.
  await press('Geri');
  await press('Serbest oyna');
  await press('Geri al');
  expect(getSaved().play.cube3.state).toEqual(state);
  // Uygulama kapansa da küp kaldığı gibi durur.
  await act(async () => app.unmount());
  await open();
  await press('3x3 Küp');
  await press('Serbest oyna');
  const solution = (await cube3.solveFast!(state))!;
  await turn(
    ...solution.flatMap(token =>
      token.endsWith('2') ? [token[0], token[0]] : [token],
    ),
  );
  expect(shows(/^Çözdün! \d+ hamle sürdü\.$/)).toBe(true);
  // Biten oyunda kaybolacak bir şey yoktur, sormadan karıştırır.
  await press('Karıştır');
  expect(shows('0 hamle')).toBe(true);
  await turn('R');
  await press('Karıştır');
  await press('Karıştır');
  expect(shows('0 hamle')).toBe(true);
}, 30000);

test('ders izlenir, elle yapılır ve tamamlanınca işaretlenir', async () => {
  expect(button('3x3 Küp. 0/8 ders tamam')).toBeTruthy();
  await press('3x3 Küp');
  await press('Öğren');
  await press('Ders 1, Hamleler');
  await press('Başla');
  await press('Sıra sende');
  expect(button('Devam').props.disabled).toBe(true);

  await turn("R'");
  expect(shows("Bu R' oldu, geri alındı. Beklenen: R")).toBe(true);
  await act(() => wait(600));
  await turn('R');
  expect(shows('Doğru, hepsini yaptın!')).toBe(true);

  await press('Devam');
  await press('Sıra sende');
  await turn("U'");
  await press('Devam');
  await press('Sıra sende');
  await turn('F');
  expect(shows('Yarısı oldu, aynı yöne bir kez daha çevir.')).toBe(true);
  await turn('F');
  await press('Devam');
  await press('Sıra sende');
  await turn('R', 'U', "R'", "U'");
  await press('Devam');
  expect(shows('Ders tamam!')).toBe(true);
  expect(getSaved().lessons.cube3).toEqual(['basics']);
  await press('Sonraki ders');
  expect(shows('Beyaz artı')).toBe(true);
  expect(shows('Başla')).toBe(true);
}, 30000);

test('ana sayfa sıradaki derse götürür', async () => {
  // Önceki testte ilk ders bitti.
  expect(shows('3x3 Küp, Beyaz artı: Dört beyaz kenarı yerine diz.')).toBe(true);
  await press('Sıradaki ders');
  expect(shows('Başla')).toBe(true);
});

test('ayarlar hemen işler ve hatırlanır', async () => {
  const scheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  vibrate.mockClear();
  await press('Ayarlar');
  await press('Koyu');
  expect(scheme).toHaveBeenLastCalledWith('dark');
  await press('Telefonla aynı');
  expect(scheme).toHaveBeenLastCalledWith('auto');
  await press('Hızlı');

  const [vibrates] = app.root.findAll(n => typeof n.props.onValueChange === 'function');
  await act(async () => vibrates.props.onValueChange(false));
  expect(vibrate).not.toHaveBeenCalled();
  await press('3x3 Küp');
  await press('Serbest oyna');
  await turn('R');
  expect(vibrate).not.toHaveBeenCalled();
  await act(async () => vibrates.props.onValueChange(true));
  await turn('R');
  expect(vibrate).toHaveBeenCalledTimes(2);

  await act(async () => app.unmount());
  await open();
  expect(getSaved().settings).toEqual({ theme: 'system', speed: 2, vibrate: true });
  await press('Sıradaki ders');
  await press('Başla');
  expect(shows('2x')).toBe(true);
  // Oynatırken değiştirilen hız da hatırlanır.
  await press('Hız 2x');
  expect(getSaved().settings.speed).toBe(0.5);
});

test('2x2 küp de aynı ekranlarda girilir ve çözülür', async () => {
  const cube = randomCube2(seededRandom(12));
  await press('2x2 Küp');
  await press('Küpümü çöz');
  expect(shows('Küpü istediğin gibi tut, sana bakan yüzün renklerini gir.')).toBe(true);
  expect(shows('24 yer kaldı')).toBe(true);
  for (const { face } of cube2.entryFaces) {
    for (let i = 0; i < 4; i++) {
      await press(COLORS[cube[face * 4 + i]]);
    }
  }
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  await press('Öğretici');
  expect(shows('Beyaz kat')).toBe(true);
  expect(getSaved().cubes.cube2.state).toEqual(cube);
}, 30000);

test('Pyraminx de aynı ekranlarda girilir, çözülür, öğretilir ve oynanır', async () => {
  const state = randomPyraminx(seededRandom(14));
  const names: Record<string, string> = tr.colors;
  await press('Pyraminx');
  await press('Küpümü çöz');
  expect(shows(tr.pyraminx.faces.F)).toBe(true);
  expect(shows('36 yer kaldı')).toBe(true);
  for (const color of state) {
    await press(names[pyraminx.colors[color].id]);
  }
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  await press('Öğretici');
  expect(shows(tr.pyraminx.stages.tips)).toBe(true);
  expect(getSaved().cubes.pyraminx.state).toEqual(state);
  await press('Geri');
  await press('Öğren');
  expect(shows(tr.pyraminx.stages.lastEdges)).toBe(true);
  await press('Geri');
  await press('Serbest oyna');
  await act(async () => app.root.findByType(PuzzlePlay).props.onTurn('u'));
  expect(shows('1 hamle')).toBe(true);
}, 30000);

test('Skewb de aynı ekranlarda girilir, çözülür, öğretilir ve oynanır', async () => {
  const state = randomSkewb(seededRandom(14));
  const names: Record<string, string> = tr.colors;
  await press('Skewb');
  await press('Küpümü çöz');
  expect(shows(tr.skewb.faces.F)).toBe(true);
  expect(shows('30 yer kaldı')).toBe(true);
  for (const { face } of skewb.entryFaces) {
    for (const color of state.slice(face * 5, face * 5 + 5)) {
      await press(names[skewb.colors[color].id]);
    }
  }
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  await press('Öğretici');
  expect(shows(tr.skewb.stages.whiteCorners)).toBe(true);
  expect(getSaved().cubes.skewb.state).toEqual(state);
  await press('Geri');
  await press('Öğren');
  expect(shows(tr.skewb.stages.centers)).toBe(true);
  await press('Geri');
  await press('Serbest oyna');
  await act(async () => app.root.findByType(PuzzlePlay).props.onTurn('r'));
  expect(shows('1 hamle')).toBe(true);
}, 30000);

test('4x4 de aynı ekranlarda girilir, çözülür, öğretilir ve oynanır', async () => {
  const state = randomCube4(seededRandom(15));
  const names: Record<string, string> = tr.colors;
  await press('4x4 Küp');
  await press('Küpümü çöz');
  expect(shows('96 yer kaldı')).toBe(true);
  for (const { face } of cube4.entryFaces) {
    for (const color of state.slice(face * 16, face * 16 + 16)) {
      await press(names[cube4.colors[color].id]);
    }
  }
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  await press('Öğretici');
  expect(shows(tr.cube4.stages.firstCenters)).toBe(true);
  expect(getSaved().cubes.cube4.state).toEqual(state);
  await press('Geri');
  await press('Öğren');
  expect(shows(tr.cube4.stages.swapParity)).toBe(true);
  await press('Geri');
  await press('Serbest oyna');
  await act(async () => app.root.findByType(PuzzlePlay).props.onTurn('Rw'));
  expect(shows('1 hamle')).toBe(true);
}, 30000);

test.each(BIG_CUBES)(
  '$n x $n de aynı ekranlarda girilir, çözülür, öğretilir ve oynanır',
  async ({ n, cube: big, puzzle }) => {
    const names: Record<string, string> = tr.colors;
    // Ortası sabit küpler ekrandaki gibi tutulur, ortadaki renkler baştan dolu gelir.
    const fixed = fixedStickers(puzzle);
    const held = randomBigCube(big, seededRandom(15));
    const state = ['', 'x', "x'", 'x2', 'z', "z'"]
      .flatMap(a => ['', 'y', "y'", 'y2'].map(b => puzzle.core.apply(held, `${a} ${b}`)))
      .find(s => s.every((c, i) => !fixed[i] || c === puzzle.core.solved[i]))!;
    await press(`${n}x${n} Küp`);
    await press('Küpümü çöz');
    expect(shows(`${fixed.filter(f => !f).length} yer kaldı`)).toBe(true);
    for (const { face } of puzzle.entryFaces) {
      for (let i = face * n * n; i < (face + 1) * n * n; i++) {
        if (!fixed[i]) {
          await press(names[puzzle.colors[state[i]].id]);
        }
      }
    }
    expect(shows('Renkler tamam')).toBe(true);
    await press('Çözümü göster');
    await waitFor(/^\d+ hamle$/m);
    await press('Öğretici');
    expect(shows(tr.bigCubes.stages.firstCenters)).toBe(true);
    expect(getSaved().cubes[puzzle.id].state).toEqual(state);
    await press('Geri');
    await press('Öğren');
    expect(shows(tr.bigCubes.lessons.lastEdges.name)).toBe(true);
    await press('Geri');
    await press('Serbest oyna');
    await act(async () => app.root.findByType(PuzzlePlay).props.onTurn('Rw'));
    expect(shows('1 hamle')).toBe(true);
  },
  60000,
);

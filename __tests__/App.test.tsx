import React from 'react';
import ReactTestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import App from '../App';
import { seededRandom } from '../src/engine/random';
import { cube3 } from '../src/puzzles/cube3';
import { getSaved } from '../src/storage/savedCubes';
import { randomCube, } from './cube3/helpers';
import { slotStickers } from '../src/puzzles/cube3/cubies';

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const COLORS = ['beyaz', 'kırmızı', 'yeşil', 'sarı', 'turuncu', 'mavi'];

let app: ReactTestRenderer.ReactTestRenderer;
const textsIn = (node: ReactTestInstance) =>
  node.findAll(n => (n.type as string) === 'Text').map(n => n.children.join(''));
/** Son açılan ekran öndedir; aynı yazı arkadakinde de olabilir. */
const button = (name: string) => {
  const found = app.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole &&
      (n.props.accessibilityLabel?.startsWith(name) || textsIn(n).includes(name)),
  );
  if (found.length === 0) {
    throw new Error(`Düğme yok: ${name}. Ekranda: ${textsIn(app.root).join(' | ')}`);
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
  textsIn(app.root).some(x => (typeof text === 'string' ? x === text : text.test(x)));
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
  expect(shows('3x3 Küp: Renk girişi, 16/54 kare')).toBe(true);
  await press('Kaldığın yerden devam et');
  expect(shows('Kırmızı merkez sana, beyaz merkez yukarı baksın.')).toBe(true);

  await press('Temizle');
  await paintAll(cube, 48);
  expect(shows('Renkler tamam')).toBe(true);
  await press('Çözümü göster');
  await waitFor(/^\d+ hamle$/m);
  expect(getSaved().cubes.cube3.state).toEqual(cube);
  expect(getSaved().cubes.cube3.solution).toMatchObject({ mode: 'fast', index: 0 });
}, 30000);

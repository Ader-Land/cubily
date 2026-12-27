import React from 'react';
import ReactTestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import App from '../App';

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const texts = (root: ReactTestInstance) =>
  root.findAll(n => (n.type as string) === 'Text').map(n => n.children.join(''));

test('açılınca karışık bir küpü iki yoldan çözer', async () => {
  let app!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  expect(texts(app.root)).toContain('3x3 Küp');
  for (let i = 0; i < 100 && texts(app.root).includes('Çözüm aranıyor…'); i++) {
    await act(() => wait(100));
  }
  expect(texts(app.root)).toContain('Küpü beyaz üstte, yeşil önde olacak şekilde tut.');
  expect(texts(app.root).filter(t => /^\d+ hamle$/.test(t))).toHaveLength(2);

  const tab = app.root.find(
    n => n.props.accessibilityRole === 'tab' && n.props.onPress && texts(n).includes('Öğretici'),
  );
  await act(async () => tab.props.onPress());
  expect(texts(app.root)).toContain('Beyaz artı');
  await act(async () => app.unmount());
}, 30000);

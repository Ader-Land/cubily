import { buildPackedTables } from '../../src/puzzles/cube3/fast/buildTables';
import { decodeBase64, encodeBase64 } from '../../src/puzzles/cube3/fast/packing';

test('gömülü tablolar güncel (değilse: npm run build:tables)', () => {
  const fresh = buildPackedTables();
  const embedded = require('../../src/puzzles/cube3/fast/tables.json');
  for (const name of Object.keys(fresh) as (keyof typeof fresh)[]) {
    // Metinler megabaytlarca; farkı ekrana dökmemek için yalnızca eşitliğe bakılır.
    expect([name, fresh[name] === embedded[name]]).toEqual([name, true]);
  }
}, 60000);

test('base64 her uzunlukta doğru', () => {
  const text = (s: string) => encodeBase64(Uint8Array.from([...s].map(c => c.charCodeAt(0))));
  expect(['Man', 'Ma', 'M'].map(text)).toEqual(['TWFu', 'TWE=', 'TQ==']);
  for (const size of [0, 1, 2, 3, 4, 255, 256]) {
    const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 37) % 256);
    expect([...decodeBase64(encodeBase64(bytes))]).toEqual([...bytes]);
  }
});

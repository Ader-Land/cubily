/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { puzzles } from '../src/puzzles';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );

test('küpe özel kod yalnızca küpün paketindedir', () => {
  const shared = ['engine', 'player', 'render', 'screens', 'storage', 'ui', 'navigation'];
  for (const file of shared.flatMap(dir => files(join(__dirname, '../src', dir)))) {
    const code = readFileSync(file, 'utf8');
    for (const { id } of puzzles) {
      expect([file, code.includes(id)]).toEqual([file, false]);
    }
  }
});

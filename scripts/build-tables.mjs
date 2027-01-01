// Hızlı çözücülerin gömülü tablolarını üretir: npm run build:tables
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Kaynak dosyalar uzantısız import kullanır, Node için .ts ekliyoruz.
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith('.') && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});

for (const puzzle of ['cube3', 'cube4']) {
  const folder = `../src/puzzles/${puzzle}/fast`;
  const { buildPackedTables } = await import(`${folder}/buildTables.ts`);
  const tables = buildPackedTables();
  writeFileSync(new URL(`${folder}/tables.json`, import.meta.url), `${JSON.stringify(tables, null, 1)}\n`);
  for (const [name, text] of Object.entries(tables)) {
    console.log(puzzle, name.padEnd(12), `${Math.round(text.length / 1024)} KB`);
  }
}

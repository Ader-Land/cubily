// 3x3 hızlı çözücünün tablolarını üretir: npm run build:tables
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Kaynak dosyalar uzantısız import kullanır, Node için .ts ekliyoruz.
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith('.') && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});

const { buildPackedTables } = await import('../src/puzzles/cube3/fast/buildTables.ts');
const tables = buildPackedTables();
const target = new URL('../src/puzzles/cube3/fast/tables.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(tables, null, 1)}\n`);
for (const [name, text] of Object.entries(tables)) {
  console.log(name.padEnd(12), `${Math.round(text.length / 1024)} KB`);
}

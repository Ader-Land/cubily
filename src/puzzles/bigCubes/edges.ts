/* eslint-disable no-bitwise */
import { parseAlgorithm } from '../../engine/notation';
import type { State } from '../../engine/types';
import type { TeachingRun } from '../shared/teachingRun';
import type { BigCube } from './cube';

const EDGES = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL'];
const OUTER = ['U', 'R', 'F', 'D', 'L', 'B'];
const SPINS = ['', '2', "'"];

/** Kenar parçalarını birleştiren hamleler; `@` iç katmanı, `@'` geri dönüşünü gösterir. */
const SHAPES = {
  /** Sağ öndeki kenarı, yeni parçası takılınca üste çıkarır; yerine üstten başka kenar iner. */
  edgeOut: ["@ R U R' @'", "@ R U' R' @'", "@ R U2 R' @'"],
  /** Sağ öndeki kenarı, yeni parçası takılınca yerinde ters çevirir. */
  edgeFlip: ["@ R F' U R' F @'"],
  /** Üç parçayı aralarında dolaştırır, başka hiçbir şeyi değiştirmez. */
  edgeCycle: [
    "@ R U R' @' R U' R'",
    "@ R U' R' @' R U R'",
    "@ R U2 R' @' R U2 R'",
    "R U R' @ R U' R' @'",
    "R U' R' @ R U R' @'",
    "R U2 R' @ R U2 R' @'",
    "@ R F' U R' F @' F' R U' F R'",
  ],
} as const;

/**
 * Üst öndeki kenarın iki yarımının yerini, `levels` katmanlarında değiştirir: 1 dıştaki, 2
 * içteki, 3 ikisi birden.
 */
export const wingSwap = (levels: number): string => {
  const turned = (face: string) => [`${face}w`, `3${face}`, `3${face}w`][levels - 1];
  return "R' U2 L F2 L' F2 R2 U2 R U2 R' U2 F2 R2 F2".replace(/[RL]/g, turned);
};

interface EdgeMove {
  text: string;
  moves: readonly string[];
  source: readonly number[];
  /** `source`, yalnızca kenar parçaları için; bkz. `placesOf`. */
  places: Uint8Array;
  /** Parçaları değişen kenarlar: hamleden önceki ve sonraki yerleri. */
  before: readonly number[];
  after: readonly number[];
}

/** Her kenarın parçalarını birleştiren aşama. Merkezler bozulmaz. */
export function createEdgeStage(cube: BigCube) {
  const { core, slotStickers, depth, fixedCenters, n } = cube;
  const labels = core.solved.map((_, i) => i);
  const pieceOf = core.geometry.stickers.map(s => s.piece);
  /** Her kenar yerinin parçaları sırayla; her parçanın iki çıkartması da aynı yüz sırasındadır. */
  const edges = EDGES.map(slot => {
    const own = slotStickers(slot);
    const first = own.slice(0, n - 2);
    return first.map((a): [number, number] => [
      a,
      own.find(b => b !== a && pieceOf[b] === pieceOf[a])!,
    ]);
  });
  const innermost = cube.wingLevels[depth - 2];
  /**
   * Kenarın öbür parçalarının eşleneceği parça: tek sayılı küpte ortadaki, çift sayılıda en
   * içteki iki yarımdan belli biri (renk sırası küçükten büyüğe olan).
   */
  const anchors = edges.map(edge =>
    fixedCenters
      ? [{ at: (n - 3) / 2, a: 0, b: 0 }]
      : edge.flatMap(([a], at) => {
          const wing = innermost.find(w => w.includes(a));
          return wing ? [{ at, a: wing[0], b: wing[1] }] : [];
        }),
  );

  /** `edge` yerinde, eşlenecek parçasıyla aynı renkleri taşıyan parçaların sırası. */
  function matchedAt(edge: number, color: (sticker: number) => number): number[] {
    const pieces = edges[edge];
    const found: number[] = [];
    for (const anchor of anchors[edge]) {
      if (!fixedCenters && color(anchor.a) > color(anchor.b)) {
        continue;
      }
      const a = color(pieces[anchor.at][0]);
      const b = color(pieces[anchor.at][1]);
      for (let i = 0; i < pieces.length; i++) {
        if (i !== anchor.at && color(pieces[i][0]) === a && color(pieces[i][1]) === b) {
          found.push(i);
        }
      }
    }
    return found;
  }
  const total = EDGES.length * (n - 3);
  const score = (state: State) =>
    edges.reduce((sum, _, e) => sum + matchedAt(e, s => state[s]).length, 0);

  /**
   * Kenar parçalarının yerleri `kenar * (n - 2) + sıra` olarak numaralanır. Dizide her yere gelen
   * parçanın eski yerinin iki katı durur; parça ters geliyorsa bir fazlası.
   */
  const pieces = edges.flat();
  const codeAt = new Map(pieces.flatMap(([a, b], p) => [[a, 2 * p] as const, [b, 2 * p + 1]]));
  const placesOf = (source: readonly number[]) =>
    Uint8Array.from(pieces, ([a]) => codeAt.get(source[a])!);
  const anchorPlaces = anchors.map((list, e) =>
    list.map(({ at, a }) => ({
      place: e * (n - 2) + at,
      flipped: !fixedCenters && edges[e][at][0] !== a ? 1 : 0,
    })),
  );

  /** `matchedAt` listesinin uzunluğu; `colors[2 * yer + ters]` parçanın iki rengidir. */
  function countMatched(
    edge: number,
    colors: Uint8Array,
    from: Uint8Array,
    after?: Uint8Array,
  ): number {
    const first = edge * (n - 2);
    let count = 0;
    for (const { place, flipped } of anchorPlaces[edge]) {
      const anchor = after ? from[after[place] >> 1] ^ (after[place] & 1) : from[place];
      const wanted = colors[anchor];
      const order = colors[anchor ^ flipped];
      if (!fixedCenters && Math.floor(order / 6) > order % 6) {
        continue;
      }
      for (let p = first; p < first + n - 2; p++) {
        const at = after ? from[after[p] >> 1] ^ (after[p] & 1) : from[p];
        if (p !== place && colors[at] === wanted) {
          count++;
        }
      }
    }
    return count;
  }

  const edgeMove = (text: string, algorithm: string): EdgeMove => {
    const moves = parseAlgorithm(algorithm);
    const source = core.apply(labels, moves);
    const placeOf = (s: number) => edges.findIndex(e => e.some(p => p.includes(s)));
    const after = edges.flatMap((edge, e) => {
      const from = edge.map(([a]) => placeOf(source[a]));
      // Kenar bütün olarak taşındıysa parçaları hâlâ bir aradadır.
      const steps = edge.map(([a], i) => (i > 0 ? Math.abs(source[a] - source[edge[i - 1][0]]) : 0));
      const whole = from.every(p => p === from[0]) && steps.slice(1).every(s => s === 1 || s === n);
      return whole ? [] : [e];
    });
    const before = [...new Set(after.flatMap(e => edges[e].map(([a]) => placeOf(source[a]))))];
    return { text, moves, source, places: placesOf(source), before, after };
  };

  const layers = ['Dw'];
  for (let d = 3; d <= depth; d++) {
    layers.push(`${d}D`, `${d}Dw`);
  }
  const once = <T>(build: () => T) => {
    let value: T | undefined;
    return () => (value ??= build());
  };
  const shaped = (text: keyof typeof SHAPES) =>
    SHAPES[text].flatMap(shape =>
      layers.map(layer => edgeMove(text, shape.replace(/@/g, layer))),
    );

  /** Parça ile eşleneceği parçanın yerleri; `turned`: biri öbürüne göre ters mi. */
  const pairKey = (piece: number, anchor: number, turned: number) =>
    (piece * pieces.length + anchor) * 2 + turned;
  /** Hamleler ve `makers[pairKey]`: o iki yerdeki parçaları yan yana getirenlerin sıraları. */
  function withMakers(list: readonly EdgeMove[]) {
    const makers: (number[] | undefined)[] = [];
    list.forEach(({ places, after }, m) => {
      for (const e of after) {
        for (const { place } of anchorPlaces[e]) {
          for (let p = e * (n - 2); p < (e + 1) * (n - 2); p++) {
            if (p !== place) {
              const [a, b] = [places[p], places[place]];
              (makers[pairKey(a >> 1, b >> 1, (a ^ b) & 1)] ??= []).push(m);
            }
          }
        }
      }
    });
    return { list, makers };
  }
  const moves = once(() =>
    withMakers([...shaped('edgeOut'), ...shaped('edgeFlip'), ...shaped('edgeCycle')]),
  );
  const swaps = once(() =>
    withMakers(
      Array.from({ length: depth - 1 }, (_, i) => edgeMove('edgeSwap', wingSwap(i + 1))),
    ),
  );

  /** Eşinden ayrı duran parçalar: kendi yeri, eşleneceği parçanın yeri ve ters durup durmadığı. */
  function separated(colors: Uint8Array) {
    const found: { piece: number; anchor: number; turned: number }[] = [];
    anchorPlaces.forEach((list, e) => {
      for (const { place: anchor, flipped } of list) {
        const order = colors[2 * anchor + flipped];
        if (!fixedCenters && Math.floor(order / 6) > order % 6) {
          continue;
        }
        const wanted = colors[2 * anchor];
        for (let at = 0; at < colors.length; at++) {
          const piece = at >> 1;
          const together = (at & 1) === 0 && Math.floor(piece / (n - 2)) === e;
          if (colors[at] === wanted && piece !== anchor && !together) {
            found.push({ piece, anchor, turned: at & 1 });
          }
        }
      }
    });
    return found;
  }

  /** Dış yüzleri çevirmek hazır kenarları ayırmaz; hazırlıklar yalnızca onlardan oluşur. */
  interface Setup {
    moves: readonly string[];
    /** Her yere gelen parça (bkz. `placesOf`) ve her parçanın gittiği yer, aynı yazılışta. */
    places: Uint8Array;
    goes: Uint8Array;
    last: number;
  }
  const turns = OUTER.flatMap((name, family) =>
    SPINS.map(spin => ({
      token: name + spin,
      family,
      places: placesOf(core.turn(name + spin).source),
    })),
  );
  const longer = (setups: readonly Setup[]): Setup[] =>
    setups.flatMap(setup =>
      turns
        .filter(t => t.family % 3 !== setup.last % 3 || t.family > setup.last)
        .map(t => {
          const places = new Uint8Array(pieces.length);
          const goes = new Uint8Array(pieces.length);
          for (let p = 0; p < places.length; p++) {
            const from = setup.places[t.places[p] >> 1] ^ (t.places[p] & 1);
            places[p] = from;
            goes[from >> 1] = 2 * p + (from & 1);
          }
          return { moves: [...setup.moves, t.token], places, goes, last: t.family };
        }),
    );
  const still = placesOf(labels);
  const none: Setup = { moves: [], places: still, goes: still, last: -4 };
  const near = once(() => {
    const one = longer([none]);
    return [none, ...one, ...longer(one)];
  });

  interface Found {
    move: EdgeMove;
    prepare: readonly string[];
    gain: number;
    cost: number;
  }

  /** Parçaların renkleri ve eşinden ayrı duranlar. */
  function piecesIn(state: State) {
    const colors = Uint8Array.from(
      pieces.flatMap(([a, b]) => [state[a] * 6 + state[b], state[b] * 6 + state[a]]),
    );
    return { colors, apart: separated(colors) };
  }

  /** Hazırlıktan sonra yapılan hamlenin eşlediği parça sayısı; ayırdıkları düşülür. */
  function gainOf(colors: Uint8Array, { places }: Setup, move: EdgeMove): number {
    let gain = 0;
    for (const e of move.before) {
      gain -= countMatched(e, colors, places);
    }
    for (const e of move.after) {
      gain += countMatched(e, colors, places, move.places);
    }
    return gain;
  }

  /** Parça başına en az hamle isteyen hazırlık ve hamle. */
  function bestMove(
    { colors, apart }: ReturnType<typeof piecesIn>,
    setups: readonly Setup[],
    { list, makers }: ReturnType<typeof withMakers>,
  ): Found | undefined {
    let best: Found | undefined;
    for (const setup of setups) {
      const useful = new Set<number>();
      for (const { piece, anchor, turned } of apart) {
        const [a, b] = [setup.goes[piece], setup.goes[anchor]];
        makers[pairKey(a >> 1, b >> 1, turned ^ ((a ^ b) & 1))]?.forEach(m => useful.add(m));
      }
      for (const m of useful) {
        const move = list[m];
        const cost = setup.moves.length + move.moves.length;
        const gain = gainOf(colors, setup, move);
        if (gain > 0 && (!best || cost / gain < best.cost)) {
          best = { move, prepare: setup.moves, gain, cost: cost / gain };
        }
      }
    }
    return best;
  }

  /** Katmanın, eşlenecek parçası bulunan ama kendisi yanlış olan yerleri. */
  function missingAt(state: State, level: number) {
    const slots = [level, n - 3 - level];
    return edges.flatMap((edge, e) => {
      const matched = matchedAt(e, s => state[s]);
      const anchor = anchors[e].find(({ a, b }) => fixedCenters || state[a] < state[b]);
      const wrong = slots.filter(i => !matched.includes(i) && i !== anchor?.at);
      return wrong.map(i => ({
        e,
        i,
        wanted: anchor && edge[anchor.at].map(s => state[s]),
      }));
    });
  }

  /**
   * Yakında birleşecek parça kalmadıysa bakılacak en çok üç kenar: eksik bir yer, oraya ait
   * parça ve bir başka yanlış parça. Üçü aralarında dolaşınca en az biri yerini bulur. Yanlış
   * yalnızca iki parça varsa bu olmaz; önce ikisi aynı kenara toplanır (`gather`).
   */
  function lastPieces(state: State) {
    for (let level = depth - 2; level >= 0; level--) {
      const missing = missingAt(state, level);
      const empty = missing.find(({ wanted }) => wanted);
      if (empty) {
        const key = [...empty.wanted!].sort().join();
        const own = missing.find(
          ({ e, i }) => e !== empty.e && edges[e][i].map(s => state[s]).sort().join() === key,
        );
        const used = [empty.e, ...(own ? [own.e] : [])];
        const other = missing.find(({ e }) => !used.includes(e));
        return {
          places: [...used, ...(other ? [other.e] : [])],
          gather: missing.length === 2,
        };
      }
    }
    throw new Error('Eksik kenar yok');
  }

  /** `places` kenarlarını, `test` geçene kadar kısadan uzuna bütün yerlere taşır. */
  function reach<T>(
    places: readonly number[],
    test: (setup: Setup) => T | undefined,
  ): T | undefined {
    const seen = new Set<string>();
    let frontier = [none];
    while (frontier.length > 0) {
      const fresh = frontier.filter(({ goes }) => {
        const key = places.map(e => goes[e * (n - 2)]).join();
        return !seen.has(key) && seen.add(key);
      });
      for (const setup of fresh) {
        const found = test(setup);
        if (found) {
          return found;
        }
      }
      frontier = longer(fresh);
    }
    return undefined;
  }

  /** Karşılıklı iki parçası da yanlış olan, yani `wingSwap` ile düzelecek bir kenar var mı? */
  const hasSwappedPair = (state: State) =>
    cube.wingLevels.some((_, level) => {
      const missing = missingAt(state, level).filter(({ wanted }) => wanted);
      return missing.some(({ e }, k) => missing[k + 1]?.e === e);
    });

  function lastMove(state: State): Found | undefined {
    const last = lastPieces(state);
    const now = piecesIn(state);
    return reach(last.places, (setup): Found | undefined => {
      if (!last.gather) {
        return bestMove(now, [setup], moves());
      }
      const move = moves().list.find(
        option =>
          option.text === 'edgeCycle' &&
          gainOf(now.colors, setup, option) === 0 &&
          hasSwappedPair(core.apply(state, [...setup.moves, ...option.moves])),
      );
      return move && { move, prepare: setup.moves, gain: 0, cost: 0 };
    });
  }

  return (run: TeachingRun): void => {
    run.repeat(
      s => score(s) === total,
      () => {
        const { state } = run;
        const now = piecesIn(state);
        const best =
          bestMove(now, near(), moves()) ??
          bestMove(now, near(), swaps()) ??
          lastMove(state);
        if (!best) {
          throw new Error('Kenarlar eşlenemedi');
        }
        const { move, prepare, gain } = best;
        const ready = run.after(prepare);
        // Birleşecek parçaların hamleden önceki yerleri işaretlenir.
        const focus = move.after.flatMap(e => {
          const color = (s: number) => ready[move.source[s]];
          const matched = matchedAt(e, color);
          const fresh = matched.length > 0 ? [...matched, ...anchors[e].map(a => a.at)] : [];
          return fresh.flatMap(i => edges[e][i].map(s => move.source[s]));
        });
        const text = gain > 0 ? move.text : 'edgeGather';
        run.step('edgePairs', text, prepare, move.moves.join(' '), focus, { count: gain });
      },
    );
  };
}

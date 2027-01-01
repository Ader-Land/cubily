import { turnToken } from '../../../engine/notation';
import type { State } from '../../../engine/types';
import type { BigCube } from '../cube';

const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
/** Her eksende: dilimin iki ucundaki yüzler ve çevresindeki dört yüz, dönüş sırasıyla. */
const AXES = [
  { ends: ['U', 'D'], around: ['F', 'R', 'B', 'L'] },
  { ends: ['R', 'L'], around: ['U', 'F', 'D', 'B'] },
  { ends: ['F', 'B'], around: ['U', 'R', 'D', 'L'] },
];
const AMOUNTS = [1, 2, 3];

/** Açık bir dilimde yapılan iş: dilim açılır, dış yüzler çevrilir, dilim geri kapanır. */
interface Work {
  /** Açılan dilimin `slices` içindeki sırası. */
  slice: number;
  tokens: readonly string[];
  /** Kapanmış küpte her yere hangi yerdeki parçanın geldiği. */
  source: Uint8Array;
  /** Bozulan eşleşmelerin `joints` içindeki sıraları. */
  before: Uint8Array;
}

interface Node {
  parent?: Node;
  /** Açık duran dilim; yoksa -1. */
  slice: number;
  tokens: readonly string[];
  length: number;
  pieces: Uint8Array;
  score: number;
}

export interface EdgeLimits {
  /** Her uzunlukta elde tutulan en iyi durum sayısı. */
  width: number;
}

/** Bir düğümden denenebilen işlerin sayısından büyük; 7x7'de 6000 kadardır. */
const PER_NODE = 20000;
/** Bu kadar hamle boyunca hiç ilerlenmezse arama takılmıştır. */
const STUCK = 20;
/** Kabul edilmeyen bir sonuçtan sonra daha kaç hamle boyunca aranacağı. */
const PATIENCE = 6;

/**
 * Kenar parçalarını eşler. Yerler `katman * 24 + yer` olarak numaralanır; aynı kenar yarısının
 * parçaları her katmanda aynı numaradadır ve eş parçalar aynı değeri taşır. Son katman, tek
 * sayılı küpte ortadaki parça, çift sayılıda en içteki yarımların öbür eşidir.
 */
export function createEdgeSearch(cube: BigCube) {
  const { core, depth, fixedCenters, wingLevels, n } = cube;
  const faceOf = (s: number) => Math.floor(s / (n * n));
  const keyOf = ([a, b]: readonly [number, number]) => faceOf(a) * 6 + faceOf(b);
  const order = wingLevels[0].map(keyOf);
  const levels = wingLevels.map(level =>
    order.map(key => level.find(w => keyOf(w) === key)!),
  );
  const inner = levels[levels.length - 1];
  const partner = order.map(key => order.indexOf((key % 6) * 6 + Math.floor(key / 6)));
  /** Ortadaki parçalar, yanlarındaki yarımın yüz sırasıyla. */
  const half = (n - 1) / 2;
  const middles = inner.map((wing): readonly [number, number] => {
    const middle = (s: number) => {
      const [row, col] = [Math.floor((s % (n * n)) / n), s % n];
      const onSide = row === 0 || row === n - 1;
      return s + (onSide ? half - col : (half - row) * n);
    };
    return [middle(wing[0]), middle(wing[1])];
  });
  const places = [...levels.flat(), ...(fixedCenters ? middles : partner.map(p => inner[p]))];
  const size = places.length;
  const reference = size - 24;
  /** Çift sayılı küpte en içteki eşleşme iki yönden de sayılır. */
  const joints = Array.from({ length: reference }, (_, i) => [i, reference + (i % 24)] as const);

  const colorId = new Map(order.map((key, i) => [key, i]));
  const read = (state: State): Uint8Array =>
    Uint8Array.from(places, ([a, b], i) => {
      const id = colorId.get(state[a] * 6 + state[b])!;
      return !fixedCenters && i >= reference ? partner[id] : id;
    });

  const indexOf = new Map(places.map(([a], i) => [i >= reference && !fixedCenters ? -i : a, i]));
  const at = places.map((_, i) => i);
  const effects = new Map<string, Uint8Array>();
  function effectOf(token: string): Uint8Array {
    let effect = effects.get(token);
    if (!effect) {
      const { source } = core.turn(token);
      effect = Uint8Array.from(at, i => {
        if (fixedCenters && i >= reference) {
          const [a, b] = places[i];
          return reference + middles.findIndex(([p, q]) => p === source[a] && q === source[b]);
        }
        const wing = i >= reference ? i - 24 - (i % 24) + partner[i % 24] : i;
        const from = indexOf.get(source[places[wing][0]])!;
        return i >= reference ? reference + partner[from % 24] : from;
      });
      effects.set(token, effect);
    }
    return effect;
  }
  const sourceOf = (tokens: readonly string[]): Uint8Array =>
    tokens.reduce<Uint8Array>((sum, token) => {
      const effect = effectOf(token);
      return Uint8Array.from(at, i => sum[effect[i]]);
    }, Uint8Array.from(at));

  /** Dilimler: `name` katmanının `amount` dönüşü. */
  const slices = AXES.flatMap(({ ends, around }, axis) =>
    ends.flatMap(end => {
      const names = [`${end}w`];
      for (let d = 3; d <= depth; d++) {
        names.push(`${d}${end}`, `${d}${end}w`);
      }
      return names.flatMap(name =>
        AMOUNTS.map(amount => ({
          name,
          axis,
          around,
          ends,
          open: turnToken(name, amount, 4),
          close: turnToken(name, 4 - amount, 4),
          amount,
        })),
      );
    }),
  );
  interface Tables {
    works: Work[];
    /** `makers[yer * 24 + eş yeri]`: bu iki yerdeki parçaları yan yana getiren işler. */
    makers: number[][];
    outer: { token: string; axis: number; source: Uint8Array }[];
  }
  let tables: Tables | undefined;
  function* build(): Generator<void, Tables> {
    const turn = (face: string, amount: number) => turnToken(face, amount, 4);
    const join = (a: Uint8Array, b: Uint8Array) => b.map(from => a[from]);
    const works: Work[] = [];
    const makers = Array.from({ length: reference * 24 }, (): number[] => []);
    /** Eksendeki bütün dilimlerde denenen dış yüz hamleleri. */
    const shapes = AXES.map(({ ends, around }) =>
      around.flatMap((face, i) =>
        ends.flatMap(end =>
          [1, 3].flatMap(way => {
            const [go, back] = [turn(face, way), turn(face, 4 - way)];
            // Yandaki yüzle birlikte, dilimdeki kenarı yerinde ters çevirir.
            const next = around[(i + way) % 4];
            return [
              ...AMOUNTS.map(k => [go, turn(end, k), back]),
              ...[1, 3].flatMap(spin =>
                [1, 3].map(k => [go, turn(next, k), turn(end, spin), back, turn(next, 4 - k)]),
              ),
            ];
          }),
        ),
      ).map(tokens => ({ tokens, source: sourceOf(tokens) })),
    );
    for (let slice = 0; slice < slices.length; slice++) {
      const { axis, open, close } = slices[slice];
      for (const { tokens, source: inside } of shapes[axis]) {
        const source = join(join(effectOf(open), inside), effectOf(close));
        const made: number[] = [];
        const kept = new Set<number>();
        for (let i = 0; i < reference; i++) {
          const a = source[i];
          const b = source[reference + (i % 24)] - reference;
          if (a % 24 === b) {
            kept.add(a);
          } else {
            made.push(a * 24 + b);
          }
        }
        if (made.length > 0) {
          const before = Uint8Array.from(at.slice(0, reference).filter(i => !kept.has(i)));
          const work = works.push({ slice, tokens, source, before }) - 1;
          made.forEach(pair => makers[pair].push(work));
        }
        yield;
      }
    }
    const outer = FACES.flatMap((face, f) =>
      AMOUNTS.map(amount => {
        const token = turn(face, amount);
        return { token, axis: f % 3, source: sourceOf([token]) };
      }),
    );
    return { works, makers, outer };
  }
  /** Tablolar; bir kez kurulur. */
  function* prepare(): Generator<void, Tables> {
    return (tables ??= yield* build());
  }

  const scoreOf = (pieces: Uint8Array) =>
    joints.reduce((sum, [a, b]) => sum + (pieces[a] === pieces[b] ? 1 : 0), 0);

  /** Dilimi açmanın ya da açık olandan ona geçmenin bedeli; kapanışı baştan sayılır. */
  const switching = [...slices, undefined].map(from =>
    slices.map(to => (!from ? 2 : from === to ? 0 : from.name === to.name ? 1 : 2)),
  );

  /**
   * `accept`: bütün kenarlar eşlenince, varılan durum kabul ediliyor mu? Edilen bir durum kısa
   * sürede çıkmazsa ilk bulunan verilir; düzeltmesi çağırana kalır.
   */
  function* search(
    state: State,
    { width }: EdgeLimits,
    accept: (tokens: readonly string[]) => boolean,
  ): Generator<void, string[]> {
    yield* prepare();
    const pieces = read(state);
    const first = { slice: -1, tokens: [], length: 0, pieces, score: scoreOf(pieces) };
    return yield* searchFrom(first, width, accept);
  }

  function* searchFrom(
    first: Node,
    width: number,
    accept: (tokens: readonly string[]) => boolean,
  ): Generator<void, string[]> {
    const { works, makers, outer } = tables!;
    const total = joints.length;
    const nodes: Node[] = [];
    const waiting: number[][][] = [];
    const seen = new Set<string>();
    let fallback: string[] | undefined;
    /** Sırayla: her kimliğin eş yeri, yerinde eşleşmiş parçalar, işlerin kurduğu eş sayısı. */
    const mateOf = new Uint8Array(24);
    const matched = new Uint8Array(reference);
    const made = new Uint8Array(works.length);
    const push = (length: number, score: number, packed: number) => {
      ((waiting[length] ??= [])[score] ??= []).push(packed);
    };
    let best = first;
    for (let { length } = first; ; length++) {
      const level: Node[] = length === first.length ? [first] : [];
      const byScore = waiting[length] ?? [];
      for (let score = total; score >= 0 && level.length < width; score--) {
        for (const packed of byScore[score] ?? []) {
          if (level.length >= width) {
            break;
          }
          const parent = nodes[Math.floor(packed / PER_NODE)];
          const w = packed % PER_NODE;
          const work = works[w];
          const turn = outer[w - works.length];
          const source = work ? work.source : turn.source;
          const next = source.map(from => parent.pieces[from]);
          const stays = parent.slice >= 0 && turn?.axis === slices[parent.slice].axis;
          const slice = work ? work.slice : stays ? parent.slice : -1;
          const key = `${slice},${next.join()}`;
          if (!seen.has(key)) {
            seen.add(key);
            const tokens = work ? work.tokens : [turn.token];
            level.push({ parent, slice, tokens, length, pieces: next, score });
          }
        }
      }
      delete waiting[length];
      const done = level.filter(node => node.score === total).map(node => tokensTo(node));
      const goal = done.find(accept);
      fallback ??= done[0];
      if (goal || (fallback && length >= fallback.length + PATIENCE)) {
        return goal ?? fallback;
      }
      best = level.reduce((a, b) => (b.score > a.score ? b : a), best);
      // İlerleme durduysa daha geniş bir aramayla en iyi durumdan sürdürülür.
      if (length > best.length + STUCK && !fallback) {
        return yield* searchFrom(best, width * 2, accept);
      }
      for (const node of level) {
        expand(node, nodes.push(node) - 1);
        yield;
      }
    }

    function expand({ pieces: now, slice, score, length }: Node, node: number) {
      const cost = switching[slice < 0 ? slices.length : slice];
      for (let i = reference; i < size; i++) {
        mateOf[now[i]] = i - reference;
      }
      for (let i = 0; i < reference; i++) {
        matched[i] = now[i] === now[reference + (i % 24)] ? 1 : 0;
      }
      // Yalnızca en az bir yeni eş kuran işlere bakılır.
      const found: number[] = [];
      for (let i = 0; i < reference; i++) {
        if (matched[i] === 0) {
          const list = makers[i * 24 + mateOf[now[i]]];
          for (let k = 0; k < list.length; k++) {
            if (made[list[k]]++ === 0) {
              found.push(list[k]);
            }
          }
        }
      }
      for (let f = 0; f < found.length; f++) {
        const w = found[f];
        const { before, tokens, slice: to } = works[w];
        let next = score + made[w];
        made[w] = 0;
        for (let i = 0; i < before.length; i++) {
          next -= matched[before[i]];
        }
        if (next >= score) {
          push(length + cost[to] + tokens.length, next, node * PER_NODE + w);
        }
      }
      for (let t = 0; t < outer.length; t++) {
        push(length + 1, score, node * PER_NODE + works.length + t);
      }
    }
  }

  /** Dilimlerin açılıp kapanışlarıyla birlikte, `node` durumuna götüren hamleler. */
  function tokensTo(node: Node): string[] {
    const path: Node[] = [];
    for (let step: Node | undefined = node; step; step = step.parent) {
      path.unshift(step);
    }
    const tokens: string[] = [];
    let open = -1;
    const change = (to: number) => {
      if (open === to) {
        return;
      }
      const [from, next] = [slices[open], slices[to]];
      if (from && next && from.name === next.name) {
        tokens.push(turnToken(next.name, (next.amount - from.amount + 4) % 4, 4));
      } else {
        tokens.push(...(from ? [from.close] : []), ...(next ? [next.open] : []));
      }
      open = to;
    };
    for (const step of path) {
      change(step.slice);
      tokens.push(...step.tokens);
    }
    change(-1);
    return tokens;
  }

  return { search, prepare, read, scoreOf, total: joints.length };
}

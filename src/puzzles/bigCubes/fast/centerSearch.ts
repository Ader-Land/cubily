/* eslint-disable no-bitwise */
import { turnToken } from '../../../engine/notation';
import type { BigCube } from '../cube';

/**
 * Bir yörüngenin 24 merkezi, yüz yüz dörder bit, tek maskede tutulur (U R F D L B). Merkezler üç
 * aşamada toplanır:
 *
 * 1. Bir renk çiftinin 8 merkezi üst ve alt yüze gelir.
 * 2. Kalan iki çift kendi karşılıklı yüzlerine ayrılır.
 * 3. Her yüz tek renk olur.
 */
const GOALS = [0x00f00f, 0x0f00f0, 0x000fff] as const;

/** Maskenin gideceği yer, bayt bayt: `mover[bayt * 256 + değer]`. */
function maskMover(to: readonly number[]): Int32Array {
  const table = new Int32Array(768);
  for (let byte = 0; byte < 3; byte++) {
    for (let value = 1; value < 256; value++) {
      const rest = value & (value - 1);
      const place = 31 - Math.clz32(value ^ rest);
      table[byte * 256 + value] = table[byte * 256 + rest] | (1 << to[byte * 8 + place]);
    }
  }
  return table;
}

const moveMask = (mover: Int32Array, mask: number): number =>
  mover[mask & 255] | mover[256 + ((mask >> 8) & 255)] | mover[512 + (mask >> 16)];

/** Her baytın hedefe (`goal`) kaç parça getirdiği; puan, maske hesaplanmadan toplanır. */
function fillGains(gains: Uint8Array, base: number, to: readonly number[], goal: number): void {
  for (let byte = 0; byte < 3; byte++) {
    const from = base + byte * 256;
    for (let place = 0; place < 8; place++) {
      const step = 1 << place;
      const gain = (goal >> to[byte * 8 + place]) & 1;
      for (let value = 0; value < step; value++) {
        gains[from + step + value] = gains[from + value] + gain;
      }
    }
  }
}

const countBits = (mask: number) => {
  let count = 0;
  for (let rest = mask; rest !== 0; rest &= rest - 1) {
    count++;
  }
  return count;
};

/** Hamlenin `places` içindeki parçaları nereye götürdüğü. */
function destinations({ core }: BigCube, token: string, places: readonly number[]): number[] {
  const { source } = core.turn(token);
  const to = Array<number>(places.length);
  places.forEach((place, target) => {
    to[places.indexOf(source[place])] = target;
  });
  return to;
}

/** Aramada varılan bir durum. */
export interface Node {
  parent?: Node;
  /** Önceki durumdan buraya getiren hamleler. */
  tokens: readonly string[];
  /** Buraya kadarki hamle sayısı. */
  length: number;
  /** Hangi başlangıç duruşundan gelindiği. */
  start: number;
  /** Her yörüngenin, sıradaki aşamanın renklerini gösteren maskesi. */
  masks: readonly number[];
  /** Yarımları tek sayıda yer değiştirmiş katmanlar; merkezlerin sonunda hiçbiri kalmamalıdır. */
  parity: number;
}

interface Turn {
  name: string;
  token: string;
  back: string;
  axis: number;
  /** İç katmanlara dokunmayan hamle. */
  outer: boolean;
  half: boolean;
  /** Tek bir iç katman; üçlü döngüler bunlarla kurulur. */
  single: boolean;
  /** Tam orta katman; tek başına çevrilirse sabit merkezler kayar. */
  middle: boolean;
  /** Yarımların teklik-çiftliğini değiştirdiği katmanlar. */
  parity: number;
}

/** Hamleler: dış yüzler, geniş hamleler, tek iç katmanlar ve varsa tam orta katmanlar. */
function turnsOf({ depth, fixedCenters }: BigCube): Turn[] {
  const base = { outer: false, single: true, middle: false, parity: 0 };
  const names = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap((face, i) => [
    { ...base, name: face, axis: i % 3, outer: true },
    { ...base, name: `${face}w`, axis: i % 3, parity: 1 },
    ...Array.from({ length: depth - 2 }, (_, k) => k + 3).flatMap(d => [
      { ...base, name: `${d}${face}`, axis: i % 3, parity: 1 << (d - 2) },
      { ...base, name: `${d}${face}w`, axis: i % 3, single: false, parity: (1 << (d - 1)) - 1 },
    ]),
  ]);
  const middle = ['E', 'M', 'S'].map((name, axis) => ({ ...base, name, axis, middle: true }));
  return [...names, ...(fixedCenters ? middle : [])].flatMap(({ name, parity, ...rest }) =>
    [1, 2, 3].map(amount => ({
      ...rest,
      name,
      token: turnToken(name, amount, 4),
      back: turnToken(name, 4 - amount, 4),
      half: amount === 2,
      parity: amount === 2 ? 0 : parity,
    })),
  );
}

/** Aşamayı bozmayan iç katman hamleleri: 2. aşamada yatay katmanlar, 3. aşamada yalnızca yarım turlar. */
const allowedIn = (stage: number, { axis, outer, half }: Turn) =>
  outer || half || stage === 0 || (stage === 1 && axis === 0);

/** Kalıp: bir ya da birkaç hamle; `tail` olanlar uzundur, yalnızca sona az parça kalınca denenir. */
interface Block {
  tokens: readonly string[];
  tail: boolean;
  parity: number;
  /** Kalıbın geçerli olduğu son aşama. */
  until: number;
}

function blocksOf(turns: readonly Turn[]): Block[] {
  const outer = turns.filter(t => t.outer);
  const inner = turns.filter(t => !t.outer);
  const lastStage = (...own: Turn[]) =>
    [2, 1, 0].find(stage => own.every(t => allowedIn(stage, t)))!;
  const blocks: Block[] = turns
    .filter(t => !t.middle)
    .map(t => ({ tokens: [t.token], tail: false, parity: t.parity, until: lastStage(t) }));
  // Geri alınan katman yarımların dengesini değiştirmez.
  for (const a of inner) {
    for (const x of outer.filter(t => t.axis !== a.axis)) {
      const tokens = [a.token, x.token, a.back];
      blocks.push({ tokens, tail: false, parity: 0, until: lastStage(a) });
    }
  }
  const single = inner.filter(t => t.single);
  for (const a of single) {
    for (const b of single.filter(t => t.axis === a.axis && t.name !== a.name)) {
      for (const x of outer.filter(t => t.axis !== a.axis && !t.half)) {
        const tokens = [a.token, x.token, b.token, x.back, a.back, x.token, b.back];
        blocks.push({ tokens, tail: true, parity: 0, until: lastStage(a, b) });
      }
    }
  }
  return blocks;
}

export interface CenterLimits {
  /** Her uzunlukta elde tutulan en iyi durum sayısı. */
  width: number;
  /** Sıralama için ayrıntılı bakılan durum sayısı, `width` katı. */
  looks: number;
  /** Yan yana duran iki eş parçanın, yerindeki bir parçaya göre değeri. */
  touching: number;
  /** Dengesi tek kalmış bir katmanın, yerinde olmayan kaç parçaya denk sayıldığı. */
  oddCost: number;
}

/** Bir düğümden denenebilen kalıpların sayısından büyük; 7x7'de 5100 kadardır. */
const PER_NODE = 1 << 13;
/** Uzun kalıplar en çok bu kadar parça eksikken, yalnızca en iyi durumda denenir. */
const TAIL_MISSING = 16;
/** Bu kadar hamle boyunca hiç ilerlenmezse arama takılmıştır. */
const STUCK = 20;
/** Dengesi tek kalan bir bitişten sonra daha kaç hamle boyunca aranacağı. */
const PATIENCE = 9;
/** Kalıpların uzunlukları; sırası uzunluğun kendisidir, olmayanlar 0. */
const BLOCK_LENGTHS = [0, 1, 0, 3, 0, 0, 0, 7];

/** Aynı uzunlukta bekleyen durumlar, puanlarına göre; `düğüm * PER_NODE + kalıp` olarak. */
interface Queue {
  byScore: number[][];
  size: number;
  /** Bundan az puanlılar alınmaz. */
  floor: number;
}

/** Merkezleri, üç hamlelik kalıplarla ve her uzunlukta en iyi durumları tutarak toplar. */
export function createCenterSearch(cube: BigCube) {
  const orbits = cube.centerOrbits;
  const still = orbits[0].map((_, i) => i);
  /** Yörüngelerdeki bütün farklı yer değişimleri; 0. sıra hiçbir şeyi değiştirmeyendir. */
  const effects: (readonly number[])[] = [still];
  const movers: Int32Array[] = [];
  const moverOf = (effect: number) => (movers[effect] ??= maskMover(effects[effect]));

  let blocks: Block[] | undefined;
  /** `index[kalıp * yörünge sayısı + yörünge]`: kalıbın o yörüngedeki etkisi. */
  let index = new Uint16Array(0);

  function* buildBlocks(): Generator<void, Block[]> {
    const turns = turnsOf(cube);
    const moves = new Map(
      turns.map(({ token }) => [token, orbits.map(orbit => destinations(cube, token, orbit))]),
    );
    const known = new Map([[String.fromCharCode(...still), 0]]);
    const effectOf = (to: readonly number[]) => {
      const key = String.fromCharCode(...to);
      let at = known.get(key);
      if (at === undefined) {
        at = effects.push(to) - 1;
        known.set(key, at);
      }
      return at;
    };
    const join = (a: readonly number[][], b: readonly number[][]) =>
      a.map((places, o) => places.map(p => b[o][p]));
    /** Art arda iki hamle birçok kalıpta ortaktır. */
    const pairs = new Map<string, number[][]>();
    const pairOf = (a: string, b?: string) => {
      const key = `${a} ${b}`;
      const pair = pairs.get(key) ?? (b ? join(moves.get(a)!, moves.get(b)!) : moves.get(a)!);
      pairs.set(key, pair);
      return pair;
    };
    const all = blocksOf(turns);
    const own = new Uint16Array(all.length * orbits.length);
    for (let b = 0; b < all.length; b++) {
      const { tokens } = all[b];
      let sum = pairOf(tokens[0], tokens[1]);
      for (let i = 2; i < tokens.length; i += 2) {
        sum = join(sum, pairOf(tokens[i], tokens[i + 1]));
      }
      for (let o = 0; o < orbits.length; o++) {
        own[b * orbits.length + o] = effectOf(sum[o]);
      }
      yield;
    }
    index = own;
    return all;
  }

  /** Bir aşamada denenen kalıplar; `groups`: kısalar ve uzunlar. */
  interface Stage {
    gains: Uint8Array;
    groups: readonly Group[];
  }
  /** Kalıbın değiştirdiği yörüngeler ve etkileri `parts` içinde, `ends[sıra]` yerine kadardır. */
  interface Group {
    blocks: Uint16Array;
    lengths: Uint8Array;
    ends: Uint32Array;
    parts: Uint16Array;
    /** Yörünge yörünge, kalıplarda geçen etkiler. */
    used: readonly Uint16Array[];
  }
  const stages: (Stage | undefined)[] = [];

  function buildGroup(own: readonly number[], all: readonly Block[]): Group {
    const used = orbits.map(() => new Set<number>());
    const parts: number[] = [];
    const ends = own.map(b => {
      for (let o = 0; o < orbits.length; o++) {
        const effect = index[b * orbits.length + o];
        if (effect > 0) {
          used[o].add(effect);
          parts.push(effect * orbits.length + o);
        }
      }
      return parts.length;
    });
    return {
      blocks: Uint16Array.from(own),
      lengths: Uint8Array.from(own, b => all[b].tokens.length),
      ends: Uint32Array.from(ends),
      parts: Uint16Array.from(parts),
      used: used.map(set => Uint16Array.from(set)),
    };
  }

  function* buildStage(stage: number): Generator<void, Stage> {
    const all = (blocks ??= yield* buildBlocks());
    const gains = new Uint8Array(effects.length * 768);
    for (let e = 0; e < effects.length; e++) {
      fillGains(gains, e * 768, effects[e], GOALS[stage]);
      yield;
    }
    const seen = new Set<string>();
    const own = all.flatMap(({ tokens, until, parity }, b) => {
      // Aynı uzunlukta aynı işi yapan kalıplardan biri yeter.
      const effect = index.subarray(b * orbits.length, (b + 1) * orbits.length);
      const key = `${effect.join()},${tokens.length},${parity}`;
      return until >= stage && !seen.has(key) && seen.add(key) ? [b] : [];
    });
    yield;
    const groups = [false, true].map(tail =>
      buildGroup(own.filter(b => all[b].tail === tail), all),
    );
    return { gains, groups };
  }

  /** Aşamaların tabloları; bir kez kurulur. */
  function* prepare(): Generator<void, void> {
    for (let stage = 0; stage < GOALS.length; stage++) {
      stages[stage] ??= yield* buildStage(stage);
    }
  }

  /**
   * Aynı yüzde yan yana duran iki merkezin yörünge çiftleri: `table[ilkDörtlü * 16 + ikinciDörtlü]`
   * her yüzde kaç çiftin ikisinin de dolu olduğunu verir.
   */
  const neighbours = (() => {
    const { n } = cube;
    const at = new Map(orbits.flatMap((orbit, o) => orbit.slice(0, 4).map((s, i) => [s, { o, i }])));
    const pairs = new Map<number, [number, number][]>();
    for (const [s, a] of at) {
      for (const next of [s + 1, s + n]) {
        const b = at.get(next);
        if (b) {
          const [p, q] = a.o <= b.o ? [a, b] : [b, a];
          const key = p.o * 16 + q.o;
          pairs.set(key, [...(pairs.get(key) ?? []), [p.i, q.i]]);
        }
      }
    }
    return [...pairs].map(([key, list]) => ({
      a: key >> 4,
      b: key & 15,
      table: Uint8Array.from({ length: 256 }, (_, v) =>
        list.filter(([i, j]) => (v >> (4 + i)) & 1 && (v >> j) & 1).length,
      ),
    }));
  })();
  /** Son aşamada bir yüzdeki iki renk de eşlenebilir: boş kalanlar karşı yüzün rengidir. */
  function touchingIn(masks: readonly number[], both: boolean): number {
    let sum = 0;
    for (const { a, b, table } of neighbours) {
      for (let shift = 0; shift < 24; shift += 4) {
        const p = (masks[a] >> shift) & 15;
        const q = (masks[b] >> shift) & 15;
        sum += table[p * 16 + q] + (both ? table[(15 - p) * 16 + 15 - q] : 0);
      }
    }
    return sum;
  }
  const totals = [8, 8, 12].map(count => count * orbits.length);

  /** Aşamayı bitiren kısa bir durum. 2. aşama yarımların dengesini de tutturmaya çalışır. */
  function* search(
    stage: number,
    starts: readonly Node[],
    limits: CenterLimits,
  ): Generator<void, Node> {
    const { width, looks, touching, oddCost } = limits;
    yield* prepare();
    const { gains, groups } = stages[stage]!;
    const all = blocks!;
    const total = totals[stage];
    const nodes: Node[] = [];
    const waiting: (Queue | undefined)[] = [];
    const queueAt = (length: number) =>
      (waiting[length] ??= {
        byScore: Array.from({ length: total + 1 }, () => []),
        size: 0,
        floor: 0,
      });
    const enough = width * looks * 2;
    const seen = new Set<string>();
    const count = orbits.length;

    /** `change[etki * yörünge sayısı + yörünge]`: etkinin o yörüngede yerine getirdiği fazladan parça. */
    const change = new Int8Array(effects.length * count);
    function expand({ masks, length }: Node, score: number, at: number, group: Group) {
      const { lengths, ends, parts, used } = group;
      for (let o = 0; o < count; o++) {
        const mask = masks[o];
        const now = countBits(mask & GOALS[stage]);
        const low = mask & 255;
        const middle = 256 + ((mask >> 8) & 255);
        const high = 512 + (mask >> 16);
        const own = used[o];
        for (let k = 0; k < own.length; k++) {
          const base = own[k] * 768;
          change[own[k] * count + o] =
            gains[base + low] + gains[base + middle] + gains[base + high] - now;
        }
      }
      const queues = BLOCK_LENGTHS.map(more => more && queueAt(length + more));
      const packed = at * PER_NODE;
      let i = 0;
      for (let b = 0; b < ends.length; b++) {
        let next = score;
        for (const end = ends[b]; i < end; i++) {
          next += change[parts[i]];
        }
        const queue = queues[lengths[b]] as Queue;
        if (next >= queue.floor) {
          queue.byScore[next].push(packed + group.blocks[b]);
          // Sıra gelmeyecek kadar geride kalan puanlar artık hiç eklenmez.
          if (++queue.size - queue.byScore[queue.floor].length >= enough) {
            queue.size -= queue.byScore[queue.floor].length;
            queue.byScore[queue.floor++] = [];
          }
        }
      }
    }
    const scoreOf = (masks: readonly number[]) =>
      masks.reduce((sum, mask) => sum + countBits(mask & GOALS[stage]), 0);
    /** Dengesi tek kalan ilk bitiş; dengelisi kısa sürede çıkmazsa bu kullanılır. */
    let fallback: Node | undefined;
    let best = { node: starts[0], score: -1 };

    for (let length = Math.min(...starts.map(s => s.length)); ; length++) {
      const level = starts
        .filter(s => s.length === length)
        .map(node => ({ node, score: scoreOf(node.masks), rank: 0 }));
      const byScore = waiting[length]?.byScore ?? [];
      for (let score = total; score >= 0 && level.length < width * looks; score--) {
        for (const packed of byScore[score] ?? []) {
          if (level.length >= width * looks) {
            break;
          }
          const parent = nodes[Math.floor(packed / PER_NODE)];
          const b = packed % PER_NODE;
          const masks = parent.masks.map((mask, o) =>
            moveMask(moverOf(index[b * count + o]), mask),
          );
          const parity = parent.parity ^ all[b].parity;
          const key = `${masks.join()},${parity}`;
          if (!seen.has(key)) {
            seen.add(key);
            const { tokens } = all[b];
            const node = { parent, tokens, length, start: parent.start, masks, parity };
            level.push({ node, score, rank: 0 });
          }
        }
      }
      delete waiting[length];
      const done = level.filter(({ score }) => score === total).map(({ node }) => node);
      const goal = done.find(({ parity }) => stage !== 1 || parity === 0);
      fallback ??= done[0];
      if (goal || (fallback && length >= fallback.length + PATIENCE)) {
        return goal ?? fallback!;
      }
      for (const { node, score } of level) {
        if (score > best.score) {
          best = { node, score };
        }
      }
      // Adaylar hep aynı durumlara dönüyorsa daha geniş bir aramayla en iyisinden sürdürülür.
      if (length > best.node.length + STUCK) {
        return yield* search(stage, [best.node], { ...limits, width: width * 2 });
      }
      for (const entry of level) {
        const { masks, parity } = entry.node;
        entry.rank =
          entry.score +
          touching * touchingIn(masks, stage === 2) -
          (stage === 1 ? oddCost * countBits(parity) : 0);
      }
      level.sort((p, q) => q.rank - p.rank);
      level.length = Math.min(level.length, width);
      for (let k = 0; k < level.length; k++) {
        const { node, score } = level[k];
        const at = nodes.push(node) - 1;
        expand(node, score, at, groups[0]);
        if (k === 0 && total - score <= TAIL_MISSING) {
          expand(node, score, at, groups[1]);
        }
        yield;
      }
    }
  }

  return { search, prepare };
}

/** Baştan `node` durumuna kadarki hamleler. */
export function tokensTo(node: Node): string[] {
  const path: string[] = [];
  for (let at: Node | undefined = node; at; at = at.parent) {
    path.unshift(...at.tokens);
  }
  return path;
}

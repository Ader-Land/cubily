import type { PuzzleCore } from '../engine/puzzleCore';
import type { Geometry, Sticker, Turn } from '../engine/types';
import { add, cross, dot, scale, type Vec3 } from '../engine/vec';

/**
 * Çizimin ihtiyaç duyduğu hazır veriler. Düz dizilerden oluşur, böylece arayüz
 * iş parçacığına olduğu gibi aktarılabilir. Noktalar x, y, z, x, y, z... sırasındadır.
 */
export interface MeshFace {
  normal: Vec3;
  center: Vec3;
  /** Çıkartmanın kapladığı hücrenin tamamı. */
  cell: readonly number[];
  /** Renkli kısım; kenarlardan içeri çekilmiştir. */
  tile: readonly number[];
}

/** Bir kesme düzleminin iç yüzü; katman dönerken görünür. */
export interface MeshCap {
  /** Bu kapağı taşıyan grup: 0 alttaki, 1 dönen, 2 üstteki parçalar. */
  group: number;
  normal: Vec3;
  center: Vec3;
  outline: readonly number[];
}

export interface TurnShape {
  axis: Vec3;
  angle: number;
  from: number;
  to: number;
  /** Her çıkartmanın grubu. */
  groups: readonly number[];
  caps: readonly MeshCap[];
  /** Dönüş yönünde, dönen katmanı çevreleyen yol ve her noktasının yüz yönü. */
  arrow: {
    points: readonly number[];
    normals: readonly number[];
    heads: number;
    /** Dönecek çıkartmaların sayısı. */
    moving: number;
  };
}

const TILE_SIZE = 0.87;
const ARROW_LIFT = 0.03;
const EPSILON = 1e-6;

const mean = (points: readonly Vec3[]): Vec3 =>
  scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
const subtract = (a: Vec3, b: Vec3) => add(a, scale(b, -1));
const same = (a: Vec3, b: Vec3) => a.every((x, i) => Math.abs(x - b[i]) < EPSILON);

export const buildFaces = (geometry: Geometry): MeshFace[] =>
  geometry.stickers.map(({ normal, center, outline }) => {
    const middle = mean(outline);
    return {
      normal,
      center,
      cell: outline.flat(),
      tile: outline.flatMap(p => add(middle, scale(subtract(p, middle), TILE_SIZE))),
    };
  });

/** Eksen çevresindeki açı; `angle` işaretinin yönünde artar. */
function angleAround(axis: Vec3, direction: number) {
  const helper: Vec3 = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = cross(axis, helper);
  const v = scale(cross(axis, u), direction);
  return (p: Vec3) => Math.atan2(dot(p, v), dot(p, u));
}

function capOutline(geometry: Geometry, axis: Vec3, depth: number): Vec3[] {
  const unique: Vec3[] = [];
  for (const point of geometry.stickers.flatMap(s => s.outline)) {
    if (Math.abs(dot(point, axis) - depth) < EPSILON && !unique.some(p => same(p, point))) {
      unique.push(point);
    }
  }
  const angle = angleAround(axis, 1);
  return unique.sort((a, b) => angle(a) - angle(b));
}

/** Eksene dik düzlemin, çıkartmanın kenarlarını kestiği noktalar. */
function cutOutline(outline: readonly Vec3[], axis: Vec3, depth: number): Vec3[] {
  return outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const [from, to] = [dot(a, axis) - depth, dot(b, axis) - depth];
    return from * to < 0 ? [add(a, scale(subtract(b, a), from / (from - to)))] : [];
  });
}

/** Katmanın yan yüzlerindeki çıkartmalardan geçen, kenarlarda köşeyi dönen kapalı yol. */
function arrowPath(stickers: readonly Sticker[], turn: Turn): TurnShape['arrow'] {
  const { axis } = turn.family;
  const moving = new Set(turn.pieces);
  const side = stickers.filter(
    s => moving.has(s.piece) && Math.abs(dot(s.normal, axis)) < 0.9,
  );
  const depths = side.map(s => dot(s.center, axis));
  const middle = (Math.min(...depths) + Math.max(...depths)) / 2;
  const nearest = Math.min(...depths.map(d => Math.abs(d - middle)));
  const range = Math.max(...depths) - Math.min(...depths);
  const corners = side.flatMap(s => s.outline.map(p => dot(p, axis)));
  // Yol çıkartmaların köşesinden geçerse nereden geçtiği belirsiz kalır; biraz kaydırılır.
  const depth = [
    depths.find(d => Math.abs(d - middle) < nearest + EPSILON)!,
    middle,
    middle + range * 0.15,
  ].find(d => corners.every(c => Math.abs(c - d) > EPSILON))!;
  const backwards = turn.amount * 2 > turn.family.order;
  const angle = angleAround(axis, backwards ? 1 : -1);
  const ring = side
    .map(({ normal, outline }) => ({ normal, cut: cutOutline(outline, axis, depth) }))
    .filter(({ cut }) => cut.length === 2)
    .sort((a, b) => angle(mean(a.cut)) - angle(mean(b.cut)));

  const points: Vec3[] = [];
  const normals: Vec3[] = [];
  ring.forEach((sticker, i) => {
    const next = ring[(i + 1) % ring.length];
    points.push(add(mean(sticker.cut), scale(sticker.normal, ARROW_LIFT)));
    normals.push(sticker.normal);
    const shared = sticker.cut.find(p => next.cut.some(q => same(p, q)));
    if (shared) {
      const outward = add(sticker.normal, next.normal);
      points.push(add(shared, scale(outward, ARROW_LIFT / 2)));
      normals.push(outward);
    }
  });
  const count = backwards ? turn.family.order - turn.amount : turn.amount;
  return {
    points: points.flat(),
    normals: normals.flat(),
    heads: count,
    moving: stickers.filter(s => moving.has(s.piece)).length,
  };
}

export function buildTurnShape(core: PuzzleCore, token: string): TurnShape {
  const { geometry } = core;
  const turn = core.turn(token);
  const { axis, from, to } = turn.family;
  const groupOfPiece: number[] = geometry.pieces.map(p => {
    const depth = dot(p.center, axis);
    return depth < from ? 0 : depth > to ? 2 : 1;
  });
  const caps: MeshCap[] = [];
  const addCaps = (depth: number, below: number, above: number) => {
    if (groupOfPiece.includes(below) && groupOfPiece.includes(above)) {
      const outline = capOutline(geometry, axis, depth);
      const shared = { center: mean(outline), outline: outline.flat() };
      caps.push({ group: below, normal: axis, ...shared });
      caps.push({ group: above, normal: scale(axis, -1), ...shared });
    }
  };
  addCaps(from, 0, 1);
  addCaps(to, 1, 2);
  return {
    axis,
    angle: shortAngle(turn),
    from,
    to,
    groups: geometry.stickers.map(s => groupOfPiece[s.piece]),
    caps,
    arrow: arrowPath(geometry.stickers, turn),
  };
}

/** R' üç çeyrek sağa değil, bir çeyrek sola döner. */
function shortAngle({ angle, amount, family }: Turn): number {
  return amount * 2 > family.order ? angle + 2 * Math.PI : angle;
}

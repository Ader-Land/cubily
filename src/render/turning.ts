import type { PuzzleCore } from '../engine/puzzleCore';
import { dot, type Vec3 } from '../engine/vec';
import { type Camera, project } from './camera';
import { buildTurnShape, type TurnShape } from './mesh';

/** Parmakla çevrilebilen bir katman. */
export interface Layer {
  shape: TurnShape;
  order: number;
  /** Dönüş sayısına göre hamlenin yazılışı ve `Turn.source` dizisi; 0. sıra boştur. */
  tokens: readonly string[];
  sources: readonly (readonly number[])[];
  /** Katmandaki çıkartmaların, eksen +1 radyan dönerken gittiği yön. Diğerlerinde tanımsız. */
  pull: readonly (Vec3 | undefined)[];
}

export function buildLayers(core: PuzzleCore, families: readonly string[]): Layer[] {
  return families.map(name => {
    const turns = [...core.turns.values()]
      .filter(t => t.family.name === name)
      .sort((a, b) => a.amount - b.amount);
    const { axis, order } = turns[0].family;
    const moving = new Set(turns[0].pieces);
    return {
      shape: buildTurnShape(core, name),
      order,
      tokens: ['', ...turns.map(t => t.token)],
      sources: [core.solved.map((_, i) => i), ...turns.map(t => t.source)],
      pull: core.geometry.stickers.map(({ piece, normal, center: [x, y, z] }) => {
        // Kendi yüzü çevresinde dönen çıkartma, o yüz üzerinde sürüklenerek çevrilmez.
        if (!moving.has(piece) || Math.abs(dot(normal, axis)) > 0.9) {
          return undefined;
        }
        const move: Vec3 = [
          axis[1] * z - axis[2] * y,
          axis[2] * x - axis[0] * z,
          axis[0] * y - axis[1] * x,
        ];
        // Parmak yüzün üstünde kayar; yüzden dışarı doğru olan pay sayılmaz.
        const out = dot(move, normal);
        return [move[0] - out * normal[0], move[1] - out * normal[1], move[2] - out * normal[2]];
      }),
    };
  });
}

/**
 * Katman parmağın biraz gerisinde kalır: yüzü bir ucundan öbür ucuna sürüklemek tam bir
 * hamle eder. Bire bir izleseydi aynı sürükleme bazen iki hamleye kaçardı.
 * Karede (dört hamlede başa dönen) 4 / PI, üçgende daha fazladır.
 */
function dragPerMotion(order: number): number {
  'worklet';
  return (order * Math.tan(Math.PI / order)) / Math.PI;
}

export interface Grip {
  layer: number;
  /** Ekranda bir noktalık sürüklemenin kaç radyan çevirdiği, x ve y yönünde. */
  x: number;
  y: number;
}

/** Yönleri bundan az ayrılan iki katman parmak için aynıdır; dokunulan yere göre seçilir. */
const SAME_DIRECTION = 1.08;

/**
 * Çıkartmadan (dx, dy) yönüne sürükleyince dönecek katman. `touch` parmağın bastığı nokta:
 * iki katman da aynı yöne çekiyorsa o noktaya yakın olan döner.
 */
export function gripLayer(
  camera: Camera,
  layers: readonly Layer[],
  center: readonly number[],
  sticker: number,
  dx: number,
  dy: number,
  touch: readonly number[] = center,
): Grip | undefined {
  'worklet';
  const STEP = 0.01;
  const grips: { grip: Grip; match: number; depth: number }[] = [];
  let bestMatch = 0;
  for (let i = 0; i < layers.length; i++) {
    const pull = layers[i].pull[sticker];
    if (!pull) {
      continue;
    }
    const p = project(camera, [
      center[0],
      center[1],
      center[2],
      center[0] + pull[0] * STEP,
      center[1] + pull[1] * STEP,
      center[2] + pull[2] * STEP,
    ]);
    const vx = (p[2] - p[0]) / STEP;
    const vy = (p[3] - p[1]) / STEP;
    const speed = vx * vx + vy * vy;
    const match = Math.abs(dx * vx + dy * vy) / Math.sqrt(speed || 1);
    const slow = speed * dragPerMotion(layers[i].order);
    const { axis } = layers[i].shape;
    grips.push({
      grip: { layer: i, x: vx / slow, y: vy / slow },
      match,
      depth: axis[0] * touch[0] + axis[1] * touch[1] + axis[2] * touch[2],
    });
    bestMatch = Math.max(bestMatch, match);
  }
  let best: Grip | undefined;
  let bestDepth = -Infinity;
  for (const { grip, match, depth } of grips) {
    // Eşit derinlikte sıralamada önce gelen katman kazanır.
    if (match > 0 && match * SAME_DIRECTION >= bestMatch && depth > bestDepth + 1e-6) {
      best = grip;
      bestDepth = depth;
    }
  }
  return best;
}

/** Bırakılan katmanın oturacağı çeyrek (ya da üçte bir...) tur sayısı; hızlı fiske ilk çeyreği tamamlar ya da geri alır. */
export function settleTurns(angle: number, speed: number, order: number): number {
  'worklet';
  const step = (2 * Math.PI) / order;
  const FLICK_SECONDS = 0.12;
  const flick = Math.max(-step / 2, Math.min(step / 2, speed * FLICK_SECONDS));
  const near = Math.round(angle / step);
  return near !== 0 && near * flick > 0 ? near : Math.round((angle + flick) / step);
}

/** Sağ el yönündeki tur sayısını hamlenin saat yönündeki sayısına çevirir. */
export function turnAmount(turns: number, order: number): number {
  'worklet';
  return ((-turns % order) + order) % order;
}

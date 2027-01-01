import {
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkPath,
  type SkPathBuilder,
  StrokeCap,
  StrokeJoin,
} from '@shopify/react-native-skia';
import { type Camera, createCamera, facesEye, groupOrder, project, spin } from './camera';
import type { MeshFace, TurnShape } from './mesh';
import type { Timeline } from './timeline';
import type { State } from '../engine/types';

export type Rgb = readonly [number, number, number];

/** `#RRGGBB` -> 0..1 aralığında renk. */
export const toRgb = (hex: string): Rgb => {
  const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
  return [channel(1), channel(3), channel(5)];
};

export interface PuzzleModel {
  faces: readonly MeshFace[];
  radius: number;
  colors: readonly Rgb[];
}

/** Küpün bir andaki hali. */
export interface Scene {
  state: State;
  focus: readonly number[];
  /** Dönmekte olan katman ve o anki açısı. */
  turn?: { shape: TurnShape; angle: number };
  /** Sıradaki hamlenin yönünü gösteren ok. */
  arrow?: TurnShape['arrow'];
}

export interface PuzzleStyle {
  body: Rgb;
  inside: Rgb;
  /** Rengi henüz girilmemiş çıkartma. */
  blank: Rgb;
  mark: Rgb;
  markEdge: Rgb;
}

export interface PuzzleFrame {
  width: number;
  height: number;
  yaw: number;
  pitch: number;
}

/** Işık sol üst önden gelir; yüzler birbirinden hafifçe ayrılır. */
const LIGHT = [-0.27, 0.8, 0.53];
const SHADE = 0.89;
const CORNER = 0.24;
/** Her hamlenin sonundaki kısa duraklama; art arda gelen hamleler ayırt edilir. */
const TURN_PART = 0.86;

function easeTurn(t: number): number {
  'worklet';
  const x = Math.min(1, t / TURN_PART);
  return x * x * (3 - 2 * x);
}

function rgba(color: Rgb, light: number): Float32Array {
  'worklet';
  return Float32Array.of(color[0] * light, color[1] * light, color[2] * light, 1);
}

function brightness(camera: Camera, n: readonly number[]): number {
  'worklet';
  const r = camera.rotation;
  const amount =
    LIGHT[0] * (r[0] * n[0] + r[1] * n[1] + r[2] * n[2]) +
    LIGHT[1] * (r[3] * n[0] + r[4] * n[1] + r[5] * n[2]) +
    LIGHT[2] * (r[6] * n[0] + r[7] * n[1] + r[8] * n[2]);
  return SHADE + (1 - SHADE) * Math.min(1, Math.max(0, amount * 1.25));
}

function addPolygon(path: SkPathBuilder, p: readonly number[]): void {
  'worklet';
  path.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) {
    path.lineTo(p[i], p[i + 1]);
  }
  path.close();
}

function roundedPolygon(p: readonly number[]): SkPath {
  'worklet';
  const path = Skia.PathBuilder.Make();
  const n = p.length;
  for (let i = 0; i < n; i += 2) {
    const x = p[i];
    const y = p[i + 1];
    const before = (i - 2 + n) % n;
    const after = (i + 2) % n;
    const inX = x + (p[before] - x) * CORNER;
    const inY = y + (p[before + 1] - y) * CORNER;
    if (i === 0) {
      path.moveTo(inX, inY);
    } else {
      path.lineTo(inX, inY);
    }
    path.quadTo(x, y, x + (p[after] - x) * CORNER, y + (p[after + 1] - y) * CORNER);
  }
  path.close();
  return path.detach();
}

/** Okun, göze dönük yüzlerde kalan parçasını çizer. */
function drawArrow(
  canvas: SkCanvas,
  camera: Camera,
  arrow: TurnShape['arrow'],
  style: PuzzleStyle,
): void {
  'worklet';
  const { points, normals, heads } = arrow;
  const count = points.length / 3;
  const visible: boolean[] = [];
  for (let i = 0; i < count; i++) {
    const at = i * 3;
    visible.push(facesEye(camera, normals.slice(at, at + 3), points.slice(at, at + 3)));
  }
  // Köşenin çevresindeki yolun tamamı görünebilir; o zaman ucu kuyruğuna değmeyen bir halka çizilir.
  const drawn = visible.includes(false) ? count : Math.floor(count * 0.8);
  let start = 0;
  while (drawn === count && start < count && (!visible[start] || visible[(start - 1 + count) % count])) {
    start++;
  }
  if (start === count) {
    return;
  }
  const run: number[] = [];
  for (let k = 0; k < drawn && visible[(start + k) % count]; k++) {
    const at = ((start + k) % count) * 3;
    run.push(points[at], points[at + 1], points[at + 2]);
  }
  const p = project(camera, run);
  const last = p.length - 2;
  if (last < 2) {
    return;
  }
  const size = camera.scale;
  const line = Skia.PathBuilder.Make();
  line.moveTo(p[0], p[1]);
  for (let i = 2; i <= last; i += 2) {
    line.lineTo(p[i], p[i + 1]);
  }
  // Yarım turda iki uç yan yana durur.
  for (let h = 0; h < Math.min(2, heads); h++) {
    const dx = p[last] - p[last - 2];
    const dy = p[last + 1] - p[last - 1];
    const length = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const tipX = p[last] + ux * size * (0.12 - h * 0.34);
    const tipY = p[last + 1] + uy * size * (0.12 - h * 0.34);
    const wing = size * 0.27;
    line.moveTo(tipX - (ux + uy) * wing, tipY - (uy - ux) * wing);
    line.lineTo(tipX, tipY);
    line.lineTo(tipX - (ux - uy) * wing, tipY - (uy + ux) * wing);
  }
  const path = line.detach();
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setStrokeWidth(size * 0.23);
  paint.setColor(rgba(style.markEdge, 1));
  canvas.drawPath(path, paint);
  paint.setStrokeWidth(size * 0.125);
  paint.setColor(rgba(style.mark, 1));
  canvas.drawPath(path, paint);
}

/** Zaman çizgisinin `clock` anındaki görüntüsü. */
export function sceneAt(timeline: Timeline, clock: number, hint: boolean): Scene {
  'worklet';
  const count = timeline.tokens.length;
  const index = Math.max(0, Math.min(count, Math.floor(clock)));
  const progress = easeTurn(clock - index);
  const shape = index < count ? timeline.shapes[timeline.tokens[index]] : undefined;
  const turning = shape !== undefined && progress > 0;
  return {
    state: timeline.states[index],
    focus: timeline.focus[index],
    turn: turning ? { shape, angle: shape.angle * progress } : undefined,
    arrow: hint && shape && !turning ? shape.arrow : undefined,
  };
}

export function drawPuzzle(
  canvas: SkCanvas,
  model: PuzzleModel,
  style: PuzzleStyle,
  scene: Scene,
  frame: PuzzleFrame,
): void {
  'worklet';
  const { faces, colors, radius } = model;
  const { state, turn, arrow } = scene;
  // Yalnızca işaretli parça dönecekse onu ok gösterir; çerçeve rengini kapatmasın.
  const focus = arrow && arrow.moving <= scene.focus.length ? [] : scene.focus;
  const shape = turn?.shape;
  const camera = createCamera(frame.yaw, frame.pitch, radius, frame.width, frame.height);
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  const ring = Skia.Paint();
  ring.setAntiAlias(true);
  ring.setStyle(PaintStyle.Stroke);

  const { eye } = camera;
  const order = shape
    ? groupOrder(
        eye[0] * shape.axis[0] + eye[1] * shape.axis[1] + eye[2] * shape.axis[2],
        shape.from,
        shape.to,
      )
    : [0];

  for (const group of order) {
    const spun = group === 1;
    const place = (points: readonly number[]) =>
      turn && spun ? spin(points, turn.shape.axis, turn.angle) : points;

    // Her grup dışbükeydir: göze dönük yüzleri çizmek yeterli, sıralama gerekmez.
    if (shape) {
      for (const cap of shape.caps) {
        const normal = place(cap.normal);
        if (cap.group === group && facesEye(camera, normal, place(cap.center))) {
          const path = Skia.PathBuilder.Make();
          addPolygon(path, project(camera, place(cap.outline)));
          fill.setColor(rgba(style.inside, brightness(camera, normal)));
          canvas.drawPath(path.detach(), fill);
        }
      }
    }

    const body = Skia.PathBuilder.Make();
    const seen: number[] = [];
    for (let i = 0; i < faces.length; i++) {
      if (shape && shape.groups[i] !== group) {
        continue;
      }
      if (facesEye(camera, place(faces[i].normal), place(faces[i].center))) {
        seen.push(i);
        addPolygon(body, project(camera, place(faces[i].cell)));
      }
    }
    fill.setColor(rgba(style.body, 1));
    canvas.drawPath(body.detach(), fill);

    for (const i of seen) {
      const tile = roundedPolygon(project(camera, place(faces[i].tile)));
      const color = colors[state[i]] ?? style.blank;
      fill.setColor(rgba(color, brightness(camera, place(faces[i].normal))));
      canvas.drawPath(tile, fill);
      if (focus.includes(i)) {
        ring.setStrokeWidth(camera.scale * 0.2);
        ring.setColor(rgba(style.markEdge, 1));
        canvas.drawPath(tile, ring);
        ring.setStrokeWidth(camera.scale * 0.11);
        ring.setColor(rgba(style.mark, 1));
        canvas.drawPath(tile, ring);
      }
    }
  }

  if (arrow) {
    drawArrow(canvas, camera, arrow, style);
  }
}

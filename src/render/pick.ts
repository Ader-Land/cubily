import { type Camera, facesEye, project } from './camera';
import type { MeshFace } from './mesh';

/** Ekrandaki noktanın altında kalan çıkartma; küpün dışındaysa -1. */
export function stickerAt(
  camera: Camera,
  faces: readonly MeshFace[],
  x: number,
  y: number,
): number {
  'worklet';
  for (let i = 0; i < faces.length; i++) {
    const { normal, center, cell } = faces[i];
    if (!facesEye(camera, normal, center)) {
      continue;
    }
    // Çıkartma dışbükeydir: nokta bütün kenarların aynı yanındaysa içindedir.
    const p = project(camera, cell);
    let left = 0;
    let right = 0;
    for (let a = 0; a < p.length; a += 2) {
      const b = (a + 2) % p.length;
      const side = (p[b] - p[a]) * (y - p[a + 1]) - (p[b + 1] - p[a + 1]) * (x - p[a]);
      if (side > 0) {
        left++;
      } else if (side < 0) {
        right++;
      }
    }
    if (left === 0 || right === 0) {
      return i;
    }
  }
  return -1;
}

/** Ekrandaki noktanın, yüzün düzlemindeki karşılığı. */
export function pointOnFace(
  camera: Camera,
  { normal, center }: MeshFace,
  x: number,
  y: number,
): number[] {
  'worklet';
  const { rotation: r, eye, scale } = camera;
  const px = (x - camera.x) / scale;
  const py = (camera.y - y) / scale;
  // Merkezden geçen, göze dik düzlemdeki nokta; gözden ona giden ışın yüzü keser.
  const ray = [0, 1, 2].map(i => r[i] * px + r[i + 3] * py - eye[i]);
  const along = (v: readonly number[]) => normal[0] * v[0] + normal[1] * v[1] + normal[2] * v[2];
  const k = (along(center) - along(eye)) / along(ray);
  return eye.map((e, i) => e + ray[i] * k);
}

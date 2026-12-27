/** Bakış açısı ve izdüşüm. Hepsi arayüz iş parçacığında çalışır. */
export interface Camera {
  /** Küpten ekrana dönüş, satır satır 3x3. */
  rotation: number[];
  /** Gözün küp uzayındaki yeri. */
  eye: number[];
  distance: number;
  scale: number;
  x: number;
  y: number;
}

/** Üst, ön ve sağ yüz birlikte görünür. */
export const DEFAULT_YAW = -0.62;
export const DEFAULT_PITCH = 0.5;
export const MAX_PITCH = 1.35;
/** Bir yüze bakarken üstteki komşusu da görünsün diye verilen eğim. */
const FACE_TILT = 0.3;
const DISTANCE_IN_RADII = 5.5;

export interface Angle {
  yaw: number;
  pitch: number;
}

/** n x n x n küplerin bakışı. */
export const DEFAULT_ANGLE: Angle = { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH };
/** Küpü öbür yandan gösterir: sağ yüz yerine sol yüz görünür. */
export const mirrored = ({ yaw, pitch }: Angle): Angle => ({ yaw: -yaw, pitch });

function angleTowards([x, y, z]: readonly number[], tilt: number): Angle {
  const steepest = Math.PI / 2 - FACE_TILT;
  const length = Math.hypot(x, y, z);
  const upright = Math.hypot(x, z) < 1e-6;
  return {
    yaw: upright ? 0 : Math.atan2(-x, z),
    pitch: Math.max(-steepest, Math.min(steepest, Math.asin(y / length) + tilt)),
  };
}

/** Yüzü öne getiren bakış. Üst ve alt yüzde ön yüz ekranın altında ve üstünde kalır. */
export const faceAngle = (normal: readonly number[]): Angle => angleTowards(normal, FACE_TILT);

/** Bir parçanın bütün çıkartmalarını birlikte gösteren bakış. */
export const pieceAngle = (normals: readonly (readonly number[])[]): Angle =>
  normals.length === 1
    ? faceAngle(normals[0])
    : angleTowards(
        [0, 1, 2].map(axis => normals.reduce((sum, n) => sum + n[axis], 0)),
        0,
      );

/** Aynı yöne bakan açılardan `from` açısına en yakını; küp boşuna fırıl fırıl dönmez. */
export const nearestAngle = (angle: number, from: number): number =>
  angle + Math.round((from - angle) / (2 * Math.PI)) * 2 * Math.PI;

export function createCamera(
  yaw: number,
  pitch: number,
  radius: number,
  width: number,
  height: number,
): Camera {
  'worklet';
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const rotation = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
  const distance = radius * DISTANCE_IN_RADII;
  // Küreyi, perspektifle büyümüş haliyle bile ekrana sığdırır.
  const visible = Math.sqrt(distance * distance - radius * radius) / distance;
  return {
    rotation,
    eye: [rotation[6] * distance, rotation[7] * distance, rotation[8] * distance],
    distance,
    scale: (Math.min(width, height) / 2 / radius) * visible,
    x: width / 2,
    y: height / 2,
  };
}

/** Noktaları ekrana düşürür: x, y, x, y... */
export function project(camera: Camera, points: readonly number[]): number[] {
  'worklet';
  const r = camera.rotation;
  const result: number[] = [];
  for (let i = 0; i < points.length; i += 3) {
    const px = points[i];
    const py = points[i + 1];
    const pz = points[i + 2];
    const depth = camera.distance - (r[6] * px + r[7] * py + r[8] * pz);
    const k = (camera.scale * camera.distance) / depth;
    result.push(
      camera.x + (r[0] * px + r[1] * py + r[2] * pz) * k,
      camera.y - (r[3] * px + r[4] * py + r[5] * pz) * k,
    );
  }
  return result;
}

/** Noktaları birim eksen çevresinde döndürür. */
export function spin(points: readonly number[], axis: readonly number[], angle: number): number[] {
  'worklet';
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [ax, ay, az] = axis;
  const result: number[] = [];
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i];
    const y = points[i + 1];
    const z = points[i + 2];
    const along = (ax * x + ay * y + az * z) * (1 - c);
    result.push(
      x * c + (ay * z - az * y) * s + ax * along,
      y * c + (az * x - ax * z) * s + ay * along,
      z * c + (ax * y - ay * x) * s + az * along,
    );
  }
  return result;
}

/** Yüz göze dönük mü? */
export function facesEye(
  camera: Camera,
  normal: readonly number[],
  center: readonly number[],
): boolean {
  'worklet';
  const { eye } = camera;
  return (
    normal[0] * (eye[0] - center[0]) +
      normal[1] * (eye[1] - center[1]) +
      normal[2] * (eye[2] - center[2]) >
    0
  );
}

/**
 * Katman gruplarının çizim sırası, uzaktan yakına. Gruplar eksene dik düzlemlerle
 * ayrıldığı için gözün hangi dilimde olduğuna bakmak yeterlidir.
 */
export function groupOrder(eyeDepth: number, from: number, to: number): number[] {
  'worklet';
  if (eyeDepth > to) {
    return [0, 1, 2];
  }
  return eyeDepth < from ? [2, 1, 0] : [0, 2, 1];
}

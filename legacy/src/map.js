import { valleyStrokes } from "./arenaLayout.generated.js";

export const arenaConfig = {
  width: 112,
  height: 112,
  river: { width: 110, depth: 4, rotation: -0.62 },
  decorativeBushCount: 34,
};

export const jungleGroundTriangles = [
  { points: [{ x: -45, z: 12 }, { x: -45, z: -26 }, { x: -22, z: 22 }], color: 0x1d4a2b },
  { points: [{ x: -26, z: 45 }, { x: 12, z: 45 }, { x: -22, z: 22 }], color: 0x1b5531 },
  { points: [{ x: 26, z: -45 }, { x: -12, z: -45 }, { x: 22, z: -22 }], color: 0x1d4a2b },
  { points: [{ x: 45, z: -12 }, { x: 45, z: 26 }, { x: 22, z: -22 }], color: 0x1b5531 },
];

// Source coordinates are native world units; existing web map definitions use half scale.
export const jungleWallLayout = valleyStrokes.flatMap((stroke) => stroke.points.slice(1).map((point, index) => ({
  ax: stroke.points[index][0] / 2, az: stroke.points[index][1] / 2,
  bx: point[0] / 2, bz: point[1] / 2, radius: stroke.radius / 2,
  height: stroke.height, arc: stroke.arc, mirror: false,
})));

export const jungleBushClusters = [
  { x: -41, z: 3, count: 5, mirror: true },
  { x: -29, z: -7, count: 4, mirror: true },
  { x: -36, z: -24, count: 4, mirror: true },
  { x: -4, z: 41, count: 5, mirror: true },
  { x: -16, z: 29, count: 4, mirror: true },
  { x: -28, z: 41, count: 4, mirror: true },
];

export const decorativeBushScatter = {
  count: 34,
  xStep: 23,
  zStep: 31,
  modulus: 104,
  offset: 52,
  baseRadius: 2.4,
  radiusStep: 0.55,
  radiusCycle: 4,
};

export function mirroredLayout(layout) {
  const result = [];
  for (const def of layout) {
    result.push(def);
    if (def.mirror) result.push({ ...def, x: -def.x, z: -def.z, mirror: false });
  }
  return result;
}

export function validateMapConfig({
  arena = arenaConfig,
  triangles = jungleGroundTriangles,
  walls = jungleWallLayout,
  clusters = jungleBushClusters,
  scatter = decorativeBushScatter,
} = {}) {
  if (!positiveNumber(arena.width) || !positiveNumber(arena.height) || !positiveNumber(arena.decorativeBushCount)) return false;
  if (!positiveNumber(arena.river?.width) || !positiveNumber(arena.river?.depth) || !Number.isFinite(arena.river?.rotation)) return false;
  if (!Array.isArray(triangles) || triangles.length !== 4) return false;
  for (const triangle of triangles) {
    if (!Array.isArray(triangle.points) || triangle.points.length !== 3 || !Number.isInteger(triangle.color)) return false;
    for (const point of triangle.points) {
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return false;
    }
  }
  if (!Array.isArray(walls) || walls.length === 0) return false;
  for (const wall of walls) {
    if (![wall?.ax, wall?.az, wall?.bx, wall?.bz].every(Number.isFinite) || !positiveNumber(wall?.radius) || !positiveNumber(wall?.height)) return false;
  }
  if (!Array.isArray(clusters) || clusters.length !== 6 || mirroredLayout(clusters).length !== 12) return false;
  for (const cluster of clusters) {
    if (!Number.isFinite(cluster?.x) || !Number.isFinite(cluster?.z) || !positiveNumber(cluster?.count)) return false;
  }
  if (!positiveNumber(scatter.count) || !positiveNumber(scatter.xStep) || !positiveNumber(scatter.zStep)) return false;
  if (!positiveNumber(scatter.modulus) || !positiveNumber(scatter.offset) || !positiveNumber(scatter.baseRadius)) return false;
  if (!positiveNumber(scatter.radiusStep) || !positiveNumber(scatter.radiusCycle)) return false;
  return scatter.count === arena.decorativeBushCount;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

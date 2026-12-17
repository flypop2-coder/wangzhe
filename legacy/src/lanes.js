export const laneConfigs = [
  {
    id: "top",
    name: "上路",
    points: [
      { x: -48, z: 48 },
      { x: -48, z: 0 },
      { x: -48, z: -48 },
      { x: 0, z: -48 },
      { x: 48, z: -48 },
    ],
  },
  {
    id: "mid",
    name: "中路",
    points: [
      { x: -48, z: 48 },
      { x: -24, z: 24 },
      { x: 0, z: 0 },
      { x: 24, z: -24 },
      { x: 48, z: -48 },
    ],
  },
  {
    id: "bottom",
    name: "下路",
    points: [
      { x: -48, z: 48 },
      { x: 0, z: 48 },
      { x: 48, z: 48 },
      { x: 48, z: 0 },
      { x: 48, z: -48 },
    ],
  },
];

export const minionConfig = {
  hp: 230,
  speed: 4.25,
  attack: 27,
  range: 1.75,
  radius: 0.75,
  attackCooldown: 1.05,
  healthBarWidth: 1.45,
  barHeight: 2.25,
  waveInterval: 18,
  waveSizePerLane: 4,
  spawnForwardOffset: 7.5,
  spawnOffsets: [
    { x: 0, z: 0 },
    { x: 1.4, z: -0.7 },
    { x: 2.8, z: -1.4 },
    { x: 4.2, z: -2.1 },
  ],
};

export function laneById(id) {
  return laneConfigs.find((lane) => lane.id === id) || laneConfigs[1];
}

export function validateLaneConfig(lanes = laneConfigs, minion = minionConfig) {
  if (!Array.isArray(lanes) || lanes.length !== 3) return false;
  const ids = new Set();
  const names = new Set();
  for (const lane of lanes) {
    if (!lane?.id || ids.has(lane.id) || !lane.name || names.has(lane.name)) return false;
    if (!Array.isArray(lane.points) || lane.points.length < 2) return false;
    for (const point of lane.points) {
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return false;
    }
    const first = lane.points[0];
    const last = lane.points[lane.points.length - 1];
    if (first.x !== -48 || first.z !== 48 || last.x !== 48 || last.z !== -48) return false;
    ids.add(lane.id);
    names.add(lane.name);
  }
  if (!positiveNumber(minion.hp) || !positiveNumber(minion.speed) || !positiveNumber(minion.attack)) return false;
  if (!positiveNumber(minion.range) || !positiveNumber(minion.radius) || !positiveNumber(minion.attackCooldown)) return false;
  if (!positiveNumber(minion.healthBarWidth) || !positiveNumber(minion.barHeight)) return false;
  if (!positiveNumber(minion.waveInterval) || !positiveNumber(minion.waveSizePerLane) || !positiveNumber(minion.spawnForwardOffset)) return false;
  if (!Array.isArray(minion.spawnOffsets) || minion.spawnOffsets.length !== minion.waveSizePerLane) return false;
  for (const offset of minion.spawnOffsets) {
    if (!Number.isFinite(offset?.x) || !Number.isFinite(offset?.z)) return false;
  }
  return true;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

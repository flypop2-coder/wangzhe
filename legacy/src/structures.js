export const structureStatConfigs = {
  outer: { hp: 1200, attack: 82, range: 28, cooldown: 1.15, radius: 2.0, healthBarWidth: 3.4, barHeight: 8.6 },
  second: { hp: 1450, attack: 88, range: 30, cooldown: 1.15, radius: 2.0, healthBarWidth: 3.4, barHeight: 8.6 },
  high: { hp: 1700, attack: 96, range: 32, cooldown: 1.15, radius: 2.0, healthBarWidth: 3.4, barHeight: 8.6 },
  core: { hp: 2600, attack: 110, range: 34, cooldown: 1.15, radius: 2.8, healthBarWidth: 4.2, barHeight: 7.5 },
};

export const structureLayout = [
  { team: "blue", name: "蓝方上路一塔", x: -48, z: -28, tier: "outer" },
  { team: "blue", name: "蓝方上路二塔", x: -48, z: -2, tier: "second" },
  { team: "blue", name: "蓝方上路高地塔", x: -48, z: 28, tier: "high" },
  { team: "blue", name: "蓝方中路一塔", x: -18, z: 18, tier: "outer" },
  { team: "blue", name: "蓝方中路二塔", x: -30, z: 30, tier: "second" },
  { team: "blue", name: "蓝方中路高地塔", x: -40, z: 40, tier: "high" },
  { team: "blue", name: "蓝方下路一塔", x: -28, z: 48, tier: "outer" },
  { team: "blue", name: "蓝方下路二塔", x: -2, z: 48, tier: "second" },
  { team: "blue", name: "蓝方下路高地塔", x: 28, z: 48, tier: "high" },
  { team: "red", name: "红方上路一塔", x: 28, z: -48, tier: "outer" },
  { team: "red", name: "红方上路二塔", x: 2, z: -48, tier: "second" },
  { team: "red", name: "红方上路高地塔", x: -28, z: -48, tier: "high" },
  { team: "red", name: "红方中路一塔", x: 18, z: -18, tier: "outer" },
  { team: "red", name: "红方中路二塔", x: 30, z: -30, tier: "second" },
  { team: "red", name: "红方中路高地塔", x: 40, z: -40, tier: "high" },
  { team: "red", name: "红方下路一塔", x: 48, z: 28, tier: "outer" },
  { team: "red", name: "红方下路二塔", x: 48, z: 2, tier: "second" },
  { team: "red", name: "红方下路高地塔", x: 48, z: -28, tier: "high" },
  { team: "blue", name: "蓝方核心", x: -48, z: 48, tier: "core", core: true },
  { team: "red", name: "红方核心", x: 48, z: -48, tier: "core", core: true },
];

export function structureStats(tier) {
  return structureStatConfigs[tier] || structureStatConfigs.outer;
}

export function validateStructureConfig(layout = structureLayout, stats = structureStatConfigs) {
  const tiers = Object.keys(stats);
  if (!tiers.includes("core")) return false;
  for (const tier of tiers) {
    const config = stats[tier];
    if (!config || !positiveNumber(config.hp) || !positiveNumber(config.attack)) return false;
    if (!positiveNumber(config.range) || !positiveNumber(config.cooldown) || !positiveNumber(config.radius)) return false;
    if (!positiveNumber(config.healthBarWidth) || !positiveNumber(config.barHeight)) return false;
  }
  const coreCountByTeam = { blue: 0, red: 0 };
  const towerCountByTeam = { blue: 0, red: 0 };
  const names = new Set();
  for (const def of layout) {
    if (!def || !["blue", "red"].includes(def.team)) return false;
    if (!def.name || names.has(def.name)) return false;
    if (!tiers.includes(def.tier)) return false;
    if (!Number.isFinite(def.x) || !Number.isFinite(def.z)) return false;
    if (def.core !== true && def.tier === "core") return false;
    if (def.core) coreCountByTeam[def.team] += 1;
    else towerCountByTeam[def.team] += 1;
    names.add(def.name);
  }
  return coreCountByTeam.blue === 1 && coreCountByTeam.red === 1 && towerCountByTeam.blue === 9 && towerCountByTeam.red === 9;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

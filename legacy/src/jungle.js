import { valleyCamps } from "./arenaLayout.generated.js";

export const jungleTypeConfigs = {
  small: {
    rewardCode: 1,
    hp: 470,
    attack: 42,
    range: 2.3,
    radius: 0.95,
    healthBarWidth: 1.9,
    barHeight: 2.45,
    xp: 70,
    gold: 70,
    respawnSeconds: 14,
    respawnRingRadius: 2.5,
    material: "neutral",
    color: 0xd5a560,
    miniColor: "#d5a560",
    reward: { kind: "heal", hp: 70, notice: "回复生命" },
  },
  qinglong: {
    rewardCode: 2,
    hp: 1050,
    attack: 64,
    range: 2.3,
    radius: 1.35,
    healthBarWidth: 3.0,
    barHeight: 3.25,
    xp: 70,
    gold: 70,
    respawnSeconds: 24,
    respawnRingRadius: 2.5,
    material: "blueBuff",
    color: 0x2e8fff,
    miniColor: "#2e8fff",
    reward: { kind: "blueBuff", duration: 18, energy: 35, ringRadius: 3.4, notice: "能量回复提升" },
  },
  xuanwu: {
    rewardCode: 2,
    hp: 1050,
    attack: 64,
    range: 2.3,
    radius: 1.35,
    healthBarWidth: 3.0,
    barHeight: 3.25,
    xp: 70,
    gold: 70,
    respawnSeconds: 24,
    respawnRingRadius: 2.5,
    material: "blackBuff",
    color: 0x273342,
    miniColor: "#273342",
    reward: { kind: "blueBuff", duration: 18, energy: 35, ringRadius: 3.4, notice: "能量回复提升" },
  },
  zhuque: {
    rewardCode: 3,
    hp: 1050,
    attack: 64,
    range: 2.3,
    radius: 1.35,
    healthBarWidth: 3.0,
    barHeight: 3.25,
    xp: 70,
    gold: 70,
    respawnSeconds: 24,
    respawnRingRadius: 2.5,
    material: "redBuff",
    color: 0xff5a32,
    miniColor: "#ff5a32",
    reward: { kind: "redBuff", duration: 18, ringRadius: 3.4, notice: "攻击附加伤害" },
  },
  baihu: {
    rewardCode: 3,
    hp: 1050,
    attack: 64,
    range: 2.3,
    radius: 1.35,
    healthBarWidth: 3.0,
    barHeight: 3.25,
    xp: 70,
    gold: 70,
    respawnSeconds: 24,
    respawnRingRadius: 2.5,
    material: "whiteBuff",
    color: 0xdbe6ea,
    miniColor: "#dbe6ea",
    reward: { kind: "redBuff", duration: 18, ringRadius: 3.4, notice: "攻击附加伤害" },
  },
  tyrant: {
    rewardCode: 4,
    hp: 1800,
    attack: 88,
    range: 2.8,
    radius: 2.1,
    healthBarWidth: 4.4,
    barHeight: 4.4,
    xp: 160,
    gold: 160,
    respawnSeconds: 36,
    respawnRingRadius: 4.2,
    material: "boss",
    color: 0x9b63ff,
    miniColor: "#9b63ff",
    reward: { kind: "maxHp", maxHp: 70, hp: 240, ringRadius: 4.6, notice: "生命上限提升" },
  },
  dragon: {
    rewardCode: 5,
    hp: 1800,
    attack: 88,
    range: 2.8,
    radius: 2.1,
    healthBarWidth: 4.4,
    barHeight: 4.4,
    xp: 160,
    gold: 160,
    respawnSeconds: 36,
    respawnRingRadius: 4.2,
    material: "boss",
    color: 0x2e8fff,
    miniColor: "#2e8fff",
    reward: { kind: "attack", attack: 16, fullEnergy: true, ringRadius: 4.8, notice: "攻击成长提升" },
  },
};

export const jungleCampLayout = valleyCamps.map(([x, z, reward], index) => {
  const type = reward === 1 ? "small" : reward === 2 ? (index % 2 ? "xuanwu" : "qinglong") : reward === 3 ? (index % 2 ? "zhuque" : "baihu") : reward === 4 ? "tyrant" : "dragon";
  const names = { small: "野区守卫", qinglong: "青龙", xuanwu: "玄武", zhuque: "朱雀", baihu: "白虎", tyrant: "裂地暴君", dragon: "苍穹古龙" };
  return { x: x / 2, z: z / 2, type, name: names[type], zone: x + z < 0 ? "西北野区" : "东南野区" };
});

export function jungleType(type) {
  return jungleTypeConfigs[type] || jungleTypeConfigs.small;
}

export function jungleRewardCode(type) {
  return jungleType(type).rewardCode || 0;
}

export function validateJungleConfig(layout = jungleCampLayout, configs = jungleTypeConfigs) {
  const types = Object.keys(configs);
  if (types.join(",") !== "small,qinglong,xuanwu,zhuque,baihu,tyrant,dragon") return false;
  const rewardCodes = new Set();
  for (const type of types) {
    const config = configs[type];
    if (!positiveNumber(config.rewardCode) || !positiveNumber(config.hp) || !positiveNumber(config.attack)) return false;
    if (!positiveNumber(config.range) || !positiveNumber(config.radius) || !positiveNumber(config.healthBarWidth)) return false;
    if (!positiveNumber(config.barHeight) || !positiveNumber(config.xp) || !positiveNumber(config.gold)) return false;
    if (!positiveNumber(config.respawnSeconds) || !positiveNumber(config.respawnRingRadius)) return false;
    if (!config.material || !Number.isInteger(config.color) || !config.miniColor || !config.reward?.kind) return false;
    rewardCodes.add(config.rewardCode);
  }
  const namesByZone = new Set();
  for (const camp of layout) {
    if (!camp || !types.includes(camp.type)) return false;
    if (!camp.name || !camp.zone || !Number.isFinite(camp.x) || !Number.isFinite(camp.z)) return false;
    const key = `${camp.zone}:${camp.name}:${camp.x}:${camp.z}`;
    if (namesByZone.has(key)) return false;
    namesByZone.add(key);
  }
  return layout.length === valleyCamps.length && layout.filter((camp) => camp.type === "small").length === 6 && rewardCodes.size === 5;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

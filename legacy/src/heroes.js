export const heroRoster = [
  {
    id: "armor-vanguard",
    archetype: "armor",
    name: "玄甲先锋",
    avatar: "铠",
    role: "fighter",
    culture: "原创动力装甲",
    color: 0xe8f6ff,
    accent: 0x47d4ff,
    hp: 900,
    attack: 78,
    speed: 12.2,
  },
  {
    id: "wujiang-breaker",
    archetype: "chu",
    name: "乌江破阵者",
    avatar: "楚",
    role: "fighter",
    culture: "楚汉战将",
    color: 0x4b1f16,
    accent: 0xd8a24a,
    hp: 980,
    attack: 86,
    speed: 10.8,
  },
  {
    id: "han-strategist",
    archetype: "han",
    name: "汉营策士",
    avatar: "汉",
    role: "mage",
    culture: "楚汉策士",
    color: 0x204b7a,
    accent: 0xf1d47b,
    hp: 720,
    attack: 66,
    speed: 11.4,
  },
  {
    id: "wagang-lancer",
    archetype: "tang",
    name: "瓦岗银枪",
    avatar: "唐",
    role: "assassin",
    culture: "隋唐骑将",
    color: 0x7d1f2b,
    accent: 0xe7e8ee,
    hp: 840,
    attack: 82,
    speed: 13.2,
  },
  {
    id: "hongmen-guard",
    archetype: "chu",
    name: "鸿门盾卫",
    avatar: "盾",
    role: "tank",
    culture: "楚汉护卫",
    color: 0x5a3322,
    accent: 0xffc45f,
    hp: 1040,
    attack: 64,
    speed: 9.8,
  },
  {
    id: "yuntai-crossbow",
    archetype: "han",
    name: "云台弩师",
    avatar: "弩",
    role: "marksman",
    culture: "汉营射手",
    color: 0x174069,
    accent: 0x9fdcff,
    hp: 680,
    attack: 88,
    speed: 11.2,
  },
  {
    id: "qinchuan-maces",
    archetype: "tang",
    name: "秦川双锏",
    avatar: "锏",
    role: "fighter",
    culture: "隋唐猛将",
    color: 0x6c1422,
    accent: 0xf1c76a,
    hp: 930,
    attack: 84,
    speed: 11.8,
  },
  {
    id: "ember-mech",
    archetype: "armor",
    name: "赤焰机兵",
    avatar: "机",
    role: "assassin",
    culture: "原创动力装甲",
    color: 0x3c4250,
    accent: 0xff6b34,
    hp: 860,
    attack: 90,
    speed: 11.5,
  },
  {
    id: "hedong-advisor",
    archetype: "han",
    name: "河东谋主",
    avatar: "谋",
    role: "support",
    culture: "楚汉策士",
    color: 0x1d5f54,
    accent: 0xe5ff9f,
    hp: 760,
    attack: 72,
    speed: 11.6,
  },
  {
    id: "thunder-ranger",
    archetype: "armor",
    name: "雷霆游侠",
    avatar: "雷",
    role: "marksman",
    culture: "原创动力装甲",
    color: 0x25315c,
    accent: 0x9ff3ff,
    hp: 800,
    attack: 86,
    speed: 12.8,
  },
];

export const defaultMatchHeroIds = {
  blue: ["armor-vanguard", "wujiang-breaker", "hongmen-guard", "yuntai-crossbow", "hedong-advisor"],
  red: ["han-strategist", "wagang-lancer", "qinchuan-maces", "ember-mech", "thunder-ranger"],
};

export const heroById = Object.fromEntries(heroRoster.map((hero) => [hero.id, hero]));

export function validateHeroRoster(roster = heroRoster, matchIds = defaultMatchHeroIds) {
  if (!Array.isArray(roster) || roster.length < 10) return false;
  const ids = new Set();
  const names = new Set();
  for (const hero of roster) {
    if (!hero || !hero.id || ids.has(hero.id)) return false;
    if (!hero.name || names.has(hero.name)) return false;
    if (!hero.avatar || !hero.culture || !hero.role) return false;
    if (!["armor", "chu", "han", "tang"].includes(hero.archetype)) return false;
    if (!isColor(hero.color) || !isColor(hero.accent)) return false;
    if (!positiveNumber(hero.hp) || !positiveNumber(hero.attack) || !positiveNumber(hero.speed)) return false;
    ids.add(hero.id);
    names.add(hero.name);
  }
  return ["blue", "red"].every((team) => {
    const idsForTeam = matchIds[team];
    return Array.isArray(idsForTeam) && idsForTeam.length >= 5 && idsForTeam.every((id) => ids.has(id));
  });
}

function isColor(value) {
  return Number.isInteger(value) && value >= 0x000000 && value <= 0xffffff;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

export const itemConfigs = [
  {
    id: "blade",
    name: "战刃",
    cost: 300,
    coreIndex: 0,
    bonuses: { attack: 24 },
  },
  {
    id: "armor",
    name: "战甲",
    cost: 280,
    coreIndex: 1,
    bonuses: { hp: 220 },
  },
  {
    id: "boots",
    name: "疾靴",
    cost: 220,
    coreIndex: 2,
    bonuses: { speed: 1.7 },
  },
];

export const itemById = Object.fromEntries(itemConfigs.map((item) => [item.id, item]));

export function itemButtonLabel(item) {
  return `${item.name} ${item.cost} · ${itemBonusLabel(item)}`;
}

export function applyItemToHero(hero, item) {
  const bonuses = item.bonuses || {};
  if (bonuses.attack) hero.attack += bonuses.attack;
  if (bonuses.hp) {
    hero.maxHp += bonuses.hp;
    hero.hp += bonuses.hp;
  }
  if (bonuses.speed) hero.speed += bonuses.speed;
}

export function validateItemConfig(items = itemConfigs) {
  const seen = new Set();
  for (const [index, item] of items.entries()) {
    if (!item.id || seen.has(item.id)) return false;
    if (!item.name || !Number.isFinite(item.cost) || item.cost <= 0) return false;
    if (item.coreIndex !== index) return false;
    seen.add(item.id);
  }
  return true;
}

function itemBonusLabel(item) {
  const bonuses = item.bonuses || {};
  const parts = [];
  if (bonuses.attack) parts.push(`攻击 +${bonuses.attack}`);
  if (bonuses.hp) parts.push(`生命 +${bonuses.hp}`);
  if (bonuses.speed) parts.push(`移速 +${bonuses.speed}`);
  return parts.join(" / ") || "属性提升";
}

export const skillConfigs = [
  {
    id: "dash",
    slot: "skill1",
    name: "突进",
    cooldownProp: "dashCd",
    energyCost: 24,
    cooldown: 5.6,
    range: 9.2,
    ringColor: 0x72e7ff,
    ringRadius: 2.2,
  },
  {
    id: "field",
    slot: "skill2",
    name: "护域",
    cooldownProp: "fieldCd",
    energyCost: 46,
    cooldown: 10,
    radius: 7.2,
    ringColor: 0xf8dc7a,
    ringRadius: 6.6,
    heal: { base: 120, levelScale: 18 },
    damage: { base: 130, levelScale: 22 },
  },
  {
    id: "ultimate",
    slot: "skill3",
    name: "天击",
    cooldownProp: "ultCd",
    energyCost: 62,
    cooldown: 18,
    range: 14,
    splashRadius: 4.6,
    ringColor: 0xd972ff,
    ringRadius: 5.4,
    damage: { base: 260, levelScale: 34 },
    splashDamage: { base: 120, levelScale: 18 },
  },
];

export const skillById = Object.fromEntries(skillConfigs.map((skill) => [skill.id, skill]));

export function skillValue(formula, level) {
  if (!formula) return 0;
  return formula.base + level * formula.levelScale;
}

export function validateSkillConfig(skills = skillConfigs) {
  const ids = new Set();
  const slots = new Set();
  for (const skill of skills) {
    if (!skill || !skill.id || ids.has(skill.id)) return false;
    if (!skill.slot || slots.has(skill.slot)) return false;
    if (!skill.name || !skill.cooldownProp) return false;
    if (!nonNegativeNumber(skill.energyCost) || !positiveNumber(skill.cooldown)) return false;
    if (skill.range !== undefined && !positiveNumber(skill.range)) return false;
    if (skill.radius !== undefined && !positiveNumber(skill.radius)) return false;
    if (skill.splashRadius !== undefined && !positiveNumber(skill.splashRadius)) return false;
    if (!Number.isInteger(skill.ringColor) || !positiveNumber(skill.ringRadius)) return false;
    if (skill.heal && !validFormula(skill.heal)) return false;
    if (skill.damage && !validFormula(skill.damage)) return false;
    if (skill.splashDamage && !validFormula(skill.splashDamage)) return false;
    ids.add(skill.id);
    slots.add(skill.slot);
  }
  return true;
}

function validFormula(formula) {
  return Number.isFinite(formula.base) && Number.isFinite(formula.levelScale);
}

function nonNegativeNumber(value) {
  return Number.isFinite(value) && value >= 0;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

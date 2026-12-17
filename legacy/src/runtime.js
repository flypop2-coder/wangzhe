export const renderRuntimeConfig = {
  maxPixelRatio: 2,
  camera: {
    fov: 46,
    near: 0.1,
    far: 420,
    offset: { x: 0, y: 34, z: 30 },
    targetOffset: { x: 0, y: 0.8, z: 0 },
    smoothingBase: 0.001,
  },
  sunShadowBounds: 160,
};

export const uiRuntimeConfig = {
  refreshIntervalSeconds: 0.18,
  fpsSampleMs: 500,
  combatLogLimit: 42,
};

export const debugRuntimeConfig = {
  metrics: {
    triangleScale: 1000,
    warningDrawCalls: 150,
    warningTriangles: 180000,
    visibleLogLimit: 5,
  },
};

export const trainingRuntimeConfig = {
  enemyOffset: { x: 5.5, z: 0 },
  lowHp: 90,
  lowHpUltimate: 180,
  startingGold: 620,
};

export const heroRuntimeConfig = {
  attackCooldown: 0.26,
  respawnSeconds: 2,
  recallCooldown: 8,
  recoverCooldown: 12,
  recoverHpRatio: 0.32,
  recoverEnergy: 45,
  energyRegen: 10,
  blueBuffEnergyRegen: 18,
  hpRegen: 3,
};

export const botRuntimeConfig = {
  attackCooldown: 0.78,
  laneMoveSpeedFactor: 0.45,
  fallbackLaneId: "mid",
  earlyGoalIndex: 1,
  pressureGoalIndex: 3,
};

export const visionRuntimeConfig = {
  bushRevealRadius: 18,
  assistRadius: 18,
};

export const objectiveRuntimeConfig = {
  towerDebugInsidePadding: 2.5,
  towerDebugOutsidePadding: 3.5,
};

export function cameraLerpAlpha(dt, config = renderRuntimeConfig.camera) {
  return 1 - Math.pow(config.smoothingBase, dt);
}

export function validateRuntimeConfig({
  render = renderRuntimeConfig,
  ui = uiRuntimeConfig,
  debug = debugRuntimeConfig,
  training = trainingRuntimeConfig,
  hero = heroRuntimeConfig,
  bot = botRuntimeConfig,
  vision = visionRuntimeConfig,
  objective = objectiveRuntimeConfig,
} = {}) {
  if (!positiveNumber(render.maxPixelRatio) || !positiveNumber(render.sunShadowBounds)) return false;
  if (!positiveNumber(render.camera?.fov) || !positiveNumber(render.camera?.near) || !positiveNumber(render.camera?.far)) return false;
  if (render.camera.near >= render.camera.far || !positiveNumber(render.camera?.smoothingBase) || render.camera.smoothingBase >= 1) return false;
  if (!validVector(render.camera?.offset) || !validVector(render.camera?.targetOffset)) return false;
  if (!positiveNumber(ui.refreshIntervalSeconds) || !positiveNumber(ui.fpsSampleMs) || !positiveNumber(ui.combatLogLimit)) return false;
  if (!positiveNumber(debug.metrics?.triangleScale) || !positiveNumber(debug.metrics?.warningDrawCalls)) return false;
  if (!positiveNumber(debug.metrics?.warningTriangles) || !positiveNumber(debug.metrics?.visibleLogLimit)) return false;
  if (!validVector2(training.enemyOffset) || !positiveNumber(training.lowHp) || !positiveNumber(training.lowHpUltimate)) return false;
  if (!positiveNumber(training.startingGold)) return false;
  if (!positiveNumber(hero.attackCooldown) || !positiveNumber(hero.respawnSeconds)) return false;
  if (!positiveNumber(hero.recallCooldown) || !positiveNumber(hero.recoverCooldown)) return false;
  if (!positiveNumber(hero.recoverHpRatio) || hero.recoverHpRatio > 1 || !positiveNumber(hero.recoverEnergy)) return false;
  if (!positiveNumber(hero.energyRegen) || !positiveNumber(hero.blueBuffEnergyRegen) || !positiveNumber(hero.hpRegen)) return false;
  if (!positiveNumber(bot.attackCooldown) || !positiveNumber(bot.laneMoveSpeedFactor)) return false;
  if (!bot.fallbackLaneId || !Number.isInteger(bot.earlyGoalIndex) || !Number.isInteger(bot.pressureGoalIndex)) return false;
  if (bot.earlyGoalIndex < 0 || bot.pressureGoalIndex < bot.earlyGoalIndex) return false;
  return positiveNumber(vision.bushRevealRadius) &&
    positiveNumber(vision.assistRadius) &&
    positiveNumber(objective.towerDebugInsidePadding) &&
    positiveNumber(objective.towerDebugOutsidePadding);
}

function validVector(vector) {
  return Number.isFinite(vector?.x) && Number.isFinite(vector?.y) && Number.isFinite(vector?.z);
}

function validVector2(vector) {
  return Number.isFinite(vector?.x) && Number.isFinite(vector?.z);
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

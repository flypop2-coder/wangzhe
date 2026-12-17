import assert from "node:assert/strict";
import { defaultMatchHeroIds, heroRoster, validateHeroRoster } from "../src/heroes.js";
import { itemButtonLabel, itemConfigs, validateItemConfig } from "../src/items.js";
import { jungleCampLayout, jungleRewardCode, jungleType, jungleTypeConfigs, validateJungleConfig } from "../src/jungle.js";
import { laneById, laneConfigs, minionConfig, validateLaneConfig } from "../src/lanes.js";
import { arenaConfig, decorativeBushScatter, jungleBushClusters, jungleGroundTriangles, jungleWallLayout, mirroredLayout, validateMapConfig } from "../src/map.js";
import { buildMatchReview, playerImpactScore } from "../src/matchReview.js";
import { buildMatchShare } from "../src/matchShare.js";
import { botRuntimeConfig, cameraLerpAlpha, debugRuntimeConfig, heroRuntimeConfig, objectiveRuntimeConfig, renderRuntimeConfig, trainingRuntimeConfig, uiRuntimeConfig, validateRuntimeConfig, visionRuntimeConfig } from "../src/runtime.js";
import { skillConfigs, skillValue, validateSkillConfig } from "../src/skills.js";
import { structureLayout, structureStatConfigs, validateStructureConfig } from "../src/structures.js";
import { projectileStyleForSource, projectileVfxConfig, ringVfxConfig, rustEventRingVfx, skillPreviewVfxConfig, validateVfxConfig } from "../src/vfx.js";

const rows = [
  { id: 1, team: "blue", name: "玄甲先锋", kills: 2, deaths: 0, assists: 4, gold: 1120, damageDealt: 1840, damageTaken: 1260 },
  { id: 2, team: "blue", name: "乌江破阵者", kills: 1, deaths: 1, assists: 2, gold: 940, damageDealt: 1120, damageTaken: 1500 },
  { id: 3, team: "blue", name: "鸿门盾卫", kills: 0, deaths: 1, assists: 5, gold: 860, damageDealt: 520, damageTaken: 2020 },
  { id: 4, team: "blue", name: "云台弩师", kills: 4, deaths: 0, assists: 1, gold: 1320, damageDealt: 2460, damageTaken: 430 },
  { id: 5, team: "blue", name: "河东谋主", kills: 1, deaths: 0, assists: 3, gold: 980, damageDealt: 1360, damageTaken: 620 },
  { id: 6, team: "red", name: "汉营策士", kills: 0, deaths: 2, assists: 1, gold: 760, damageDealt: 620, damageTaken: 1180 },
  { id: 7, team: "red", name: "瓦岗银枪", kills: 1, deaths: 2, assists: 0, gold: 820, damageDealt: 980, damageTaken: 1040 },
  { id: 8, team: "red", name: "秦川双锏", kills: 0, deaths: 1, assists: 1, gold: 770, damageDealt: 720, damageTaken: 990 },
  { id: 9, team: "red", name: "赤焰机兵", kills: 0, deaths: 2, assists: 0, gold: 730, damageDealt: 680, damageTaken: 880 },
  { id: 10, team: "red", name: "雷霆游侠", kills: 0, deaths: 1, assists: 1, gold: 790, damageDealt: 900, damageTaken: 760 },
];

const combatLog = [
  { type: "objective", message: "胜利：敌方核心已被摧毁", source: "web-client", event: "objective" },
  { type: "kill", message: "云台弩师 击败 雷霆游侠", source: "rust-core", event: "kill" },
  { type: "economy", message: "购买战刃，剩余金币 820", source: "web-client", event: "economy" },
];

const review = buildMatchReview({
  rows,
  combatLog,
  hero: { id: 1, name: "玄甲先锋" },
  winner: "blue",
});

assert.equal(review.teams.blue.gold, 5220);
assert.equal(review.teams.red.gold, 3870);
assert.equal(review.teams.blue.damageDealt, 7300);
assert.equal(review.teams.red.damageDealt, 3900);
assert.equal(review.eventCounts.kill, 1);
assert.equal(review.eventCounts.objective, 1);
assert.equal(review.eventCounts.economy, 1);
assert.equal(review.mvp.name, "云台弩师");
assert.equal(review.mvp.impact, playerImpactScore(rows[3]));
assert.equal(review.playerImpact, playerImpactScore(rows[0]));
assert.match(review.highlight, /蓝方/);
assert.match(review.advice, /优势路|参团率|无视野|中段/);
assert.deepEqual(review.coach.metrics, {
  killParticipation: 75,
  goldShare: 21,
  damageShare: 25,
  damageTakenShare: 22,
});
assert.ok(review.coach.tags.includes("高参团"));
assert.equal(review.coach.primaryAdvice, review.advice);

const share = buildMatchShare({
  result: "victory",
  timeSeconds: 632,
  score: { blue: 8, red: 1 },
  player: rows[0],
  teams: { blue: rows.filter((row) => row.team === "blue"), red: rows.filter((row) => row.team === "red") },
  review,
});

assert.match(share.title, /胜利 · 玄甲先锋 2\/0\/4/);
assert.match(share.text, /原创MOBA战报/);
assert.match(share.text, /AI教练 高参团/);
assert.match(share.text, /比分 蓝 8 : 红 1 · 用时 10:32/);
assert.ok(share.tags.includes("原创MOBA"));
assert.ok(share.tags.includes("MVP:云台弩师"));

assert.equal(validateItemConfig(), true);
assert.deepEqual(itemConfigs.map((item) => item.id), ["blade", "armor", "boots"]);
assert.deepEqual(itemConfigs.map((item) => item.coreIndex), [0, 1, 2]);
assert.deepEqual(itemConfigs.map(itemButtonLabel), [
  "战刃 300 · 攻击 +24",
  "战甲 280 · 生命 +220",
  "疾靴 220 · 移速 +1.7",
]);

assert.equal(validateHeroRoster(), true);
assert.equal(heroRoster.length, 10);
assert.equal(new Set(heroRoster.map((hero) => hero.id)).size, 10);
assert.equal(heroRoster[0].name, "玄甲先锋");
assert.equal(heroRoster[0].archetype, "armor");
assert.deepEqual(defaultMatchHeroIds.blue, ["armor-vanguard", "wujiang-breaker", "hongmen-guard", "yuntai-crossbow", "hedong-advisor"]);
assert.deepEqual(defaultMatchHeroIds.red, ["han-strategist", "wagang-lancer", "qinchuan-maces", "ember-mech", "thunder-ranger"]);

assert.equal(validateSkillConfig(), true);
assert.deepEqual(skillConfigs.map((skill) => skill.id), ["dash", "field", "ultimate"]);
assert.deepEqual(skillConfigs.map((skill) => skill.energyCost), [24, 46, 62]);
assert.deepEqual(skillConfigs.map((skill) => skill.cooldown), [5.6, 10, 18]);
assert.equal(skillValue(skillConfigs[1].damage, 3), 196);
assert.equal(skillValue(skillConfigs[2].splashDamage, 2), 156);

assert.equal(validateStructureConfig(), true);
assert.equal(structureLayout.length, 20);
assert.equal(structureLayout.filter((def) => def.team === "blue" && !def.core).length, 9);
assert.equal(structureLayout.filter((def) => def.team === "red" && !def.core).length, 9);
assert.deepEqual(Object.keys(structureStatConfigs), ["outer", "second", "high", "core"]);
assert.deepEqual(
  Object.fromEntries(Object.entries(structureStatConfigs).map(([tier, config]) => [tier, [config.hp, config.attack, config.range]])),
  { outer: [1200, 82, 28], second: [1450, 88, 30], high: [1700, 96, 32], core: [2600, 110, 34] },
);

assert.equal(validateJungleConfig(), true);
assert.equal(jungleCampLayout.length, 12);
assert.equal(jungleCampLayout.filter((camp) => camp.type === "small").length, 6);
assert.deepEqual(Object.keys(jungleTypeConfigs), ["small", "qinglong", "xuanwu", "zhuque", "baihu", "tyrant", "dragon"]);
assert.deepEqual([...new Set(Object.keys(jungleTypeConfigs).map(jungleRewardCode))].sort((a, b) => a - b), [1, 2, 3, 4, 5]);
assert.equal(jungleType("tyrant").respawnSeconds, 36);
assert.equal(jungleType("dragon").gold, 160);
assert.equal(jungleType("qinglong").reward.energy, 35);
assert.equal(jungleType("small").reward.hp, 70);

assert.equal(validateLaneConfig(), true);
assert.deepEqual(laneConfigs.map((lane) => lane.id), ["top", "mid", "bottom"]);
assert.deepEqual(laneConfigs.map((lane) => lane.name), ["上路", "中路", "下路"]);
assert.equal(laneConfigs.every((lane) => lane.points.length === 5), true);
assert.deepEqual(laneById("mid").points[2], { x: 0, z: 0 });
assert.deepEqual(laneById("missing").id, "mid");
assert.deepEqual(
  Object.fromEntries(Object.entries(minionConfig).filter(([, value]) => Number.isFinite(value))),
  {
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
  },
);
assert.equal(minionConfig.spawnOffsets.length, minionConfig.waveSizePerLane);

assert.equal(validateMapConfig(), true);
assert.deepEqual([arenaConfig.width, arenaConfig.height], [112, 112]);
assert.equal(arenaConfig.river.rotation, -0.62);
assert.equal(jungleGroundTriangles.length, 4);
assert.equal(jungleGroundTriangles.every((triangle) => triangle.points.length === 3), true);
assert.equal(jungleWallLayout.length, 228);
assert.equal(mirroredLayout(jungleWallLayout).length, 228);
assert.equal(jungleBushClusters.length, 6);
assert.equal(mirroredLayout(jungleBushClusters).length, 12);
assert.equal(decorativeBushScatter.count, 34);
assert.equal(decorativeBushScatter.count, arenaConfig.decorativeBushCount);

assert.equal(validateVfxConfig(), true);
assert.equal(projectileStyleForSource({ kind: "hero" }).speed, 34);
assert.equal(projectileStyleForSource({ kind: "hero", player: false }).speed, 29);
assert.equal(projectileStyleForSource({ kind: "structure" }).radius, 0.22);
assert.equal(projectileVfxConfig.heightOffset.structure, 3);
assert.equal(ringVfxConfig.durationSeconds, 0.55);
assert.equal(ringVfxConfig.hit.targetPadding, 0.6);
assert.equal(skillPreviewVfxConfig.opacity, 0.28);
assert.equal(skillPreviewVfxConfig.markerYOffset, 0.16);
assert.equal(skillPreviewVfxConfig.lineWidth, 0.42);
assert.equal(skillPreviewVfxConfig.segments, 72);
assert.equal(skillPreviewVfxConfig.impactMarkerRadius, 1.15);
assert.equal(skillPreviewVfxConfig.targetMarkerRadius, 1.05);
assert.equal(skillPreviewVfxConfig.maxTargetMarkers, 6);
assert.equal(rustEventRingVfx.recover.color, 0x35e878);
assert.equal(rustEventRingVfx.victory.radius, 5.0);

assert.equal(validateRuntimeConfig(), true);
assert.equal(renderRuntimeConfig.camera.fov, 46);
assert.equal(renderRuntimeConfig.camera.offset.y, 34);
assert.equal(renderRuntimeConfig.maxPixelRatio, 2);
assert.equal(uiRuntimeConfig.refreshIntervalSeconds, 0.18);
assert.equal(uiRuntimeConfig.combatLogLimit, 42);
assert.equal(debugRuntimeConfig.metrics.triangleScale, 1000);
assert.equal(debugRuntimeConfig.metrics.warningDrawCalls, 150);
assert.equal(debugRuntimeConfig.metrics.warningTriangles, 180000);
assert.equal(debugRuntimeConfig.metrics.visibleLogLimit, 5);
assert.deepEqual(trainingRuntimeConfig.enemyOffset, { x: 5.5, z: 0 });
assert.equal(trainingRuntimeConfig.lowHp, 90);
assert.equal(trainingRuntimeConfig.lowHpUltimate, 180);
assert.equal(trainingRuntimeConfig.startingGold, 620);
assert.equal(trainingRuntimeConfig.lowHp < trainingRuntimeConfig.lowHpUltimate, true);
assert.equal(trainingRuntimeConfig.startingGold >= itemConfigs[0].cost + itemConfigs[1].cost, true);
assert.deepEqual([heroRuntimeConfig.attackCooldown, heroRuntimeConfig.recallCooldown, heroRuntimeConfig.recoverCooldown], [0.26, 8, 12]);
assert.equal(botRuntimeConfig.attackCooldown, 0.78);
assert.equal(botRuntimeConfig.laneMoveSpeedFactor, 0.45);
assert.equal(visionRuntimeConfig.bushRevealRadius, 18);
assert.equal(visionRuntimeConfig.assistRadius, 18);
assert.deepEqual(objectiveRuntimeConfig, {
  towerDebugInsidePadding: 2.5,
  towerDebugOutsidePadding: 3.5,
});
assert.ok(cameraLerpAlpha(0.016) > 0);

console.log("Web match report smoke passed.");

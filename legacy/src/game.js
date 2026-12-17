import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { valleyArcs, valleyStrokes } from "./arenaLayout.generated.js";
import { getRustCore, initRustCore, rustCoreReady } from "./rustCoreAdapter.js";
import { defaultMatchHeroIds, heroById, heroRoster, validateHeroRoster } from "./heroes.js";
import { applyItemToHero, itemButtonLabel, itemById, itemConfigs, validateItemConfig } from "./items.js";
import { jungleCampLayout, jungleRewardCode as jungleRewardCodeForType, jungleType, validateJungleConfig } from "./jungle.js";
import { laneConfigs, minionConfig, validateLaneConfig } from "./lanes.js";
import { arenaConfig, decorativeBushScatter, jungleBushClusters, jungleGroundTriangles, jungleWallLayout, mirroredLayout, validateMapConfig } from "./map.js";
import { botRuntimeConfig, cameraLerpAlpha, debugRuntimeConfig, heroRuntimeConfig, objectiveRuntimeConfig, renderRuntimeConfig, trainingRuntimeConfig, uiRuntimeConfig, validateRuntimeConfig, visionRuntimeConfig } from "./runtime.js";
import { skillById, skillConfigs, skillValue, validateSkillConfig } from "./skills.js";
import { structureLayout, structureStats, validateStructureConfig } from "./structures.js";
import { hitRingColor, hitRingRadius, projectileStyleForSource, projectileVfxConfig, ringVfxConfig, rustEventRingVfx, skillPreviewVfxConfig, validateVfxConfig } from "./vfx.js";
import { buildMatchReview } from "./matchReview.js";
import { buildMatchShare } from "./matchShare.js";

const canvas = document.querySelector("#game");
const miniMapHost = document.querySelector("#miniMap");
const mini = document.createElement("canvas");
const miniCtx = mini.getContext("2d");
miniMapHost.append(mini);

const ui = {
  hp: document.querySelector("#hpBar"),
  energy: document.querySelector("#energyBar"),
  stats: document.querySelector("#stats"),
  timer: document.querySelector("#timer"),
  blueScore: document.querySelector("#blueScore"),
  redScore: document.querySelector("#redScore"),
  notice: document.querySelector("#notice"),
  joystick: document.querySelector("#joystick"),
  stick: document.querySelector("#stick"),
  avatar: document.querySelector("#avatar"),
  heroName: document.querySelector("#heroName"),
  gold: document.querySelector("#gold"),
  shop: document.querySelector("#shop"),
  shopItemsHost: document.querySelector("#shopItems"),
  shopOpen: document.querySelector("#shopOpen"),
  shopClose: document.querySelector("#shopClose"),
  shopItems: [],
  playerStats: document.querySelector("#playerStats"),
  debugToggle: document.querySelector("#debugToggle"),
  debugPanel: document.querySelector("#debugPanel"),
  debugMetrics: document.querySelector("#debugMetrics"),
  combatLog: document.querySelector("#combatLog"),
  attack: document.querySelector("#attack"),
  recall: document.querySelector("#recall"),
  recover: document.querySelector("#recover"),
  skill1: document.querySelector("#skill1"),
  skill2: document.querySelector("#skill2"),
  skill3: document.querySelector("#skill3"),
  matchResult: document.querySelector("#matchResult"),
  resultKicker: document.querySelector("#resultKicker"),
  resultTitle: document.querySelector("#resultTitle"),
  resultReason: document.querySelector("#resultReason"),
  resultTime: document.querySelector("#resultTime"),
  resultScore: document.querySelector("#resultScore"),
  resultKda: document.querySelector("#resultKda"),
  resultGold: document.querySelector("#resultGold"),
  resultBoard: document.querySelector("#resultBoard"),
  resultReview: document.querySelector("#resultReview"),
  resultShare: document.querySelector("#resultShare"),
  resultTimeline: document.querySelector("#resultTimeline"),
  resultExport: document.querySelector("#resultExport"),
  resultRestart: document.querySelector("#resultRestart"),
};

const TEAM = {
  blue: { base: 0x42cfff, dark: 0x124c8c, glow: "#7ee4ff" },
  red: { base: 0xff5c5c, dark: 0x8c2020, glow: "#ff9b8d" },
  neutral: { base: 0xcaa86a, dark: 0x5b4630, glow: "#ffd892" },
};

const MAP_SCALE = 2;

function v(x, y, z) {
  return new THREE.Vector3(x * MAP_SCALE, y, z * MAP_SCALE);
}

function fountain(team, slot = 0) {
  const offsets = [v(0, 0, 0), v(2.6, 0, -1.8), v(-2.4, 0, 1.7), v(4.1, 0, 1.6), v(-4.1, 0, -1.4)];
  const base = team === "blue" ? v(-53, 0, 53) : v(53, 0, -53);
  return base.add(offsets[slot % offsets.length]);
}

const arena = { w: arenaConfig.width * MAP_SCALE, h: arenaConfig.height * MAP_SCALE };
const lanes = laneConfigs.map((lane) => ({ ...lane, points: lane.points.map((point) => v(point.x, 0, point.z)) }));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071019);
scene.fog = new THREE.Fog(0x071019, 150, 320);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, renderRuntimeConfig.maxPixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const camera = new THREE.PerspectiveCamera(renderRuntimeConfig.camera.fov, innerWidth / innerHeight, renderRuntimeConfig.camera.near, renderRuntimeConfig.camera.far);
const cameraTarget = new THREE.Vector3();

scene.add(new THREE.HemisphereLight(0xa9d9ff, 0x193114, 1.9));
const sun = new THREE.DirectionalLight(0xfff1c2, 2.4);
sun.position.set(-30, 55, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -renderRuntimeConfig.sunShadowBounds;
sun.shadow.camera.right = renderRuntimeConfig.sunShadowBounds;
sun.shadow.camera.top = renderRuntimeConfig.sunShadowBounds;
sun.shadow.camera.bottom = -renderRuntimeConfig.sunShadowBounds;
scene.add(sun);

const state = {
  time: 0,
  last: performance.now(),
  waveTimer: 0,
  blueKills: 0,
  redKills: 0,
  winner: null,
  input: { x: 0, z: 0, active: false },
  entities: [],
  structures: [],
  walls: [],
  bushes: [],
  projectiles: [],
  effects: [],
  skillPreview: { skillId: null, meshes: [] },
  combatLog: [],
  debugOpen: true,
  fps: 0,
  frames: 0,
  fpsTime: performance.now(),
  uiAccumulator: 0,
};

let CORE_SNAPSHOT_STRIDE = 27;
let CORE_EVENT_STRIDE = 9;
const CORE_EVENT = {
  attack: 1,
  damage: 2,
  dash: 3,
  field: 4,
  ultimate: 5,
  recall: 6,
  recover: 7,
  levelUp: 8,
  victory: 9,
  buyItem: 10,
};

const materials = {
  grass: new THREE.MeshStandardMaterial({ color: 0x163822, roughness: 0.95 }),
  lane: new THREE.MeshStandardMaterial({ color: 0x7d6844, roughness: 0.88 }),
  river: new THREE.MeshStandardMaterial({ color: 0x164c66, roughness: 0.45, metalness: 0.05 }),
  bush: new THREE.MeshStandardMaterial({ color: 0x235a32, roughness: 1 }),
  blue: new THREE.MeshStandardMaterial({ color: TEAM.blue.base, roughness: 0.48, metalness: 0.08 }),
  red: new THREE.MeshStandardMaterial({ color: TEAM.red.base, roughness: 0.48, metalness: 0.08 }),
  neutral: new THREE.MeshStandardMaterial({ color: TEAM.neutral.base, roughness: 0.7 }),
  blueBuff: new THREE.MeshStandardMaterial({ color: 0x2e8fff, emissive: 0x123766, emissiveIntensity: 0.32, roughness: 0.5 }),
  redBuff: new THREE.MeshStandardMaterial({ color: 0xff5a32, emissive: 0x661a10, emissiveIntensity: 0.32, roughness: 0.5 }),
  blackBuff: new THREE.MeshStandardMaterial({ color: 0x273342, emissive: 0x0d1824, emissiveIntensity: 0.25, roughness: 0.58 }),
  whiteBuff: new THREE.MeshStandardMaterial({ color: 0xdbe6ea, emissive: 0x6f8792, emissiveIntensity: 0.25, roughness: 0.4 }),
  boss: new THREE.MeshStandardMaterial({ color: 0x9b63ff, emissive: 0x2d1466, emissiveIntensity: 0.35, roughness: 0.5 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x44505a, roughness: 0.92 }),
  white: new THREE.MeshStandardMaterial({ color: 0xeafaff, roughness: 0.28, metalness: 0.12 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd36c, emissive: 0x332100, roughness: 0.36 }),
  hpBack: new THREE.MeshBasicMaterial({ color: 0x111923, depthTest: false }),
  hpFrontBlue: new THREE.MeshBasicMaterial({ color: 0x42cfff, depthTest: false }),
  hpFrontRed: new THREE.MeshBasicMaterial({ color: 0xff6464, depthTest: false }),
  hpFrontNeutral: new THREE.MeshBasicMaterial({ color: 0x35e878, depthTest: false }),
  towerRange: new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
};

const hero = createHero(heroById[defaultMatchHeroIds.blue[0]], "blue", fountain("blue", 0), true);
const matchHeroes = [
  hero,
  createHero(heroById[defaultMatchHeroIds.blue[1]], "blue", fountain("blue", 1)),
  createHero(heroById[defaultMatchHeroIds.blue[2]], "blue", fountain("blue", 2)),
  createHero(heroById[defaultMatchHeroIds.blue[3]], "blue", fountain("blue", 3)),
  createHero(heroById[defaultMatchHeroIds.blue[4]], "blue", fountain("blue", 4)),
  createHero(heroById[defaultMatchHeroIds.red[0]], "red", fountain("red", 0)),
  createHero(heroById[defaultMatchHeroIds.red[1]], "red", fountain("red", 1)),
  createHero(heroById[defaultMatchHeroIds.red[2]], "red", fountain("red", 2)),
  createHero(heroById[defaultMatchHeroIds.red[3]], "red", fountain("red", 3)),
  createHero(heroById[defaultMatchHeroIds.red[4]], "red", fountain("red", 4)),
];
matchHeroes.forEach((entity, index) => {
  entity.coreId = index + 1;
  state.entities.push(entity);
});

buildArena();
createStructures();
createFountains();
createNeutralCamps();
spawnWave();
resize();
renderShopItems();
installDebugHooks();
requestAnimationFrame(loop);
bootRustCore();
pushCombatLog("system", "三路 5v5 调试日志已启动");
finishDebugMatchFromUrl();
runDebugVisionFromUrl();
runDebugRustEventsFromUrl();
runDebugConfigFromUrl();
runDebugSkillPreviewFromUrl();
runDebugMetricsFromUrl();
runDebugTrainingFromUrl();
runDebugObjectiveFromUrl();
runDebugStructureLogFromUrl();
runDebugReportFromUrl();

async function bootRustCore() {
  try {
    await initRustCore();
    const core = getRustCore();
    if (typeof core.snapshot_stride === "function") CORE_SNAPSHOT_STRIDE = core.snapshot_stride();
    if (typeof core.event_stride === "function") CORE_EVENT_STRIDE = core.event_stride();
    if (typeof core.set_player_controlled === "function") core.set_player_controlled(hero.coreId || 1, true);
    syncExistingEntitiesToRust();
    if (!state.winner) ui.notice.textContent = "Rust 规则核心已接入";
    pushCombatLog("system", "Rust 规则核心已接入，Web 侧同步快照和事件");
    runDebugTrainingAfterRustFromUrl();
  } catch (error) {
    console.warn("Rust WASM core unavailable, using JS fallback.", error);
    pushCombatLog("system", "Rust WASM 不可用，使用 JS 回退规则");
  }
}

function syncExistingEntitiesToRust() {
  const core = getRustCore();
  core.clear_non_heroes();
  for (const structure of state.structures) mapEntityToRust(structure);
  for (const entity of state.entities) {
    if (!entity.coreId && (entity.kind === "minion" || entity.kind === "jungle")) mapEntityToRust(entity);
  }
}

function mapEntityToRust(entity) {
  if (!rustCoreReady() || entity.coreId) return entity.coreId;
  const core = getRustCore();
  if (entity.kind === "structure") {
    entity.coreId = core.spawn_structure(teamCode(entity.team), entity.pos.x, entity.pos.z, Boolean(entity.core), entity.range, entity.attack, entity.maxHp);
  } else if (entity.kind === "minion") {
    entity.coreId = core.spawn_minion(teamCode(entity.team), entity.pos.x, entity.pos.z);
  } else if (entity.kind === "jungle") {
    entity.coreId = core.spawn_jungle(entity.pos.x, entity.pos.z, entity.radius, entity.maxHp, entity.attack, jungleRewardCode(entity));
  }
  return entity.coreId;
}

function jungleRewardCode(entity) {
  if (entity.kind === "jungle") return jungleRewardCodeForType(entity.campType);
  return 0;
}

function teamCode(team) {
  if (team === "red") return 1;
  if (team === "neutral") return 2;
  return 0;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const dpr = Math.min(devicePixelRatio || 1, renderRuntimeConfig.maxPixelRatio);
  mini.width = Math.floor((miniMapHost.clientWidth || 132) * dpr);
  mini.height = Math.floor((miniMapHost.clientHeight || 132) * dpr);
  miniCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

addEventListener("resize", resize);

function createHero(profile, team, pos, player = false) {
  const mesh = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: profile.color, roughness: 0.35, metalness: profile.archetype === "armor" ? 0.55 : 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: profile.accent, emissive: profile.archetype === "armor" ? profile.accent : 0x000000, emissiveIntensity: profile.archetype === "armor" ? 0.35 : 0, roughness: 0.42 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 1.7, 6, 16), mainMat);
  body.castShadow = true;
  body.position.y = 1.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), accentMat);
  head.position.y = 2.6;
  head.castShadow = true;
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.15, 4, 8), mainMat);
  leftArm.position.set(-0.82, 1.55, 0);
  leftArm.rotation.z = -0.28;
  leftArm.castShadow = true;
  const rightArm = leftArm.clone();
  rightArm.position.x = 0.82;
  rightArm.rotation.z = 0.28;
  const weapon = buildHeroWeapon(profile.archetype, accentMat);
  weapon.position.set(1.15, 1.65, 0.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 36), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  mesh.add(body, head, leftArm, rightArm, weapon, ring);
  if (profile.archetype === "tang") mesh.add(buildHorseSilhouette(accentMat));
  scene.add(mesh);

  return {
    kind: "hero",
    team,
    profile,
    player,
    mesh,
    pos: pos.clone(),
    spawnPos: pos.clone(),
    radius: 1.15,
    hp: profile.hp,
    maxHp: profile.hp,
    energy: 100,
    maxEnergy: 100,
    level: 1,
    xp: 0,
    xpNext: 120,
    speed: profile.speed,
    attack: profile.attack,
    gold: 500,
    equipment: [],
    kills: 0,
    deaths: 0,
    assists: 0,
    damageDealt: 0,
    damageTaken: 0,
    range: 8.4,
    attackCd: 0,
    dashCd: 0,
    fieldCd: 0,
    ultCd: 0,
    recallCd: 0,
    recoverCd: 0,
    blueBuff: 0,
    redBuff: 0,
    respawnTimer: 0,
    aiCd: 0,
    healthBar: createHealthBar(team, 2.6),
    barHeight: 3.8,
  };
}

function createHealthBar(team, width) {
  const group = new THREE.Group();
  group.renderOrder = 20;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.22), materials.hpBack);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.08, 0.14), healthMaterial(team));
  front.position.z = 0.01;
  group.add(back, front);
  group.userData.front = front;
  group.userData.fullWidth = width - 0.08;
  scene.add(group);
  return group;
}

function healthMaterial(team) {
  if (team === "blue") return materials.hpFrontBlue;
  if (team === "neutral") return materials.hpFrontNeutral;
  return materials.hpFrontRed;
}

function buildHeroWeapon(id, mat) {
  const group = new THREE.Group();
  if (id === "armor") {
    const cannon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.15), mat);
    cannon.rotation.x = Math.PI / 2;
    group.add(cannon);
    return group;
  }
  if (id === "han") {
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.82), mat);
    tablet.rotation.z = 0.35;
    group.add(tablet);
    return group;
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), mat);
  shaft.rotation.z = Math.PI / 2.8;
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 8), mat);
  blade.position.set(0.95, 0.34, 0);
  blade.rotation.z = -0.95;
  group.add(shaft, blade);
  return group;
}

function buildHorseSilhouette(mat) {
  const horse = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.62), mat);
  body.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), mat);
  head.position.set(0.95, 1.02, 0);
  horse.add(body, head);
  return horse;
}

function buildArena() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(arena.w, arena.h, 1, 1), materials.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const river = new THREE.Mesh(new THREE.PlaneGeometry(arenaConfig.river.width * MAP_SCALE, arenaConfig.river.depth * MAP_SCALE), materials.river);
  river.rotation.x = -Math.PI / 2;
  river.rotation.z = arenaConfig.river.rotation;
  river.position.y = 0.012;
  scene.add(river);

  for (const triangle of jungleGroundTriangles) {
    const [a, b, c] = triangle.points.map((point) => v(point.x, 0, point.z));
    scene.add(createTriangleGround(a, b, c, triangle.color));
  }
  createJungleWalls();
  createJungleBushClusters();

  for (const lane of lanes) drawLane(lane.points);

  for (let i = 0; i < decorativeBushScatter.count; i += 1) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + (i % 4) * 0.35, 0), materials.bush);
    const x = (((i * decorativeBushScatter.xStep) % decorativeBushScatter.modulus) - decorativeBushScatter.offset) * MAP_SCALE;
    const z = (((i * decorativeBushScatter.zStep) % decorativeBushScatter.modulus) - decorativeBushScatter.offset) * MAP_SCALE;
    bush.position.set(x, 0.75, z);
    bush.scale.y = 0.55;
    bush.castShadow = true;
    scene.add(bush);
    state.bushes.push({ x, z, radius: (decorativeBushScatter.baseRadius + (i % decorativeBushScatter.radiusCycle) * decorativeBushScatter.radiusStep) * MAP_SCALE, mesh: bush });
  }
}

function closestWallPoint(x, z, wall) {
  const dx = wall.bx - wall.ax, dz = wall.bz - wall.az;
  const t = clamp(((x - wall.ax) * dx + (z - wall.az) * dz) / Math.max(.00001, dx * dx + dz * dz), 0, 1);
  return { x: wall.ax + dx * t, z: wall.az + dz * t };
}

function createJungleWalls() {
  for (const wall of mirroredLayout(jungleWallLayout)) state.walls.push({
    ...wall, ax: wall.ax * MAP_SCALE, az: wall.az * MAP_SCALE,
    bx: wall.bx * MAP_SCALE, bz: wall.bz * MAP_SCALE, radius: wall.radius * MAP_SCALE,
  });
  const loader = new GLTFLoader();
  const assets = [new URL("../android/app/src/main/assets/arena/ruin-crescent.glb", import.meta.url),
    new URL("../android/app/src/main/assets/arena/rock-ridge.glb", import.meta.url),
    new URL("../android/app/src/main/assets/arena/rock-moss.glb", import.meta.url)];
  Promise.all(assets.map((url) => loader.loadAsync(url.href))).then(([ruin, ridge, moss]) => {
    function place(source, x, z, sx, sy, yaw) {
      const model = source.scene.clone(true); model.position.set(x, -.05, z); model.scale.set(sx, sy, sx); model.rotation.y = yaw;
      model.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } }); scene.add(model);
    }
    for (const [x, z, radius, angle, height] of valleyArcs) place(ruin, x, z, radius / 5.1, height / 4, -angle * Math.PI / 180);
    let sample = 0;
    for (const stroke of valleyStrokes.filter((stroke) => !stroke.arc)) {
      for (let i = 1; i < stroke.points.length; i += 1) {
        const [ax, az] = stroke.points[i - 1], [bx, bz] = stroke.points[i];
        const count = Math.ceil(Math.hypot(bx - ax, bz - az) / (stroke.radius * 1.15));
        for (let k = 0; k <= count; k += 1) {
          const t = k / count; sample += 1;
          place(sample % 2 ? ridge : moss, ax + (bx - ax) * t, az + (bz - az) * t, stroke.radius / 2.2, stroke.height / 2.8, sample * 2.39996);
        }
      }
    }
  }).catch((error) => { console.error("Unable to load authored valley assets", error); ui.notice.textContent = "峡谷模型载入失败，请刷新页面"; });
}

function createJungleBushClusters() {
  for (const cluster of mirroredLayout(jungleBushClusters)) createBushCluster(cluster);
}

function createBushCluster({ x, z, count }) {
  const center = v(x, 0, z);
  state.bushes.push({ x: center.x, z: center.z, radius: 5.6 * MAP_SCALE });
  for (let i = 0; i < count; i += 1) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (i % 3) * 0.22, 0), materials.bush);
    const angle = (i / count) * Math.PI * 2;
    const radius = 1.2 + (i % 2) * 0.9;
    bush.position.set((x + Math.cos(angle) * radius) * MAP_SCALE, 0.78, (z + Math.sin(angle) * radius) * MAP_SCALE);
    bush.scale.set(1.25, 0.58, 0.95);
    bush.castShadow = true;
    scene.add(bush);
  }
}

function createTriangleGround(a, b, c, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    a.x, 0.026, a.z,
    b.x, 0.026, b.z,
    c.x, 0.026, c.z,
  ], 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

function drawLane(points) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const start = points[i];
    const end = points[i + 1];
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const len = start.distanceTo(end);
    const laneMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, len), materials.lane);
    laneMesh.rotation.x = -Math.PI / 2;
    laneMesh.rotation.z = Math.atan2(end.x - start.x, end.z - start.z);
    laneMesh.position.set(mid.x, 0.018, mid.z);
    laneMesh.receiveShadow = true;
    scene.add(laneMesh);
  }
}

function createStructures() {
  for (const def of structureLayout) {
    const entity = createStructure(def);
    state.structures.push(entity);
  }
}

function createStructure(def) {
  const { team, name, tier = "outer" } = def;
  const core = Boolean(def.core);
  const pos = v(def.x, 0, def.z);
  const stats = structureStats(tier);
  const group = new THREE.Group();
  const mat = materials[team];
  const base = new THREE.Mesh(new THREE.CylinderGeometry(core ? 2.4 : 1.8, core ? 3.2 : 2.35, core ? 3.4 : 1.1, 10), mat);
  base.position.y = core ? 1.7 : 0.55;
  base.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(core ? 1.6 : 1.05, core ? 1.95 : 1.25, core ? 2.4 : 4.8, 10), mat);
  shaft.position.y = core ? 3.4 : 3.0;
  shaft.castShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(core ? 2.1 : 1.55, core ? 1.7 : 1.2, core ? 0.75 : 0.9, 10), materials.gold);
  crown.position.y = core ? 4.8 : 5.85;
  crown.castShadow = true;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(core ? 1.5 : 0.75, core ? 1.2 : 1.4, 10), materials.gold);
  spire.position.y = core ? 5.75 : 7.0;
  spire.castShadow = true;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(core ? 1.45 : 0.82), materials.gold);
  crystal.position.y = core ? 6.55 : 7.8;
  crystal.castShadow = true;
  const banners = [];
  for (let i = 0; i < 4; i += 1) {
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.48), mat);
    const a = (i / 4) * Math.PI * 2;
    banner.position.set(Math.cos(a) * (core ? 2.6 : 1.9), 2.1, Math.sin(a) * (core ? 2.6 : 1.9));
    banner.rotation.y = a;
    banner.castShadow = true;
    banners.push(banner);
  }
  group.add(base, shaft, crown, spire, crystal, ...banners);
  group.position.copy(pos);
  scene.add(group);
  const range = stats.range;
  const rangeMesh = new THREE.Mesh(new THREE.RingGeometry(range - 0.35, range, 96), materials.towerRange);
  rangeMesh.rotation.x = -Math.PI / 2;
  rangeMesh.position.copy(pos).add(new THREE.Vector3(0, 0.09, 0));
  rangeMesh.visible = false;
  scene.add(rangeMesh);
  const entity = {
    kind: "structure",
    team,
    name,
    mesh: group,
    pos,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    attack: stats.attack,
    range,
    cooldown: stats.cooldown,
    cd: 0,
    core,
    tier,
    healthBar: createHealthBar(team, stats.healthBarWidth),
    barHeight: stats.barHeight,
    rangeMesh,
  };
  mapEntityToRust(entity);
  return entity;
}

function createFountains() {
  for (const team of ["blue", "red"]) {
    const pos = fountain(team, 0);
    const group = new THREE.Group();
    const mat = materials[team];
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.45, 24), mat);
    pool.position.y = 0.22;
    pool.castShadow = true;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.12, 24), materials.river);
    water.position.y = 0.52;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 16), new THREE.MeshStandardMaterial({ color: team === "blue" ? 0x72e7ff : 0xff8d8d, emissive: team === "blue" ? 0x1a7aa0 : 0x8a2222, emissiveIntensity: 0.75, transparent: true, opacity: 0.78 }));
    beam.position.y = 2.1;
    group.add(pool, water, beam);
    group.position.copy(pos);
    scene.add(group);
  }
}

function createNeutralCamps() {
  for (const camp of jungleCampLayout) state.entities.push(createMinion("neutral", v(camp.x, 0, camp.z), null, true, camp.type, camp.name, camp.zone));
}

function createMinion(team, pos, lane, neutral = false, campType = "small", campName = "野怪", campZone = "", coreId = null) {
  const group = new THREE.Group();
  const mat = neutral ? campMaterial(campType) : materials[team];
  if (neutral) return createJungleCamp(group, mat, pos, campType, campName, campZone);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 0.58), mat);
  body.position.y = 0.84;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), mat);
  head.position.y = 1.48;
  head.castShadow = true;
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.22), mat);
  leftLeg.position.set(-0.22, 0.27, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.22;
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.12), materials.white);
  shield.position.set(-0.52, 0.9, 0.2);
  shield.rotation.y = -0.25;
  shield.castShadow = true;
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8), mat);
  spear.position.set(0.48, 1.0, 0.12);
  spear.rotation.z = -0.7;
  spear.castShadow = true;
  const helmet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.38, 4), mat);
  helmet.position.y = 1.86;
  helmet.rotation.y = Math.PI / 4;
  helmet.castShadow = true;
  group.add(body, head, leftLeg, rightLeg, shield, spear, helmet);
  group.position.copy(pos);
  scene.add(group);
  const entity = {
    kind: neutral ? "jungle" : "minion",
    team,
    mesh: group,
    pos: pos.clone(),
    lane,
    waypoint: 0,
    radius: minionConfig.radius,
    hp: minionConfig.hp,
    maxHp: minionConfig.hp,
    speed: minionConfig.speed,
    attack: minionConfig.attack,
    range: minionConfig.range,
    attackCooldown: minionConfig.attackCooldown,
    cd: Math.random() * 0.8,
    campType,
    campName,
    spawnPos: pos.clone(),
    respawnTimer: 0,
    healthBar: createHealthBar(team, minionConfig.healthBarWidth),
    barHeight: minionConfig.barHeight,
    coreId,
  };
  mapEntityToRust(entity);
  return entity;
}

function campMaterial(campType) {
  return materials[jungleType(campType).material] || materials.neutral;
}

function createJungleCamp(group, mat, pos, campType, campName, campZone) {
  const boss = campType === "tyrant" || campType === "dragon";
  const beast = campType !== "small";
  const config = jungleType(campType);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(boss ? 1.55 : beast ? 1.15 : 0.75, boss ? 3.1 : beast ? 2 : 1.25, 6, 14), mat);
  body.position.y = boss ? 1.8 : beast ? 1.35 : 1.05;
  body.rotation.z = boss && campType === "dragon" ? Math.PI / 2 : 0;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(boss ? 0.82 : beast ? 0.56 : 0.34, 14, 10), mat);
  head.position.set(boss ? 1.9 : 0, boss ? 2.45 : beast ? 2.42 : 1.9, 0);
  head.castShadow = true;
  group.add(body, head);

  if (campType === "qinglong" || campType === "dragon") addDragonParts(group, mat, boss);
  else if (campType === "zhuque") addBirdParts(group, mat);
  else if (campType === "xuanwu") addTurtleParts(group, mat);
  else if (campType === "baihu") addTigerParts(group, mat);
  else if (campType === "tyrant") addTyrantParts(group, mat);
  else addSmallWildParts(group, mat);

  const aura = new THREE.Mesh(new THREE.TorusGeometry(boss ? 2.8 : beast ? 1.75 : 1.0, 0.06, 8, 40), mat);
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.14;
  group.add(aura);
  group.position.copy(pos);
  scene.add(group);

  const entity = {
    kind: "jungle",
    team: "neutral",
    mesh: group,
    pos: pos.clone(),
    lane: null,
    waypoint: 0,
    radius: config.radius,
    hp: config.hp,
    maxHp: config.hp,
    speed: 0,
    attack: config.attack,
    range: config.range,
    cd: Math.random() * 0.8,
    campType,
    campName,
    campZone,
    spawnPos: pos.clone(),
    respawnTimer: 0,
    healthBar: createHealthBar("neutral", config.healthBarWidth),
    barHeight: config.barHeight,
  };
  mapEntityToRust(entity);
  return entity;
}

function addDragonParts(group, mat, boss) {
  for (let i = 0; i < (boss ? 5 : 3); i += 1) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(boss ? 0.26 : 0.18, boss ? 0.7 : 0.48, 8), mat);
    spine.position.set(-1.2 + i * 0.6, boss ? 3.1 : 2.55, 0);
    spine.castShadow = true;
    group.add(spine);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, boss ? 3.2 : 1.9, 8), mat);
  tail.position.set(boss ? -2.4 : -1.25, boss ? 1.3 : 1.05, 0);
  tail.rotation.z = Math.PI / 2.5;
  tail.castShadow = true;
  group.add(tail);
}

function addBirdParts(group, mat) {
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.2, 4), mat);
    wing.position.set(side * 1.25, 1.65, 0);
    wing.rotation.z = side * 1.2;
    wing.castShadow = true;
    group.add(wing);
  }
}

function addTurtleParts(group, mat) {
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 8), mat);
  shell.scale.set(1.35, 0.48, 1.05);
  shell.position.y = 1.6;
  shell.castShadow = true;
  group.add(shell);
}

function addTigerParts(group, mat) {
  for (const side of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 8), mat);
    claw.position.set(side * 0.78, 0.7, 0.75);
    claw.rotation.x = Math.PI / 2;
    claw.castShadow = true;
    group.add(claw);
  }
}

function addTyrantParts(group, mat) {
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 8), mat);
    horn.position.set(side * 0.55, 3.05, 0.15);
    horn.rotation.z = side * 0.55;
    horn.castShadow = true;
    group.add(horn);
  }
}

function addSmallWildParts(group, mat) {
  const earA = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.46, 8), mat);
  earA.position.set(-0.24, 2.14, 0);
  const earB = earA.clone();
  earB.position.x = 0.24;
  group.add(earA, earB);
}

function spawnWave() {
  for (const lane of lanes) {
    for (const def of minionConfig.spawnOffsets) {
      const offset = new THREE.Vector3(def.x, 0, def.z);
      state.entities.push(createMinion("blue", laneSpawnPoint(lane, "blue").add(offset), lane));
      state.entities.push(createMinion("red", laneSpawnPoint(lane, "red").sub(offset), lane));
    }
  }
}

function laneSpawnPoint(lane, team) {
  const points = team === "blue" ? lane.points : [...lane.points].reverse();
  const dir = points[1].clone().sub(points[0]).normalize();
  return points[0].clone().addScaledVector(dir, minionConfig.spawnForwardOffset);
}

function loop(now) {
  const dt = Math.min(0.033, (now - state.last) / 1000);
  state.last = now;
  updateFps(now);
  update(dt);
  render();
  requestAnimationFrame(loop);
}

function updateFps(now) {
  state.frames += 1;
  const elapsed = now - state.fpsTime;
  if (elapsed < uiRuntimeConfig.fpsSampleMs) return;
  state.fps = Math.round((state.frames * 1000) / elapsed);
  state.frames = 0;
  state.fpsTime = now;
}

function update(dt) {
  if (rustCoreReady()) getRustCore().tick(dt);
  if (!state.winner) state.time += dt;
  state.waveTimer += dt;
  if (state.waveTimer > minionConfig.waveInterval && !state.winner) {
    state.waveTimer = 0;
    if (!rustCoreReady()) spawnWave();
  }
  updateHero(dt);
  updateUnits(dt);
  updateStructures(dt);
  updateProjectiles(dt);
  syncEntitiesFromRustSnapshot();
  playRustCombatEvents();
  updateVision();
  updateSkillPreview();
  updateEffects(dt);
  cleanupDead();
  updateCamera(dt);
  updateHealthBars();
  state.uiAccumulator += dt;
  updateUi(state.uiAccumulator >= uiRuntimeConfig.refreshIntervalSeconds);
  if (state.uiAccumulator >= uiRuntimeConfig.refreshIntervalSeconds) state.uiAccumulator = 0;
}

function syncEntitiesFromRustSnapshot() {
  if (!rustCoreReady() || typeof getRustCore().snapshot_numbers !== "function") return;
  const values = getRustCore().snapshot_numbers();
  for (let i = 0; i < values.length; i += CORE_SNAPSHOT_STRIDE) {
    const coreId = values[i];
    let entity = findEntityByCoreId(coreId);
    if (!entity) entity = createEntityFromRustSnapshot(values, i);
    if (!entity) continue;
    entity.hp = values[i + 3];
    entity.maxHp = values[i + 4];
    entity.pos.set(values[i + 10], 0, values[i + 11]);
    if (entity.kind === "hero") {
      entity.gold = values[i + 5];
      entity.kills = values[i + 6];
      entity.deaths = values[i + 7];
      entity.assists = values[i + 8];
      entity.blueBuff = values[i + 13];
      entity.redBuff = values[i + 14];
      entity.energy = values[i + 15];
      entity.maxEnergy = values[i + 16];
      entity.attackCd = values[i + 17];
      entity.dashCd = values[i + 18];
      entity.fieldCd = values[i + 19];
      entity.ultCd = values[i + 20];
      entity.level = values[i + 21];
      entity.xp = values[i + 22];
      entity.xpNext = values[i + 23];
      entity.respawnTimer = values[i + 24];
      entity.damageDealt = CORE_SNAPSHOT_STRIDE > 25 ? values[i + 25] || 0 : entity.damageDealt || 0;
      entity.damageTaken = CORE_SNAPSHOT_STRIDE > 26 ? values[i + 26] || 0 : entity.damageTaken || 0;
    }
    const stateCode = values[i + 12];
    const visible = entity.hp > 0 && stateCode !== 4 && stateCode !== 5;
    entity.mesh.userData.hiddenByState = !visible;
    entity.mesh.visible = visible && isVisibleToPlayer(entity);
    if (entity.healthBar) entity.healthBar.visible = entity.mesh.visible;
    syncEntityMesh(entity);
  }
}

function createEntityFromRustSnapshot(values, i) {
  const kind = values[i + 1];
  if (kind !== 1) return null;
  const team = teamNameFromCode(values[i + 2]);
  const pos = new THREE.Vector3(values[i + 10], 0, values[i + 11]);
  const entity = createMinion(team, pos, null, false, "small", "兵线", "", values[i]);
  state.entities.push(entity);
  return entity;
}

function teamNameFromCode(value) {
  if (value === 1) return "red";
  if (value === 2) return "neutral";
  return "blue";
}

function updateHero(dt) {
  if (rustCoreReady() && hero.coreId) {
    if (!state.winner && alive(hero)) moveEntity(hero, state.input.x * hero.speed * dt, state.input.z * hero.speed * dt);
    syncEntityMesh(hero);
    return;
  }
  if (!alive(hero)) {
    updateRespawn(hero, dt);
    return;
  }
  hero.attackCd = Math.max(0, hero.attackCd - dt);
  hero.dashCd = Math.max(0, hero.dashCd - dt);
  hero.fieldCd = Math.max(0, hero.fieldCd - dt);
  hero.ultCd = Math.max(0, hero.ultCd - dt);
  hero.recallCd = Math.max(0, hero.recallCd - dt);
  hero.recoverCd = Math.max(0, hero.recoverCd - dt);
  hero.blueBuff = Math.max(0, hero.blueBuff - dt);
  hero.redBuff = Math.max(0, hero.redBuff - dt);
  hero.energy = Math.min(hero.maxEnergy, hero.energy + dt * (hero.blueBuff > 0 ? heroRuntimeConfig.blueBuffEnergyRegen : heroRuntimeConfig.energyRegen));
  hero.hp = Math.min(hero.maxHp, hero.hp + dt * heroRuntimeConfig.hpRegen);
  if (!state.winner) {
    moveEntity(hero, state.input.x * hero.speed * dt, state.input.z * hero.speed * dt);
  }
  syncEntityMesh(hero);
}

function updateUnits(dt) {
  for (const unit of state.entities) {
    if (unit === hero || state.winner) continue;
    if (rustCoreReady() && unit.coreId) {
      syncEntityMesh(unit);
      continue;
    }
    if (unit.kind === "hero" && !alive(unit)) {
      updateRespawn(unit, dt);
      continue;
    }
    if (unit.kind === "jungle" && !alive(unit)) {
      updateJungleRespawn(unit, dt);
      continue;
    }
    if (!alive(unit)) continue;
    if (unit.kind === "hero") {
      updateBotHero(unit, dt);
      syncEntityMesh(unit);
      continue;
    }
    unit.cd = Math.max(0, unit.cd - dt);
    const target = nearestEnemy(unit, unit.kind === "jungle" ? 4 : 9.5);
    if (target && distance(unit, target) <= unit.range + target.radius) {
      if (unit.cd <= 0) {
        unit.cd = unit.kind === "jungle" ? 1.35 : unit.attackCooldown;
        dealDamage(target, unit.attack, unit);
      }
    } else if (unit.kind === "minion") {
      moveAlongLane(unit, dt);
    }
    syncEntityMesh(unit);
  }
}

function updateJungleRespawn(unit, dt) {
  unit.respawnTimer = Math.max(0, unit.respawnTimer - dt);
  if (unit.respawnTimer > 0) return;
  unit.hp = unit.maxHp;
  unit.pos.copy(unit.spawnPos);
  unit.mesh.visible = true;
  if (unit.healthBar) unit.healthBar.visible = true;
  unit.removed = false;
  addRing(unit.pos, campColor(unit.campType), jungleType(unit.campType).respawnRingRadius);
}

function updateRespawn(unit, dt) {
  unit.respawnTimer = Math.max(0, unit.respawnTimer - dt);
  if (unit.respawnTimer > 0) return;
  unit.hp = unit.maxHp;
  unit.energy = unit.maxEnergy;
  unit.pos.copy(unit.spawnPos);
  unit.mesh.visible = true;
  if (unit.healthBar) unit.healthBar.visible = true;
  unit.removed = false;
  addRing(unit.pos, unit.team === "blue" ? TEAM.blue.base : TEAM.red.base, ringVfxConfig.recover.radius);
}

function updateBotHero(unit, dt) {
  unit.attackCd = Math.max(0, unit.attackCd - dt);
  unit.aiCd = Math.max(0, unit.aiCd - dt);
  unit.blueBuff = Math.max(0, unit.blueBuff - dt);
  unit.redBuff = Math.max(0, unit.redBuff - dt);
  const target = nearestEnemy(unit, unit.range);
  if (target && unit.attackCd <= 0) {
    unit.attackCd = botRuntimeConfig.attackCooldown;
    fireProjectile(unit, target, unit.attack);
    return;
  }
  const midLane = lanes.find((lane) => lane.id === botRuntimeConfig.fallbackLaneId) || lanes[1];
  const homeLane = unit.team === "blue" ? midLane.points : [...midLane.points].reverse();
  const goal = homeLane[unit.aiCd > 0 ? botRuntimeConfig.earlyGoalIndex : Math.min(botRuntimeConfig.pressureGoalIndex, homeLane.length - 1)];
  const dir = goal.clone().sub(unit.pos);
  dir.y = 0;
  if (dir.lengthSq() > 1) {
    dir.normalize();
    moveEntity(unit, dir.x * unit.speed * botRuntimeConfig.laneMoveSpeedFactor * dt, dir.z * unit.speed * botRuntimeConfig.laneMoveSpeedFactor * dt);
    unit.mesh.rotation.y = Math.atan2(dir.x, dir.z);
  }
}

function moveAlongLane(unit, dt) {
  const points = unit.team === "blue" ? unit.lane.points : [...unit.lane.points].reverse();
  const goal = points[Math.min(unit.waypoint + 1, points.length - 1)];
  const dir = goal.clone().sub(unit.pos);
  if (dir.length() < 1.2) unit.waypoint = Math.min(unit.waypoint + 1, points.length - 2);
  dir.y = 0;
  if (dir.lengthSq() > 0.01) {
    dir.normalize();
    const steer = obstacleAwareDirection(unit, dir);
    const moved = moveEntity(unit, steer.x * unit.speed * dt, steer.z * unit.speed * dt);
    if (!moved) avoidObstacle(unit, steer, unit.speed * dt * 1.25);
    unit.mesh.rotation.y = Math.atan2(steer.x, steer.z);
  }
}

function obstacleAwareDirection(unit, baseDir) {
  const steer = baseDir.clone();
  for (const structure of state.structures) {
    if (!alive(structure)) continue;
    const away = unit.pos.clone().sub(structure.pos);
    away.y = 0;
    const d = away.length();
    const avoidRadius = structure.radius + unit.radius + 9;
    if (d > 0.01 && d < avoidRadius) steer.addScaledVector(away.normalize(), (avoidRadius - d) / avoidRadius * 2.2);
  }
  for (const wall of state.walls) {
    const closest = closestWallPoint(unit.pos.x, unit.pos.z, wall);
    const closestX = closest.x, closestZ = closest.z;
    const away = new THREE.Vector3(unit.pos.x - closestX, 0, unit.pos.z - closestZ);
    const d = away.length();
    const avoidRadius = unit.radius + wall.radius + 5.5;
    if (d > 0.01 && d < avoidRadius) steer.addScaledVector(away.normalize(), (avoidRadius - d) / avoidRadius * 1.8);
  }
  if (steer.lengthSq() < 0.001) return baseDir;
  return steer.normalize();
}

function updateStructures(dt) {
  for (const tower of state.structures) {
    if (tower.rangeMesh) tower.rangeMesh.visible = alive(tower) && hero.pos.distanceTo(tower.pos) < tower.range + 16;
    if (!alive(tower) || state.winner) continue;
    tower.cd = Math.max(0, tower.cd - dt);
    if (rustCoreReady() && tower.coreId) {
      continue;
    }
    tryFireTowerProjectile(tower);
  }
}

function tryFireTowerProjectile(tower, { forceWeb = false } = {}) {
  if (!forceWeb && rustCoreReady() && tower.coreId) return { skipped: true, reason: "rust-authoritative" };
  const snapshot = towerTargetSnapshot(tower);
  if (!snapshot.target || tower.cd > 0) return { ...snapshot, fired: false };
  tower.cd = tower.cooldown;
  fireProjectile(tower, snapshot.target, tower.attack);
  return { ...snapshot, fired: true };
}

function towerTargetSnapshot(tower) {
  const target = nearestEnemy(tower, tower.range);
  const targetDistance = target ? distance(tower, target) : Infinity;
  return {
    tower,
    target,
    targetDistance,
    inRange: Boolean(target && targetDistance <= tower.range),
    cooldownReady: tower.cd <= 0,
  };
}

function findEntityByCoreId(coreId) {
  return [...state.entities, ...state.structures].find((entity) => entity.coreId === coreId);
}

function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    if (!alive(p.target)) {
      p.done = true;
      scene.remove(p.mesh);
      continue;
    }
    const target = p.target.pos.clone().add(new THREE.Vector3(0, p.target.kind === "structure" ? 2.2 : 1.1, 0));
    const dir = target.sub(p.mesh.position);
    if (dir.length() < 0.55) {
      if (p.applyOnHit) dealDamage(p.target, p.damage, p.source);
      p.done = true;
      scene.remove(p.mesh);
    } else {
      dir.normalize();
      p.mesh.position.addScaledVector(dir, p.speed * dt);
    }
  }
  state.projectiles = state.projectiles.filter((p) => !p.done);
}

function playRustCombatEvents() {
  if (!rustCoreReady() || typeof getRustCore().drain_events_numbers !== "function") return;
  const values = getRustCore().drain_events_numbers();
  for (let i = 0; i < values.length; i += CORE_EVENT_STRIDE) {
    const kind = values[i];
    const source = findEntityByCoreId(values[i + 1]);
    const target = findEntityByCoreId(values[i + 2]);
    const killed = values[i + 4] > 0;
    const pos = new THREE.Vector3(values[i + 5], 0, values[i + 6]);
    const radius = values[i + 7];
    if (kind === CORE_EVENT.attack && source && target) {
      fireProjectile(source, target, values[i + 3], false);
      continue;
    }
    if (kind === CORE_EVENT.damage) {
      const hitPos = target ? target.pos : pos;
      addRing(hitPos, hitRingColor(source?.team), hitRingRadius(target, radius));
      if (target) {
        const amount = Math.max(0, Math.round(values[i + 3]));
        if (killed) {
          handleRustKill(source, target, amount);
        } else if (shouldLogDamageEvent(source, target)) {
          pushCombatLog("system", `${entityLabel(source)} 对 ${entityLabel(target)} 造成 ${amount} 伤害`, {
            source: "rust-core",
            event: "damage",
            sourceId: source?.coreId || 0,
            targetId: target.coreId || 0,
            amount,
          });
        }
      }
      continue;
    }
    if (kind === CORE_EVENT.dash) {
      addRing(pos, rustEventRingVfx.dash.color, radius || rustEventRingVfx.dash.radius);
      if (source === hero) pushCombatLog("system", "释放突进", rustEventMeta("dash", source, target));
    }
    else if (kind === CORE_EVENT.field) {
      addRing(pos, rustEventRingVfx.field.color, radius || rustEventRingVfx.field.radius);
      if (source === hero) pushCombatLog("system", "释放护域", rustEventMeta("field", source, target));
    }
    else if (kind === CORE_EVENT.ultimate) {
      addRing(pos, rustEventRingVfx.ultimate.color, radius || rustEventRingVfx.ultimate.radius);
      if (source === hero) pushCombatLog("system", "释放天击", rustEventMeta("ultimate", source, target));
    }
    else if (kind === CORE_EVENT.recall) {
      addRing(pos, rustEventRingVfx.recall.color, radius || rustEventRingVfx.recall.radius);
      if (source === hero) {
        ui.notice.textContent = "回城完成：返回泉水";
        pushCombatLog("system", "回城完成", rustEventMeta("recall", source, target));
      }
    } else if (kind === CORE_EVENT.recover) {
      addRing(pos, rustEventRingVfx.recover.color, radius || rustEventRingVfx.recover.radius);
      if (source === hero) {
        ui.notice.textContent = "恢复：回复生命与能量";
        pushCombatLog("system", "恢复生命与能量", rustEventMeta("recover", source, target));
      }
    } else if (kind === CORE_EVENT.levelUp) {
      addRing(pos, rustEventRingVfx.levelUp.color, radius || rustEventRingVfx.levelUp.radius);
      if (source === hero) {
        ui.notice.textContent = `升级：Lv.${Math.floor(hero.level)}`;
        pushCombatLog("economy", `升级到 Lv.${Math.floor(hero.level)}`, rustEventMeta("level_up", source, target));
      }
    } else if (kind === CORE_EVENT.victory) {
      addRing(pos, source?.team === "blue" ? TEAM.blue.base : TEAM.red.base, radius || rustEventRingVfx.victory.radius);
      if (source) finishMatch(source.team);
    } else if (kind === CORE_EVENT.buyItem) {
      addRing(pos, rustEventRingVfx.recover.color, radius || rustEventRingVfx.recover.radius);
      if (source === hero) {
        const itemIndex = Math.max(0, Math.round(values[i + 8]));
        const item = itemConfigs[itemIndex];
        const cost = Math.max(0, Math.round(values[i + 3]));
        ui.notice.textContent = item ? `购买${item.name}成功` : "装备购买成功";
        pushCombatLog(
          "economy",
          item ? `购买${item.name}，消耗金币 ${cost}` : `购买装备，消耗金币 ${cost}`,
          rustEventMeta("buy_item", source, target, { amount: cost, itemIndex }),
        );
      }
    }
  }
}

function rustEventMeta(event, source, target, extra = {}) {
  return {
    source: "rust-core",
    event,
    sourceId: source?.coreId || 0,
    targetId: target?.coreId || 0,
    ...extra,
  };
}

function handleRustKill(source, target, amount = 0) {
  if (!source || !target) return;
  if (!rustCoreReady()) {
    if (source.team === "blue") state.blueKills += 1;
    if (source.team === "red") state.redKills += 1;
  }
  if (shouldLogKillEvent(source, target)) {
    const suffix = amount > 0 ? `（${amount}伤害）` : "";
    if (target.kind === "structure") {
      logStructureDestroyed(source, target, { source: "rust-core", amount, suffix });
    } else {
      pushCombatLog("kill", `${entityLabel(source)} 击败 ${entityLabel(target)}${suffix}`, rustEventMeta("kill", source, target, { amount }));
    }
  }
  if (target.kind === "hero") {
    target.respawnTimer = heroRuntimeConfig.respawnSeconds;
    ui.notice.textContent = target === hero ? `英雄阵亡，${heroRuntimeConfig.respawnSeconds} 秒后泉水复活` : `${target.profile.name} 将在泉水复活`;
  }
  if (target.core) {
    finishMatch(source.team);
  }
}

function logStructureDestroyed(source, target, { source: logSource = "web-client", amount = 0, suffix = "" } = {}) {
  if (!source || !target || target.kind !== "structure") return false;
  if (target.objectiveLogged) return false;
  target.objectiveLogged = true;
  const laneHint = target.core ? "核心" : target.tier ? structureTierName(target.tier) : "防御塔";
  pushCombatLog("objective", `${entityLabel(source)} 摧毁 ${entityLabel(target)}${suffix}`, {
    source: logSource,
    event: target.core ? "core_destroyed" : "structure_destroyed",
    sourceId: source.coreId || 0,
    targetId: target.coreId || 0,
    amount,
    objectiveTier: laneHint,
  });
  return true;
}

function structureTierName(tier) {
  if (tier === "outer") return "一塔";
  if (tier === "second") return "二塔";
  if (tier === "high") return "高地塔";
  if (tier === "core") return "核心";
  return "防御塔";
}

function updateEffects(dt) {
  for (const effect of state.effects) {
    effect.age += dt;
    effect.mesh.scale.setScalar(1 + effect.age * ringVfxConfig.scaleRate);
    effect.mesh.material.opacity = Math.max(0, 1 - effect.age * ringVfxConfig.scaleRate);
  }
  for (const effect of state.effects.filter((e) => e.age > ringVfxConfig.durationSeconds)) scene.remove(effect.mesh);
  state.effects = state.effects.filter((e) => e.age <= ringVfxConfig.durationSeconds);
}

function cleanupDead() {
  for (const entity of [...state.entities, ...state.structures]) {
    if (entity.hp <= 0 && entity.kind !== "hero" && !entity.removed) {
      entity.removed = true;
      entity.mesh.visible = false;
      if (entity.healthBar) {
        entity.healthBar.visible = false;
        if (entity.kind === "minion") scene.remove(entity.healthBar);
      }
    }
  }
  state.entities = state.entities.filter((e) => e.kind === "hero" || e.kind === "jungle" || alive(e));
}

function updateHealthBars() {
  for (const entity of [...state.entities, ...state.structures]) {
    if (!entity.healthBar) continue;
    const visible = alive(entity) && entity.mesh.visible;
    entity.healthBar.visible = visible;
    if (!visible) continue;
    entity.healthBar.position.copy(entity.pos).add(new THREE.Vector3(0, entity.barHeight || 2.8, 0));
    entity.healthBar.quaternion.copy(camera.quaternion);
    const ratio = clamp(entity.hp / entity.maxHp, 0, 1);
    const front = entity.healthBar.userData.front;
    const fullWidth = entity.healthBar.userData.fullWidth;
    front.scale.x = ratio;
    front.position.x = -fullWidth * (1 - ratio) / 2;
  }
}

function updateVision() {
  for (const entity of [...state.entities, ...state.structures]) {
    entity.visibleToPlayer = isVisibleToPlayer(entity);
    if (!entity.mesh || !alive(entity)) continue;
    const stateHidden = entity.mesh.userData.hiddenByState === true;
    entity.mesh.visible = !stateHidden && entity.visibleToPlayer;
  }
}

function updateCamera(dt) {
  const cameraOffset = renderRuntimeConfig.camera.offset;
  const targetOffset = renderRuntimeConfig.camera.targetOffset;
  const alpha = cameraLerpAlpha(dt);
  const desired = hero.pos.clone().add(new THREE.Vector3(cameraOffset.x, cameraOffset.y, cameraOffset.z));
  camera.position.lerp(desired, alpha);
  cameraTarget.lerp(hero.pos.clone().add(new THREE.Vector3(targetOffset.x, targetOffset.y, targetOffset.z)), alpha);
  camera.lookAt(cameraTarget);
}

function updateUi(refreshPanel = false) {
  syncMatchStateFromRust();
  const matchRunning = !state.winner;
  ui.avatar.textContent = hero.profile.avatar;
  ui.heroName.textContent = `${hero.profile.name} · ${hero.profile.culture}`;
  ui.gold.textContent = `金币 ${Math.floor(hero.gold)}`;
  ui.hp.style.width = `${(hero.hp / hero.maxHp) * 100}%`;
  ui.energy.style.width = `${(hero.energy / hero.maxEnergy) * 100}%`;
  const buffs = `${hero.blueBuff > 0 ? " 蓝" : ""}${hero.redBuff > 0 ? " 红" : ""}`;
  ui.stats.textContent = alive(hero) ? `Lv.${hero.level} ${Math.floor(hero.xp)} / ${hero.xpNext}${buffs}` : `复活中 ${hero.respawnTimer.toFixed(1)}s`;
  ui.blueScore.textContent = state.blueKills;
  ui.redScore.textContent = state.redKills;
  const minutes = Math.floor(state.time / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.time % 60).toString().padStart(2, "0");
  ui.timer.textContent = `${minutes}:${seconds}`;
  ui.attack.disabled = !matchRunning || !alive(hero) || hero.attackCd > 0;
  for (const skill of skillConfigs) {
    ui[skill.slot].disabled = !matchRunning || !alive(hero) || hero[skill.cooldownProp] > 0 || hero.energy < skill.energyCost;
  }
  ui.recall.disabled = !matchRunning || !alive(hero) || hero.recallCd > 0;
  ui.recover.disabled = !matchRunning || !alive(hero) || hero.recoverCd > 0;
  updateActionButton(ui.attack, "普攻", hero.attackCd, 0);
  for (const skill of skillConfigs) updateActionButton(ui[skill.slot], skill.name, hero[skill.cooldownProp], skill.energyCost);
  updateActionButton(ui.recall, "回城", hero.recallCd, 0);
  updateActionButton(ui.recover, "恢复", hero.recoverCd, 0);
  for (const button of ui.shopItems) button.disabled = !matchRunning || hero.gold < itemById[button.dataset.item].cost;
  renderMatchResult();
  if (refreshPanel) {
    renderPlayerStats();
    renderDebugPanel();
  }
}

function renderDebugPanel() {
  ui.debugPanel.classList.toggle("collapsed", !state.debugOpen);
  ui.debugToggle.setAttribute("aria-pressed", String(state.debugOpen));
  const metrics = collectDebugMetrics();
  ui.debugMetrics.textContent = formatDebugMetrics(metrics);
  ui.combatLog.innerHTML = state.combatLog.map((entry) => (
    `<div class="log-row log-${entry.type}"><span class="log-time">${escapeHtml(entry.time)}</span><span>${escapeHtml(entry.message)}</span></div>`
  )).join("");
}

function collectDebugMetrics() {
  const aliveEntities = state.entities.filter((entity) => !entity.removed);
  const aliveStructures = state.structures.filter((entity) => !entity.removed);
  const visibleEntities = [...aliveEntities, ...aliveStructures].filter((entity) => entity.mesh?.visible).length;
  const nearestTarget = nearestEnemy(hero, hero.range);
  const calls = renderer.info.render.calls;
  const triangles = renderer.info.render.triangles;
  return {
    fps: state.fps || 0,
    core: rustCoreReady() ? "Rust" : "JS",
    entities: aliveEntities.length,
    structures: aliveStructures.length,
    visibleEntities,
    projectiles: state.projectiles.length,
    effects: state.effects.length,
    skillPreviewMeshes: state.skillPreview.meshes.length,
    drawCalls: calls,
    triangles,
    triangleK: Math.round(triangles / debugRuntimeConfig.metrics.triangleScale),
    warnings: {
      drawCalls: calls > debugRuntimeConfig.metrics.warningDrawCalls,
      triangles: triangles > debugRuntimeConfig.metrics.warningTriangles,
    },
    player: {
      alive: alive(hero),
      hp: Math.round(hero.hp),
      maxHp: Math.round(hero.maxHp),
      energy: Math.round(hero.energy),
      maxEnergy: Math.round(hero.maxEnergy),
      target: nearestTarget ? entityLabel(nearestTarget) : "无",
      cooldowns: Object.fromEntries(skillConfigs.map((skill) => [skill.id, Number(hero[skill.cooldownProp].toFixed(2))])),
    },
  };
}

function formatDebugMetrics(metrics) {
  const warning = metrics.warnings.drawCalls || metrics.warnings.triangles ? " · 性能警告" : "";
  return [
    `FPS ${metrics.fps || "--"}`,
    metrics.core,
    `实体 ${metrics.entities + metrics.structures}`,
    `可见 ${metrics.visibleEntities}`,
    `投射 ${metrics.projectiles}`,
    `特效 ${metrics.effects}`,
    `DC ${metrics.drawCalls}`,
    `Tri ${metrics.triangleK}k${warning}`,
    `目标 ${metrics.player.target}`,
  ].join(" · ");
}

function pushCombatLog(type, message, meta = {}) {
  const minutes = Math.floor(state.time / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.time % 60).toString().padStart(2, "0");
  const entry = {
    type,
    time: `${minutes}:${seconds}`,
    message,
    source: meta.source || "web-client",
    event: meta.event || type,
    sourceId: meta.sourceId || 0,
    targetId: meta.targetId || 0,
    amount: meta.amount || 0,
  };
  if (meta.objectiveTier) entry.objectiveTier = meta.objectiveTier;
  if (Number.isFinite(meta.itemIndex)) entry.itemIndex = meta.itemIndex;
  state.combatLog.unshift(entry);
  if (state.combatLog.length > uiRuntimeConfig.combatLogLimit) state.combatLog.length = uiRuntimeConfig.combatLogLimit;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function entityLabel(entity) {
  if (!entity) return "未知单位";
  if (entity.profile?.name) return entity.profile.name;
  if (entity.core) return entity.team === "blue" ? "蓝方核心" : "红方核心";
  if (entity.kind === "structure") return `${entity.team === "blue" ? "蓝方" : "红方"}防御塔`;
  if (entity.kind === "jungle") return entity.campName || "野怪";
  if (entity.kind === "minion") return entity.team === "blue" ? "蓝方小兵" : "红方小兵";
  return entity.name || "单位";
}

function shouldLogDamageEvent(source, target) {
  if (!source || !target) return false;
  if (source.kind === "structure" && target.team === "neutral") return false;
  return target === hero || source === hero || source.kind === "structure";
}

function shouldLogKillEvent(source, target) {
  if (!source || !target) return false;
  return target.kind === "hero" || target.core || source === hero || target === hero;
}

function updateActionButton(button, label, cooldown, energyCost) {
  const cd = Math.max(0, cooldown || 0);
  const lacksEnergy = energyCost > 0 && hero.energy < energyCost;
  if (button.textContent) button.textContent = "";
  button.dataset.label = label;
  button.dataset.meta = cd > 0 ? cd.toFixed(cd >= 10 ? 0 : 1) : lacksEnergy ? `${energyCost}能量` : "";
  button.setAttribute("aria-label", button.dataset.meta ? `${label} ${button.dataset.meta}` : label);
}

function syncMatchStateFromRust() {
  if (!rustCoreReady()) return;
  const core = getRustCore();
  if (typeof core.blue_kills === "function") state.blueKills = core.blue_kills();
  if (typeof core.red_kills === "function") state.redKills = core.red_kills();
  if (typeof core.winner_code === "function") {
    const winner = core.winner_code();
    const winnerTeam = winner === 1 ? "blue" : winner === 2 ? "red" : null;
    if (winnerTeam) finishMatch(winnerTeam);
  }
}

function finishMatch(winnerTeam) {
  if (winnerTeam !== "blue" && winnerTeam !== "red") return;
  const firstResult = state.winner !== winnerTeam;
  state.winner = winnerTeam;
  const message = winnerTeam === hero.team ? "胜利：敌方核心已被摧毁" : "失败：己方核心已被摧毁";
  ui.notice.textContent = message;
  ui.shop.classList.add("hidden");
  renderMatchResult();
  if (firstResult) pushCombatLog("objective", message);
}

function renderMatchResult() {
  if (!state.winner) {
    ui.matchResult.classList.add("hidden");
    ui.matchResult.classList.remove("victory", "defeat");
    return;
  }
  const victory = state.winner === hero.team;
  ui.matchResult.classList.remove("hidden", "victory", "defeat");
  ui.matchResult.classList.add(victory ? "victory" : "defeat");
  ui.resultKicker.textContent = "对局结束";
  ui.resultTitle.textContent = victory ? "胜利" : "失败";
  ui.resultReason.textContent = victory ? "敌方核心已被摧毁" : "己方核心已被摧毁";
  ui.resultTime.textContent = formatMatchTime();
  ui.resultScore.textContent = `${state.blueKills} : ${state.redKills}`;
  ui.resultKda.textContent = `${Math.floor(hero.kills)} / ${Math.floor(hero.deaths)} / ${Math.floor(hero.assists)}`;
  ui.resultGold.textContent = String(Math.floor(hero.gold));
  ui.resultBoard.innerHTML = renderResultBoard();
  ui.resultReview.innerHTML = renderResultReview();
  ui.resultShare.innerHTML = renderResultShare();
  ui.resultTimeline.innerHTML = renderResultTimeline();
}

function formatMatchTime() {
  const minutes = Math.floor(state.time / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.time % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function finishDebugMatchFromUrl() {
  const debugWinner = new URLSearchParams(window.location.search).get("debugWinner");
  if (debugWinner === "blue" || debugWinner === "red") finishMatch(debugWinner);
}

function runDebugVisionFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugVision") !== "1") return;
  const result = debugVisionCheck();
  if (!result) return;
  publishDebugVisionDomState(result);
  pushCombatLog("system", result.passed ? "草丛视野验证通过" : "草丛视野验证失败");
  updateUi(true);
}

function runDebugSkillPreviewFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugSkillPreview") !== "1") return;
  const result = debugSkillPreviewCheck();
  pushCombatLog("system", result.passed ? "技能范围预览验证通过" : "技能范围预览验证失败");
  updateUi(true);
}

function runDebugReportFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugReport") !== "1") return;
  if (!state.winner) finishMatch("blue");
  const report = buildMatchReport();
  const hasStructuredTimeline = report.timeline.every((entry) => entry.source && entry.event);
  const hasTimelineMeta = report.timeline.every((entry) => Number.isFinite(entry.itemIndex) && typeof entry.objectiveTier === "string");
  const hasCoach = report.review?.coach?.tags?.length > 0 && Number.isFinite(report.review.coach.metrics?.killParticipation);
  const hasShare = !!report.share?.text && report.share.text.includes("AI教练") && report.share.tags.includes("原创MOBA");
  const hasReview = !!report.review?.mvp && !!report.review?.advice && hasCoach && report.review.teams.blue.gold > 0 && report.review.teams.red.gold > 0;
  pushCombatLog("system", report.timeline.length > 0 && report.teams.blue.length === 5 && report.teams.red.length === 5 && hasStructuredTimeline && hasTimelineMeta && hasReview && hasShare ? "战报导出验证通过" : "战报导出验证失败");
  window.__mobaLastReport = report;
  updateUi(true);
}

function runDebugRustEventsFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugRustEvents") !== "1") return;
  const result = debugRustEventCheck();
  if (!result) return;
  pushCombatLog("system", result.passed ? "Rust事件日志验证通过" : "Rust事件日志验证失败");
  updateUi(true);
}

function runDebugConfigFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugConfig") !== "1") return;
  const result = debugConfigCheck();
  pushCombatLog("system", result.passed ? "配置表验证通过" : "配置表验证失败");
  window.__mobaLastConfigCheck = result;
  updateUi(true);
}

function runDebugMetricsFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugMetrics") !== "1") return;
  const result = debugMetricsCheck();
  pushCombatLog("system", result.passed ? "调试指标验证通过" : "调试指标验证失败");
  window.__mobaLastMetricsCheck = result;
  updateUi(true);
}

function runDebugObjectiveFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugObjective") !== "1") return;
  const result = debugObjectiveCheck();
  if (!result) return;
  publishDebugObjectiveDomState(result);
  pushCombatLog("system", result.passed ? "防御塔锁敌验证通过" : "防御塔锁敌验证失败", {
    event: "tower_target",
    sourceId: result.towerId,
    targetId: result.targetId,
    amount: result.projectilesAfter - result.projectilesBefore,
  });
  window.__mobaLastObjectiveCheck = result;
  updateUi(true);
}

function runDebugStructureLogFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugStructureLog") !== "1") return;
  const result = debugStructureLogCheck();
  if (!result) return;
  publishDebugStructureLogDomState(result);
  pushCombatLog("system", result.passed ? "推塔战报验证通过" : "推塔战报验证失败", {
    event: "structure_log_check",
    sourceId: result.sourceId,
    targetId: result.targetId,
    amount: result.objectiveDelta,
  });
  window.__mobaLastStructureLogCheck = result;
  updateUi(true);
}

function runDebugTrainingFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugTraining") !== "1") return;
  const result = publishDebugTrainingCheck();
  updateUi(true);
}

function runDebugTrainingAfterRustFromUrl() {
  if (new URLSearchParams(window.location.search).get("debugTrainingAfterRust") !== "1") return;
  const result = publishDebugTrainingCheck();
  updateUi(true);
}

function debugRustEventCheck() {
  const target = state.entities.find((entity) => entity.kind === "hero" && entity.team === "red");
  if (!target) return null;
  const before = state.combatLog.length;
  if (shouldLogDamageEvent(hero, target)) {
    pushCombatLog("system", `${entityLabel(hero)} 对 ${entityLabel(target)} 造成 77 伤害`, rustEventMeta("damage", hero, target, { amount: 77 }));
  }
  handleRustKill(hero, target, 188);
  const added = state.combatLog.slice(0, state.combatLog.length - before);
  const killRows = added.filter((entry) => entry.event === "kill");
  const duplicatedKilledDamage = added.some((entry) => entry.event === "damage" && entry.message.includes("击败"));
  const hasRustSource = added.every((entry) => entry.source === "rust-core");
  return {
    passed: killRows.length === 1 && !duplicatedKilledDamage && hasRustSource,
    added,
  };
}

function debugConfigCheck() {
  const labels = itemConfigs.map(itemButtonLabel);
  const buttonLabels = ui.shopItems.map((button) => button.textContent);
  const heroNames = heroRoster.map((profile) => profile.name);
  const matchHeroIds = [...defaultMatchHeroIds.blue, ...defaultMatchHeroIds.red];
  const skillIds = skillConfigs.map((skill) => skill.id);
  const laneIds = laneConfigs.map((lane) => lane.id);
  const structureTiers = structureLayout.map((def) => def.tier);
  const jungleTypes = [...new Set(jungleCampLayout.map((def) => def.type))];
  return {
    passed: validateItemConfig() && validateHeroRoster() && validateSkillConfig() && validateLaneConfig() && validateMapConfig() && validateStructureConfig() && validateJungleConfig() && validateVfxConfig() && validateRuntimeConfig() && itemConfigs.length === ui.shopItems.length && labels.every((label, index) => label === buttonLabels[index]),
    itemIds: itemConfigs.map((item) => item.id),
    labels,
    buttonLabels,
    heroIds: heroRoster.map((profile) => profile.id),
    heroNames,
    matchHeroIds,
    skillIds,
    laneIds,
    laneCount: laneConfigs.length,
    minionHp: minionConfig.hp,
    minionWaveSize: minionConfig.waveSizePerLane,
    arenaSize: [arenaConfig.width, arenaConfig.height],
    mapWalls: mirroredLayout(jungleWallLayout).length,
    mapBushClusters: mirroredLayout(jungleBushClusters).length,
    decorativeBushCount: decorativeBushScatter.count,
    ringDuration: ringVfxConfig.durationSeconds,
    projectileHeroSpeed: projectileVfxConfig.hero.speed,
    projectileStructureSpeed: projectileVfxConfig.structure.speed,
    cameraFov: renderRuntimeConfig.camera.fov,
    uiRefreshInterval: uiRuntimeConfig.refreshIntervalSeconds,
    combatLogLimit: uiRuntimeConfig.combatLogLimit,
    debugWarningDrawCalls: debugRuntimeConfig.metrics.warningDrawCalls,
    debugWarningTriangles: debugRuntimeConfig.metrics.warningTriangles,
    trainingEnemyOffset: trainingRuntimeConfig.enemyOffset,
    trainingLowHp: trainingRuntimeConfig.lowHp,
    trainingStartingGold: trainingRuntimeConfig.startingGold,
    visionBushRevealRadius: visionRuntimeConfig.bushRevealRadius,
    heroActionCooldowns: [heroRuntimeConfig.attackCooldown, heroRuntimeConfig.recallCooldown, heroRuntimeConfig.recoverCooldown],
    botAttackCooldown: botRuntimeConfig.attackCooldown,
    bushRevealRadius: visionRuntimeConfig.bushRevealRadius,
    assistRadius: visionRuntimeConfig.assistRadius,
    structureCount: structureLayout.length,
    structureTiers,
    jungleCampCount: jungleCampLayout.length,
    jungleTypes,
  };
}

function debugMetricsCheck() {
  render();
  const metrics = collectDebugMetrics();
  const formatted = formatDebugMetrics(metrics);
  const miniMap = miniMapSnapshot();
  return {
    passed:
      metrics.entities >= 10 &&
      metrics.structures >= 2 &&
      metrics.visibleEntities > 0 &&
      metrics.drawCalls >= 0 &&
      metrics.triangles >= 0 &&
      miniMap.drawn > 0 &&
      miniMap.hiddenByVision >= 0 &&
      formatted.includes("FPS") &&
      formatted.includes("目标"),
    metrics,
    miniMap,
    formatted,
    recentEvents: state.combatLog.slice(0, debugRuntimeConfig.metrics.visibleLogLimit).map((entry) => entry.event),
  };
}

function debugObjectiveCheck() {
  const tower = state.structures.find((entity) => (
    entity.kind === "structure" &&
    entity.team === "blue" &&
    !entity.core &&
    alive(entity) &&
    !nearestEnemy(entity, entity.range)
  )) || state.structures.find((entity) => entity.kind === "structure" && entity.team === "blue" && !entity.core && alive(entity));
  const target = state.entities.find((entity) => entity.kind === "hero" && entity.team === "red");
  if (!tower || !target) return null;
  const direction = new THREE.Vector3(-tower.pos.x || 1, 0, -tower.pos.z || 0);
  if (direction.lengthSq() < 0.01) direction.set(1, 0, 0);
  direction.normalize();
  const originalTargetPos = target.pos.clone();
  const originalTargetHp = target.hp;
  const originalTargetMaxHp = target.maxHp;
  const originalRespawnTimer = target.respawnTimer || 0;
  const originalTargetVisible = target.visibleToPlayer;
  const originalMeshVisible = target.mesh.visible;
  const originalHealthBarVisible = target.healthBar ? target.healthBar.visible : undefined;
  const originalTowerCd = tower.cd;
  const projectilesBefore = state.projectiles.length;

  prepareObjectiveDebugTarget(target, tower, direction, tower.range + objectiveRuntimeConfig.towerDebugOutsidePadding);
  const outside = towerTargetSnapshot(tower);

  const insideDistance = Math.max(
    tower.radius + target.radius + 1,
    Math.min(tower.range - objectiveRuntimeConfig.towerDebugInsidePadding, visionRuntimeConfig.bushRevealRadius - 1),
  );
  prepareObjectiveDebugTarget(target, tower, direction, insideDistance);
  tower.cd = 0;
  const inside = towerTargetSnapshot(tower);
  const fired = tryFireTowerProjectile(tower, { forceWeb: true });
  const queuedProjectile = state.projectiles.some((projectile) => projectile.source === tower && projectile.target === target);
  const projectilesAfter = state.projectiles.length;

  target.pos.copy(originalTargetPos);
  target.hp = originalTargetHp;
  target.maxHp = originalTargetMaxHp;
  target.respawnTimer = originalRespawnTimer;
  target.visibleToPlayer = originalTargetVisible;
  target.mesh.visible = originalMeshVisible;
  if (target.healthBar && originalHealthBarVisible !== undefined) target.healthBar.visible = originalHealthBarVisible;
  tower.cd = originalTowerCd;
  syncEntityMesh(target);

  const outsideClear = outside.target !== target;
  const insideLocked = inside.target === target && inside.inRange;
  const towerFired = fired.fired === true && queuedProjectile && projectilesAfter > projectilesBefore;
  return {
    passed: outsideClear && insideLocked && towerFired,
    tower: entityLabel(tower),
    target: entityLabel(target),
    towerId: tower.coreId || 0,
    targetId: target.coreId || 0,
    range: Number(tower.range.toFixed(2)),
    outsideDistance: Number((tower.range + objectiveRuntimeConfig.towerDebugOutsidePadding).toFixed(2)),
    insideDistance: Number(insideDistance.toFixed(2)),
    outsideClear,
    insideLocked,
    outsideTarget: entityLabel(outside.target),
    insideTarget: entityLabel(inside.target),
    fired: fired.fired === true,
    queuedProjectile,
    projectilesBefore,
    projectilesAfter,
    cooldownAfterFire: Number(tower.cooldown.toFixed(2)),
  };
}

function debugStructureLogCheck() {
  const tower = state.structures.find((entity) => entity.kind === "structure" && entity.team === "red" && !entity.core && alive(entity));
  if (!tower) return null;
  const originalHp = tower.hp;
  const originalRemoved = tower.removed;
  const originalVisible = tower.mesh.visible;
  const originalHealthVisible = tower.healthBar ? tower.healthBar.visible : undefined;
  const originalObjectiveLogged = tower.objectiveLogged;
  const originalWinner = state.winner;
  const logStart = state.combatLog.length;
  const beforeReport = buildMatchReport(false);
  const beforeObjectives = beforeReport.review.eventCounts.objective || 0;

  tower.hp = 1;
  tower.removed = false;
  tower.objectiveLogged = false;
  tower.mesh.visible = true;
  if (tower.healthBar) tower.healthBar.visible = true;
  dealDamage(tower, 99, hero);
  cleanupDead();

  const afterReport = buildMatchReport(false);
  const addedLog = state.combatLog.slice(0, state.combatLog.length - logStart);
  const objectiveRows = addedLog.filter((entry) => entry.type === "objective" && entry.event === "structure_destroyed");
  const timelineObjective = afterReport.timeline.some((entry) => entry.event === "structure_destroyed" && entry.targetId === (tower.coreId || 0));
  const objectiveDelta = (afterReport.review.eventCounts.objective || 0) - beforeObjectives;

  tower.hp = originalHp;
  tower.removed = originalRemoved;
  tower.mesh.visible = originalVisible;
  tower.objectiveLogged = originalObjectiveLogged;
  if (tower.healthBar && originalHealthVisible !== undefined) tower.healthBar.visible = originalHealthVisible;
  state.winner = originalWinner;
  syncEntityMesh(tower);

  return {
    passed: objectiveRows.length === 1 && timelineObjective && objectiveDelta === 1 && state.winner === originalWinner,
    target: entityLabel(tower),
    source: entityLabel(hero),
    sourceId: hero.coreId || 0,
    targetId: tower.coreId || 0,
    objectiveDelta,
    timelineObjective,
    addedEvents: addedLog.map((entry) => entry.event),
    objectiveMessages: objectiveRows.map((entry) => entry.message),
  };
}

function prepareObjectiveDebugTarget(target, tower, direction, rangeOffset) {
  target.hp = Math.max(1, target.hp || target.maxHp || 1);
  target.maxHp = Math.max(target.maxHp || target.hp, target.hp);
  target.pos.copy(tower.pos).addScaledVector(direction, rangeOffset);
  target.mesh.userData.hiddenByState = false;
  target.mesh.visible = true;
  target.visibleToPlayer = true;
  target.respawnTimer = 0;
  if (target.healthBar) target.healthBar.visible = true;
  syncEntityMesh(target);
}

function debugTrainingCheck() {
  const target = state.entities.find((entity) => entity.kind === "hero" && entity.team !== hero.team);
  if (!target) return { passed: false, reason: "missing_target" };
  const logStart = state.combatLog.length;
  const projectileStart = state.projectiles.length;
  const effectStart = state.effects.length;
  const before = trainingSnapshot(target);
  prepareTrainingTarget(target, trainingRuntimeConfig.lowHp);
  hero.gold = Math.max(hero.gold, trainingRuntimeConfig.startingGold);
  hero.attackCd = 0;
  hero.fieldCd = 0;
  hero.ultCd = 0;
  hero.energy = hero.maxEnergy;
  fireProjectile(hero, target, hero.attack);
  const attackQueuedProjectile = state.projectiles.some((projectile) => projectile.source === hero && projectile.target === target);
  const fieldDamage = debugLocalDamage(target, skillValue(skillById.field.damage, hero.level), hero);
  const fieldDamaged = target.hp < trainingRuntimeConfig.lowHp;
  prepareTrainingTarget(target, trainingRuntimeConfig.lowHpUltimate);
  hero.ultCd = 0;
  hero.energy = hero.maxEnergy;
  addRing(target.pos, skillById.ultimate.ringColor, skillById.ultimate.ringRadius);
  const ultimateDamage = debugLocalDamage(target, skillValue(skillById.ultimate.damage, hero.level), hero);
  const killed = !alive(target) || target.respawnTimer > 0;
  const after = trainingSnapshot(target);
  const addedLog = state.combatLog.slice(0, state.combatLog.length - logStart);
  const logEvents = addedLog.map((entry) => entry.event);
  const report = buildTrainingDebugReport({
    target,
    before,
    after,
    attackQueuedProjectile,
    fieldDamaged,
    killed,
    fieldDamage,
    ultimateDamage,
    addedLog,
    projectileStart,
    effectStart,
  });
  return {
    passed: report.passed,
    attackQueuedProjectile,
    fieldDamaged,
    killed,
    before,
    after,
    report,
    logEvents,
  };
}

function publishDebugTrainingCheck() {
  const result = debugTrainingCheck();
  pushCombatLog("system", result.passed ? "训练场战斗验证通过" : "训练场战斗验证失败");
  window.__mobaLastTrainingCheck = result;
  window.__mobaLastTrainingReport = result.report || null;
  publishDebugTrainingDomState(result);
  return result;
}

function publishDebugTrainingDomState(result) {
  const report = result.report || {};
  ui.debugPanel.dataset.trainingPassed = result.passed ? "1" : "0";
  ui.debugPanel.dataset.trainingMode = report.mode || "";
  ui.debugPanel.dataset.trainingSummary = Array.isArray(report.summary) ? report.summary.join(" / ") : "";
  ui.debugPanel.dataset.trainingDamage = report.damage ? `${report.damage.field}/${report.damage.ultimate}` : "";
  ui.debugPanel.dataset.trainingGoldDelta = Number.isFinite(report.deltas?.gold) ? String(report.deltas.gold) : "";
}

function publishDebugVisionDomState(result) {
  const hidden = result.hiddenMiniMap || {};
  const revealed = result.revealedMiniMap || {};
  ui.debugPanel.dataset.visionPassed = result.passed ? "1" : "0";
  ui.debugPanel.dataset.visionHiddenEnemies = String(hidden.hiddenEnemies || 0);
  ui.debugPanel.dataset.visionRevealedEnemies = String(revealed.redHeroes || 0);
  ui.debugPanel.dataset.visionMiniMapDrawn = `${hidden.drawn || 0}/${revealed.drawn || 0}`;
}

function publishDebugObjectiveDomState(result) {
  ui.debugPanel.dataset.objectivePassed = result.passed ? "1" : "0";
  ui.debugPanel.dataset.objectiveTarget = result.target || "";
  ui.debugPanel.dataset.objectiveRange = `${result.insideDistance}/${result.range}/${result.outsideDistance}`;
  ui.debugPanel.dataset.objectiveProjectile = result.queuedProjectile ? "1" : "0";
  ui.debugPanel.dataset.objectiveCooldown = String(result.cooldownAfterFire || 0);
  ui.debugPanel.dataset.objectiveLocks = `${result.outsideClear ? 1 : 0}/${result.insideLocked ? 1 : 0}/${result.fired ? 1 : 0}`;
}

function publishDebugStructureLogDomState(result) {
  ui.debugPanel.dataset.structureLogPassed = result.passed ? "1" : "0";
  ui.debugPanel.dataset.structureLogTarget = result.target || "";
  ui.debugPanel.dataset.structureLogObjectiveDelta = String(result.objectiveDelta || 0);
  ui.debugPanel.dataset.structureLogTimeline = result.timelineObjective ? "1" : "0";
}

function debugLocalDamage(target, amount, source) {
  if (!target || !source || !alive(target) || !canTarget(source, target)) return 0;
  const finalAmount = source.redBuff > 0 ? amount + 18 : amount;
  const previousHp = Math.max(0, target.hp);
  target.hp = Math.max(0, target.hp - finalAmount);
  const actualDamage = Math.max(0, previousHp - target.hp);
  source.damageDealt = (source.damageDealt || 0) + actualDamage;
  target.damageTaken = (target.damageTaken || 0) + actualDamage;
  addRing(target.pos, hitRingColor(source.team), hitRingRadius(target));
  if (target.hp > 0) return actualDamage;
  if (target.kind === "hero") {
    if (source.team === "blue") state.blueKills += 1;
    if (source.team === "red") state.redKills += 1;
    target.deaths += 1;
    if (source.kind === "hero") {
      source.kills += 1;
      source.gold += 180;
      awardAssists(source, target);
    }
    target.respawnTimer = heroRuntimeConfig.respawnSeconds;
    target.mesh.visible = false;
    if (target.healthBar) target.healthBar.visible = false;
    ui.notice.textContent = target === hero ? `英雄阵亡，${heroRuntimeConfig.respawnSeconds} 秒后泉水复活` : `${target.profile.name} 将在泉水复活`;
    pushCombatLog("kill", `${entityLabel(source)} 击败 ${entityLabel(target)}`);
  }
  return actualDamage;
}

function buildTrainingDebugReport({
  target,
  before,
  after,
  attackQueuedProjectile,
  fieldDamaged,
  killed,
  fieldDamage,
  ultimateDamage,
  addedLog,
  projectileStart,
  effectStart,
}) {
  const logEvents = addedLog.map((entry) => entry.event);
  const summary = [
    attackQueuedProjectile ? "普攻投射已排队" : "普攻投射未排队",
    fieldDamaged ? `护域造成${fieldDamage}伤害` : "护域未造成伤害",
    killed ? `天击击败${entityLabel(target)}` : "天击未击杀目标",
    `金币 ${before.gold}->${after.gold}`,
  ];
  const passed =
    attackQueuedProjectile &&
    fieldDamaged &&
    killed &&
    fieldDamage > 0 &&
    ultimateDamage > 0 &&
    after.kills > before.kills &&
    after.gold > before.gold &&
    logEvents.includes("kill");
  return {
    passed,
    mode: rustCoreReady() ? "web-local-debug-over-rust" : "web-local-debug",
    target: entityLabel(target),
    checks: {
      attackQueuedProjectile,
      fieldDamaged,
      killed,
      gainedKill: after.kills > before.kills,
      gainedGold: after.gold > before.gold,
      loggedKill: logEvents.includes("kill"),
    },
    damage: {
      field: Math.round(fieldDamage),
      ultimate: Math.round(ultimateDamage),
    },
    deltas: {
      kills: after.kills - before.kills,
      gold: after.gold - before.gold,
      projectiles: state.projectiles.length - projectileStart,
      effects: state.effects.length - effectStart,
      logs: addedLog.length,
    },
    summary,
    logEvents,
  };
}

function prepareTrainingTarget(target, hp) {
  const offset = trainingRuntimeConfig.enemyOffset;
  target.hp = hp;
  target.maxHp = Math.max(target.maxHp, hp);
  target.pos.copy(hero.pos).add(new THREE.Vector3(offset.x, 0, offset.z));
  target.mesh.userData.hiddenByState = false;
  target.mesh.visible = true;
  target.visibleToPlayer = true;
  target.respawnTimer = 0;
  if (target.healthBar) target.healthBar.visible = true;
  syncEntityMesh(target);
  syncEntityMesh(hero);
}

function trainingSnapshot(target) {
  return {
    heroHp: Math.round(hero.hp),
    heroEnergy: Math.round(hero.energy),
    targetHp: Math.round(target.hp),
    targetAlive: alive(target),
    kills: Math.floor(hero.kills || 0),
    gold: Math.floor(hero.gold || 0),
    projectiles: state.projectiles.length,
    logCount: state.combatLog.length,
  };
}

function renderPlayerStats() {
  const players = matchScoreRows();
  ui.playerStats.innerHTML = `<div class="stat-row header"><span></span><span>英雄</span><span>K/D/A</span><span>经济</span><span>输出/承伤</span></div>` + players.map((row) => {
    const cls = row.team === "blue" ? "stat-team-blue" : "stat-team-red";
    return `<div class="stat-row ${cls}"><span>${row.team === "blue" ? "蓝" : "红"}</span><span>${row.name}</span><span>${row.kills}/${row.deaths}/${row.assists}</span><span>${row.gold}</span><span>${formatDamagePair(row)}</span></div>`;
  }).join("");
}

function matchScoreRows() {
  if (rustCoreReady() && typeof getRustCore().snapshot_numbers === "function") return scoreRowsFromRustNumbers(getRustCore().snapshot_numbers());
  if (rustCoreReady() && typeof getRustCore().snapshot_summary === "function") return scoreRowsFromRustSummary();
  return state.entities.filter((entity) => entity.kind === "hero").map((entity) => ({
    id: entity.coreId || 0,
    team: entity.team,
    name: entity.profile.name,
    kills: Math.floor(entity.kills),
    deaths: Math.floor(entity.deaths),
    assists: Math.floor(entity.assists),
    gold: Math.floor(entity.gold),
    itemCount: entity.equipment.length,
    equips: entity.equipment.length ? entity.equipment.join("/") : "无",
    damageDealt: Math.floor(entity.damageDealt || 0),
    damageTaken: Math.floor(entity.damageTaken || 0),
  }));
}

function scoreRowsFromRustSummary() {
  const rows = getRustCore().snapshot_summary().trim().split("\n").slice(1).filter(Boolean);
  return rows.map((row) => {
    const [id, kind, team, hp, maxHp, gold, kills, deaths, assists, items, damageDealt = 0, damageTaken = 0] = row.split(",");
    const jsHero = state.entities.find((entity) => entity.coreId === Number(id));
    return {
      id: Number(id),
      kind,
      team,
      name: jsHero?.profile.name || `英雄${id}`,
      kills: Number(kills),
      deaths: Number(deaths),
      assists: Number(assists),
      gold: Number(gold),
      itemCount: Number(items),
      equips: jsHero?.equipment.length ? jsHero.equipment.join("/") : `${items}件`,
      damageDealt: Math.floor(Number(damageDealt) || 0),
      damageTaken: Math.floor(Number(damageTaken) || 0),
    };
  }).filter((row) => row.kind === "hero");
}

function scoreRowsFromRustNumbers(values) {
  const rows = [];
  for (let i = 0; i < values.length; i += CORE_SNAPSHOT_STRIDE) {
    const row = {
      id: values[i],
      kind: values[i + 1],
      team: values[i + 2] === 0 ? "blue" : values[i + 2] === 1 ? "red" : "neutral",
      kills: Math.floor(values[i + 6]),
      deaths: Math.floor(values[i + 7]),
      assists: Math.floor(values[i + 8]),
      gold: Math.floor(values[i + 5]),
      itemCount: Math.floor(values[i + 9]),
      damageDealt: CORE_SNAPSHOT_STRIDE > 25 ? Math.floor(values[i + 25] || 0) : 0,
      damageTaken: CORE_SNAPSHOT_STRIDE > 26 ? Math.floor(values[i + 26] || 0) : 0,
    };
    if (row.kind !== 0) continue;
    const jsHero = state.entities.find((entity) => entity.coreId === row.id);
    rows.push({
      ...row,
      name: jsHero?.profile.name || `英雄${row.id}`,
      equips: jsHero?.equipment.length ? jsHero.equipment.join("/") : `${row.itemCount}件`,
    });
  }
  return rows;
}

function renderResultBoard() {
  const rows = matchScoreRows();
  return ["blue", "red"].map((team) => {
    const title = team === "blue" ? "蓝方战绩" : "红方战绩";
    const teamRows = rows.filter((row) => row.team === team)
      .sort((a, b) => (b.kills * 3 + b.assists + b.gold / 800) - (a.kills * 3 + a.assists + a.gold / 800));
    return `<section class="result-team result-team-${team}">
      <h2>${title}</h2>
      ${teamRows.map((row) => `<div class="result-player">
        <span>${row.name}</span>
        <strong>${row.kills}/${row.deaths}/${row.assists}</strong>
        <em>${row.gold}金 · 输出/承伤 ${formatDamagePair(row)}</em>
      </div>`).join("")}
    </section>`;
  }).join("");
}

function renderResultReview() {
  const review = buildMatchReview(matchReviewInput(matchScoreRows()));
  const mvp = review.mvp;
  const blue = review.teams.blue;
  const red = review.teams.red;
  const coach = review.coach;
  return `<section>
    <h2>复盘摘要</h2>
    <div class="review-grid">
      <div><span>MVP</span><strong>${escapeHtml(mvp ? mvp.name : "暂无")}</strong><em>${mvp ? `${mvp.kills}/${mvp.deaths}/${mvp.assists} · 影响 ${mvp.impact}` : "样本不足"}</em></div>
      <div><span>团队经济</span><strong>${blue.gold} : ${red.gold}</strong><em>蓝方 / 红方</em></div>
      <div><span>团队输出</span><strong>${blue.damageDealt} : ${red.damageDealt}</strong><em>蓝方 / 红方</em></div>
      <div><span>关键事件</span><strong>${review.eventCounts.kill}/${review.eventCounts.objective}/${review.eventCounts.economy}</strong><em>击杀/目标/经济</em></div>
    </div>
    <div class="coach-row">
      <span>AI教练</span>
      <strong>${escapeHtml(coach.tags.join(" · "))}</strong>
      <em>参团 ${coach.metrics.killParticipation}% · 经济 ${coach.metrics.goldShare}% · 输出 ${coach.metrics.damageShare}%</em>
    </div>
    <p>${escapeHtml(review.highlight)}</p>
    <p>${escapeHtml(review.advice)}</p>
  </section>`;
}

function renderResultShare() {
  const share = buildMatchShare(buildMatchReport(false));
  return `<section>
    <h2>战报分享</h2>
    <div class="share-title">${escapeHtml(share.title)}</div>
    <p>${escapeHtml(share.summary)}</p>
    <div class="share-tags">${share.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
  </section>`;
}

function formatDamagePair(row) {
  return `${Math.floor(row.damageDealt || 0)}/${Math.floor(row.damageTaken || 0)}`;
}

function renderResultTimeline() {
  const keyEvents = state.combatLog.filter((entry) => (
    entry.type === "kill" || entry.type === "objective" || entry.type === "economy"
  )).slice(0, 6);
  const events = keyEvents.length ? keyEvents : state.combatLog.slice(0, 4);
  if (!events.length) return "";
  return `<section>
    <h2>关键战报</h2>
    ${events.map((entry) => `<div class="result-event result-event-${entry.type}">
      <span>${escapeHtml(entry.time)}</span>
      <strong>${escapeHtml(entry.message)}</strong>
    </div>`).join("")}
  </section>`;
}

function buildMatchReport(includeShare = true) {
  const rows = matchScoreRows();
  const review = buildMatchReview(matchReviewInput(rows));
  const report = {
    version: 1,
    mode: "5v5-original-prototype",
    core: rustCoreReady() ? "rust" : "js-fallback",
    winner: state.winner,
    result: state.winner ? (state.winner === hero.team ? "victory" : "defeat") : "running",
    reason: state.winner ? (state.winner === hero.team ? "enemy_core_destroyed" : "own_core_destroyed") : "in_progress",
    timeSeconds: Math.round(state.time),
    score: { blue: Number(state.blueKills), red: Number(state.redKills) },
    player: {
      id: hero.coreId || 0,
      team: hero.team,
      name: hero.profile.name,
      kills: Math.floor(hero.kills || 0),
      deaths: Math.floor(hero.deaths || 0),
      assists: Math.floor(hero.assists || 0),
      gold: Math.floor(hero.gold || 0),
      damageDealt: Math.floor(hero.damageDealt || 0),
      damageTaken: Math.floor(hero.damageTaken || 0),
    },
    teams: {
      blue: rows.filter((row) => row.team === "blue"),
      red: rows.filter((row) => row.team === "red"),
    },
    review,
    timeline: [...state.combatLog].reverse().map((entry) => ({
      time: entry.time,
      type: entry.type,
      message: entry.message,
      source: entry.source,
      event: entry.event,
      sourceId: entry.sourceId,
      targetId: entry.targetId,
      amount: entry.amount,
      objectiveTier: entry.objectiveTier || "",
      itemIndex: Number.isFinite(entry.itemIndex) ? entry.itemIndex : -1,
    })),
  };
  return includeShare ? { ...report, share: buildMatchShare(report) } : report;
}

function matchReviewInput(rows) {
  return {
    rows,
    combatLog: state.combatLog,
    hero: { id: hero.coreId || 0, name: hero.profile.name },
    winner: state.winner,
  };
}

function exportMatchReport() {
  const report = buildMatchReport();
  const json = `${JSON.stringify(report, null, 2)}\n`;
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `original-moba-report-${Date.now()}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  pushCombatLog("system", "战报 JSON 已导出");
  updateUi(true);
}

function render() {
  renderer.render(scene, camera);
  drawMiniMap();
}

function useAttack() {
  if (!alive(hero) || hero.attackCd > 0 || state.winner) return;
  const target = nearestEnemy(hero, hero.range);
  if (!target) {
    ui.notice.textContent = "附近没有可攻击目标";
    pushCombatLog("system", "普攻失败：附近没有可攻击目标");
    return;
  }
  if (rustCoreReady() && hero.coreId && target.coreId) {
    const accepted = getRustCore().basic_attack(hero.coreId, target.coreId);
    if (!accepted) {
      ui.notice.textContent = "Rust 核心拒绝本次普攻";
      pushCombatLog("system", "Rust 核心拒绝本次普攻");
      return;
    }
    syncHeroGoldFromRust();
    return;
  }
  hero.attackCd = heroRuntimeConfig.attackCooldown;
  fireProjectile(hero, target, hero.attack);
}

function useDash() {
  hideSkillPreview();
  const skill = skillById.dash;
  if (!alive(hero) || hero[skill.cooldownProp] > 0 || hero.energy < skill.energyCost || state.winner) return;
  const dir = new THREE.Vector3(state.input.x || 1, 0, state.input.z || 0);
  if (dir.lengthSq() > 0.01) dir.normalize();
  if (rustCoreReady() && hero.coreId) {
    if (!getRustCore().cast_dash(hero.coreId, dir.x, dir.z)) {
      ui.notice.textContent = "Rust 核心拒绝本次位移";
      pushCombatLog("system", "Rust 核心拒绝本次突进");
    }
    return;
  }
  moveEntity(hero, dir.x * skill.range, dir.z * skill.range);
  hero.energy -= skill.energyCost;
  hero[skill.cooldownProp] = skill.cooldown;
  addRing(hero.pos, skill.ringColor, skill.ringRadius);
}

function useField() {
  hideSkillPreview();
  const skill = skillById.field;
  if (!alive(hero) || hero[skill.cooldownProp] > 0 || hero.energy < skill.energyCost || state.winner) return;
  if (rustCoreReady() && hero.coreId) {
    if (!getRustCore().cast_field(hero.coreId)) {
      ui.notice.textContent = "Rust 核心拒绝本次领域技能";
      pushCombatLog("system", "Rust 核心拒绝本次护域");
    }
    return;
  }
  const damage = skillValue(skill.damage, hero.level);
  hero.energy -= skill.energyCost;
  hero[skill.cooldownProp] = skill.cooldown;
  addRing(hero.pos, skill.ringColor, skill.ringRadius);
  hero.hp = Math.min(hero.maxHp, hero.hp + skillValue(skill.heal, hero.level));
  if (rustCoreReady() && hero.coreId) getRustCore().area_damage(hero.coreId, hero.pos.x, hero.pos.z, skill.radius, damage);
  for (const target of enemies(hero)) {
    if (distance(hero, target) < skill.radius) dealDamage(target, damage, hero);
  }
}

function useUltimate() {
  hideSkillPreview();
  const skill = skillById.ultimate;
  if (!alive(hero) || hero[skill.cooldownProp] > 0 || hero.energy < skill.energyCost || state.winner) return;
  const target = nearestEnemy(hero, skill.range);
  if (!target) {
    ui.notice.textContent = "终结技范围内没有目标";
    pushCombatLog("system", "天击失败：范围内没有目标");
    return;
  }
  if (rustCoreReady() && hero.coreId && target.coreId) {
    if (!getRustCore().cast_ultimate(hero.coreId, target.coreId)) {
      ui.notice.textContent = "Rust 核心拒绝本次终结技";
      pushCombatLog("system", "Rust 核心拒绝本次天击");
    }
    return;
  }
  const damage = skillValue(skill.damage, hero.level);
  const splashDamage = skillValue(skill.splashDamage, hero.level);
  hero.energy -= skill.energyCost;
  hero[skill.cooldownProp] = skill.cooldown;
  addRing(target.pos, skill.ringColor, skill.ringRadius);
  if (rustCoreReady() && hero.coreId && target.coreId) getRustCore().deal_damage(hero.coreId, target.coreId, damage);
  dealDamage(target, damage, hero);
  for (const splash of enemies(hero)) {
    if (splash !== target && splash.pos.distanceTo(target.pos) < skill.splashRadius) {
      if (rustCoreReady() && hero.coreId && splash.coreId) getRustCore().deal_damage(hero.coreId, splash.coreId, splashDamage);
      dealDamage(splash, splashDamage, hero);
    }
  }
}

function useRecall() {
  if (!alive(hero) || hero.recallCd > 0 || state.winner) return;
  if (rustCoreReady() && hero.coreId) {
    if (!getRustCore().recall(hero.coreId)) return;
    hero.recallCd = heroRuntimeConfig.recallCooldown;
    ui.notice.textContent = "回城完成：返回泉水";
    return;
  }
  hero.pos.copy(hero.spawnPos);
  hero.recallCd = heroRuntimeConfig.recallCooldown;
  addRing(hero.pos, ringVfxConfig.recall.color, ringVfxConfig.recall.radius);
  ui.notice.textContent = "回城完成：返回泉水";
}

function useRecover() {
  if (!alive(hero) || hero.recoverCd > 0 || state.winner) return;
  if (rustCoreReady() && hero.coreId) {
    if (!getRustCore().recover(hero.coreId)) return;
    hero.recoverCd = heroRuntimeConfig.recoverCooldown;
    ui.notice.textContent = "恢复：回复生命与能量";
    return;
  }
  hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * heroRuntimeConfig.recoverHpRatio);
  hero.energy = Math.min(hero.maxEnergy, hero.energy + heroRuntimeConfig.recoverEnergy);
  hero.recoverCd = heroRuntimeConfig.recoverCooldown;
  addRing(hero.pos, ringVfxConfig.recover.color, ringVfxConfig.recover.radius);
  ui.notice.textContent = "恢复：回复生命与能量";
}

ui.attack.addEventListener("pointerdown", useAttack);
ui.recall.addEventListener("pointerdown", useRecall);
ui.recover.addEventListener("pointerdown", useRecover);
bindSkillButton(ui.skill1, "dash", useDash);
bindSkillButton(ui.skill2, "field", useField);
bindSkillButton(ui.skill3, "ultimate", useUltimate);
ui.shopOpen.addEventListener("pointerdown", () => ui.shop.classList.remove("hidden"));
ui.shopClose.addEventListener("pointerdown", () => ui.shop.classList.add("hidden"));
ui.debugToggle.addEventListener("pointerdown", () => {
  state.debugOpen = !state.debugOpen;
  renderDebugPanel();
});
ui.resultRestart.addEventListener("pointerdown", restartMatch);
ui.resultExport.addEventListener("pointerdown", exportMatchReport);

function bindSkillButton(button, skillId, release) {
  button.addEventListener("pointerdown", () => showSkillPreview(skillId));
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", hideSkillPreview);
  button.addEventListener("pointerleave", hideSkillPreview);
}

function debugVisionCheck() {
  const enemy = state.entities.find((entity) => entity.kind === "hero" && entity.team === "red");
  const bush = state.bushes.find((candidate) => candidate.x > 40 && candidate.z < -40) || state.bushes[0];
  if (!enemy || !bush) return null;
  enemy.pos.set(bush.x, 0, bush.z);
  syncEntityMesh(enemy);
  updateVision();
  const hiddenAtRange = enemy.visibleToPlayer === false;
  const hiddenMiniMap = miniMapSnapshot();
  const hiddenTargetDrawn = miniMapDrawableEntities().includes(enemy);
  hero.pos.set(bush.x - 6, 0, bush.z);
  syncEntityMesh(hero);
  updateVision();
  const revealedNearby = enemy.visibleToPlayer === true;
  const revealedMiniMap = miniMapSnapshot();
  const revealedTargetDrawn = miniMapDrawableEntities().includes(enemy);
  const miniMapHidesEnemy = hiddenMiniMap.hiddenEnemies > 0 && !hiddenTargetDrawn;
  const miniMapRevealsEnemy = revealedTargetDrawn;
  return {
    passed: hiddenAtRange && revealedNearby && miniMapHidesEnemy && miniMapRevealsEnemy,
    hiddenAtRange,
    revealedNearby,
    miniMapHidesEnemy,
    miniMapRevealsEnemy,
    hiddenTargetDrawn,
    revealedTargetDrawn,
    hiddenMiniMap,
    revealedMiniMap,
  };
}

function debugSkillPreviewCheck() {
  const result = {};
  for (const skill of skillConfigs) {
    showSkillPreview(skill.id);
    updateSkillPreview();
    const roles = new Set(state.skillPreview.meshes.map((mesh) => mesh.userData.previewRole).filter(Boolean));
    const requiredRoles = skillPreviewRequiredRoles(skill);
    result[skill.id] =
      state.skillPreview.meshes.length > 0 &&
      state.skillPreview.meshes.every((mesh) => mesh.parent === scene) &&
      requiredRoles.every((role) => roles.has(role));
    hideSkillPreview();
  }
  return {
    passed: Object.values(result).every(Boolean) && state.skillPreview.meshes.length === 0,
    previews: result,
  };
}

function installDebugHooks() {
  window.__mobaDebugFinish = (winnerTeam = "blue") => {
    finishMatch(winnerTeam);
    updateUi(true);
    return state.winner;
  };

  window.__mobaDebugVision = () => {
    const result = debugVisionCheck();
    updateUi(true);
    return result;
  };

  window.__mobaDebugSkillPreview = () => debugSkillPreviewCheck();

  window.__mobaDebugConfig = () => {
    const result = debugConfigCheck();
    pushCombatLog("system", result.passed ? "配置表验证通过" : "配置表验证失败");
    updateUi(true);
    return result;
  };

  window.__mobaDebugMetrics = () => {
    const result = debugMetricsCheck();
    pushCombatLog("system", result.passed ? "调试指标验证通过" : "调试指标验证失败");
    updateUi(true);
    return result;
  };

  window.__mobaDebugObjective = () => {
    const result = debugObjectiveCheck();
    if (result) {
      publishDebugObjectiveDomState(result);
      pushCombatLog("system", result.passed ? "防御塔锁敌验证通过" : "防御塔锁敌验证失败", {
        event: "tower_target",
        sourceId: result.towerId,
        targetId: result.targetId,
        amount: result.projectilesAfter - result.projectilesBefore,
      });
    }
    updateUi(true);
    return result;
  };

  window.__mobaDebugStructureLog = () => {
    const result = debugStructureLogCheck();
    if (result) {
      publishDebugStructureLogDomState(result);
      pushCombatLog("system", result.passed ? "推塔战报验证通过" : "推塔战报验证失败", {
        event: "structure_log_check",
        sourceId: result.sourceId,
        targetId: result.targetId,
        amount: result.objectiveDelta,
      });
    }
    updateUi(true);
    return result;
  };

  window.__mobaDebugTraining = () => {
    const result = publishDebugTrainingCheck();
    updateUi(true);
    return result;
  };

  window.__mobaDebugReport = () => {
    if (!state.winner) finishMatch("blue");
    const report = buildMatchReport();
    window.__mobaLastReport = report;
    updateUi(true);
    return report;
  };

  window.__mobaDebugRustEvents = () => {
    const result = debugRustEventCheck();
    if (result) pushCombatLog("system", result.passed ? "Rust事件日志验证通过" : "Rust事件日志验证失败");
    updateUi(true);
    return result;
  };
}

function renderShopItems() {
  ui.shopItemsHost.innerHTML = "";
  ui.shopItems = itemConfigs.map((item) => {
    const button = document.createElement("button");
    button.className = "shop-item";
    button.dataset.item = item.id;
    button.textContent = itemButtonLabel(item);
    button.addEventListener("pointerdown", () => buyItem(item.id));
    ui.shopItemsHost.append(button);
    return button;
  });
}

function restartMatch() {
  window.location.href = window.location.pathname;
}

function buyItem(id) {
  const item = itemById[id];
  if (!item || hero.gold < item.cost) return;
  const rustAuthoritative = rustCoreReady() && hero.coreId;
  if (rustAuthoritative) {
    const accepted = getRustCore().buy_item(hero.coreId, item.coreIndex);
    if (!accepted) return;
    hero.gold = getRustCore().entity_gold(hero.coreId);
  } else {
    hero.gold -= item.cost;
    applyItemToHero(hero, item);
  }
  hero.equipment.push(item.name);
  ui.notice.textContent = `购买${item.name}成功`;
  if (!rustAuthoritative) pushCombatLog("economy", `购买${item.name}，剩余金币 ${Math.floor(hero.gold)}`);
}

function syncHeroGoldFromRust() {
  if (rustCoreReady() && hero.coreId) hero.gold = getRustCore().entity_gold(hero.coreId);
}

function fireProjectile(source, target, damage, applyOnHit = true) {
  const style = projectileStyleForSource(source);
  const color = source.team === "blue" ? TEAM.blue.base : source.team === "red" ? TEAM.red.base : TEAM.neutral.base;
  const height = source.kind === "structure" ? projectileVfxConfig.heightOffset.structure : projectileVfxConfig.heightOffset.unit;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(style.radius, projectileVfxConfig.geometrySegments, projectileVfxConfig.geometrySegments),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: projectileVfxConfig.emissiveIntensity }),
  );
  mesh.position.copy(source.pos).add(new THREE.Vector3(0, height, 0));
  scene.add(mesh);
  state.projectiles.push({ source, target, damage, speed: style.speed, mesh, applyOnHit });
}

function dealDamage(target, amount, source) {
  if (!target || !alive(target) || !canTarget(source, target)) return;
  const rustAuthoritative = rustCoreReady() && source.coreId && target.coreId;
  if (rustAuthoritative) {
    addRing(target.pos, hitRingColor(source.team), hitRingRadius(target));
    return;
  }
  const finalAmount = source.redBuff > 0 ? amount + 18 : amount;
  const previousHp = Math.max(0, target.hp);
  target.hp = Math.max(0, target.hp - finalAmount);
  const actualDamage = Math.max(0, previousHp - target.hp);
  source.damageDealt = (source.damageDealt || 0) + actualDamage;
  target.damageTaken = (target.damageTaken || 0) + actualDamage;
  addRing(target.pos, hitRingColor(source.team), hitRingRadius(target));
  if (target.hp > 0) return;
  if (target.kind === "minion" || target.kind === "jungle") {
    if (source.team === "blue") state.blueKills += 1;
    if (source.team === "red") state.redKills += 1;
    const jungleConfig = target.kind === "jungle" ? jungleType(target.campType) : null;
    if (source.team === hero.team) gainXp(jungleConfig ? jungleConfig.xp : 35);
    if (!rustAuthoritative && source.kind === "hero") source.gold += jungleConfig ? jungleConfig.gold : 28;
    if (target.kind === "jungle") {
      target.respawnTimer = jungleConfig.respawnSeconds;
      target.mesh.visible = false;
      if (target.healthBar) target.healthBar.visible = false;
      applyJungleReward(source, target);
      if (source === hero) pushCombatLog("economy", `击败${target.campName || "野怪"}`);
    }
  }
  if (target.kind === "hero") {
    if (source.team === "blue") state.blueKills += 1;
    if (source.team === "red") state.redKills += 1;
    if (!rustAuthoritative) target.deaths += 1;
    if (!rustAuthoritative && source.kind === "hero") {
      source.kills += 1;
      source.gold += 180;
      awardAssists(source, target);
    }
    target.respawnTimer = heroRuntimeConfig.respawnSeconds;
    target.mesh.visible = false;
    if (target.healthBar) target.healthBar.visible = false;
    ui.notice.textContent = target === hero ? `英雄阵亡，${heroRuntimeConfig.respawnSeconds} 秒后泉水复活` : `${target.profile.name} 将在泉水复活`;
    pushCombatLog("kill", `${entityLabel(source)} 击败 ${entityLabel(target)}`);
  }
  if (target.kind === "structure") {
    logStructureDestroyed(source, target, { amount: actualDamage });
  }
  if (target.core) {
    finishMatch(source.team);
  }
}

function awardAssists(killer, target) {
  for (const ally of state.entities) {
    if (ally.kind !== "hero" || ally === killer || ally.team !== killer.team || !alive(ally)) continue;
      if (ally.pos.distanceTo(target.pos) <= visionRuntimeConfig.assistRadius) {
      ally.assists += 1;
      ally.gold += 60;
    }
  }
}

function gainXp(amount) {
  hero.xp += amount;
  while (hero.xp >= hero.xpNext) {
    hero.xp -= hero.xpNext;
    hero.level += 1;
    hero.xpNext = Math.round(hero.xpNext * 1.42);
    hero.maxHp += 105;
    hero.hp = hero.maxHp;
    hero.attack += 13;
    addRing(hero.pos, ringVfxConfig.levelUp.color, ringVfxConfig.levelUp.radius);
  }
}

function applyJungleReward(source, camp) {
  if (source.kind !== "hero") return;
  const config = jungleType(camp.campType);
  const reward = config.reward;
  if (reward.kind === "blueBuff") {
    source.blueBuff = reward.duration;
    source.energy = Math.min(source.maxEnergy, source.energy + reward.energy);
    addRing(source.pos, campColor(camp.campType), reward.ringRadius);
  } else if (reward.kind === "redBuff") {
    source.redBuff = reward.duration;
    addRing(source.pos, campColor(camp.campType), reward.ringRadius);
  } else if (reward.kind === "maxHp") {
    source.maxHp += reward.maxHp;
    source.hp = Math.min(source.maxHp, source.hp + reward.hp);
    addRing(source.pos, campColor(camp.campType), reward.ringRadius);
  } else if (reward.kind === "attack") {
    source.attack += reward.attack;
    if (reward.fullEnergy) source.energy = source.maxEnergy;
    addRing(source.pos, campColor(camp.campType), reward.ringRadius);
  } else if (reward.kind === "heal") {
    source.hp = Math.min(source.maxHp, source.hp + reward.hp);
  }
  if (source === hero) {
    const prefix = reward.kind === "maxHp" || reward.kind === "attack" ? `击败${camp.campName}：` : `击败${camp.campName}：`;
    ui.notice.textContent = `${prefix}${reward.notice}`;
  }
}

function campColor(campType) {
  return jungleType(campType).color || TEAM.neutral.base;
}

function addRing(pos, color, radius) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius * ringVfxConfig.innerRadiusRatio, radius, ringVfxConfig.segments),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: ringVfxConfig.opacity, side: THREE.DoubleSide }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(pos).add(new THREE.Vector3(0, ringVfxConfig.yOffset, 0));
  scene.add(mesh);
  state.effects.push({ mesh, age: 0 });
}

function showSkillPreview(skillId) {
  const skill = skillById[skillId];
  if (!skill || state.winner || !alive(hero)) return;
  hideSkillPreview();
  state.skillPreview.skillId = skillId;
  state.skillPreview.meshes = createSkillPreviewMeshes(skill);
  updateSkillPreview();
}

function hideSkillPreview() {
  for (const mesh of state.skillPreview.meshes) scene.remove(mesh);
  state.skillPreview.skillId = null;
  state.skillPreview.meshes = [];
}

function createSkillPreviewMeshes(skill) {
  const meshes = [];
  const addPreviewRing = (radius, color = skill.ringColor, role = "range") => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * skillPreviewVfxConfig.innerRadiusRatio, radius, skillPreviewVfxConfig.segments),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: skillPreviewVfxConfig.opacity, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.previewRole = role;
    scene.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  const addImpactMarker = (role, color = skill.ringColor, radius = skillPreviewVfxConfig.impactMarkerRadius, opacity = skillPreviewVfxConfig.opacity + 0.16) => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * skillPreviewVfxConfig.targetInnerRadiusRatio, radius, skillPreviewVfxConfig.segments),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.previewRole = role;
    scene.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  if (skill.id === "dash") {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(skillPreviewVfxConfig.lineWidth, 0.04, skill.range),
      new THREE.MeshBasicMaterial({ color: skill.ringColor, transparent: true, opacity: skillPreviewVfxConfig.opacity, depthWrite: false }),
    );
    mesh.userData.previewRole = "path";
    scene.add(mesh);
    meshes.push(mesh);
    addImpactMarker("impact", skill.ringColor, skillPreviewVfxConfig.impactMarkerRadius, skillPreviewVfxConfig.opacity + 0.2);
  } else if (skill.id === "field") {
    addPreviewRing(skill.radius);
    for (let i = 0; i < skillPreviewVfxConfig.maxTargetMarkers; i += 1) {
      const marker = addImpactMarker("target", skill.ringColor, skillPreviewVfxConfig.targetMarkerRadius, skillPreviewVfxConfig.opacity + 0.08);
      marker.visible = false;
    }
  } else if (skill.id === "ultimate") {
    addPreviewRing(skill.range);
    addPreviewRing(skill.splashRadius, skill.ringColor, "impact");
    for (let i = 0; i < skillPreviewVfxConfig.maxTargetMarkers; i += 1) {
      const marker = addImpactMarker("target", skill.ringColor, skillPreviewVfxConfig.targetMarkerRadius, skillPreviewVfxConfig.opacity + 0.08);
      marker.visible = false;
    }
  }
  return meshes;
}

function updateSkillPreview() {
  const skill = skillById[state.skillPreview.skillId];
  if (!skill || !state.skillPreview.meshes.length) return;
  if (!alive(hero) || hero[skill.cooldownProp] > 0 || hero.energy < skill.energyCost || state.winner) {
    hideSkillPreview();
    return;
  }
  const y = skillPreviewVfxConfig.yOffset;
  const markerY = skillPreviewVfxConfig.markerYOffset;
  if (skill.id === "dash") {
    const mesh = skillPreviewMesh("path");
    const impact = skillPreviewMesh("impact");
    const dir = new THREE.Vector3(state.input.x || 1, 0, state.input.z || 0);
    if (dir.lengthSq() > 0.01) dir.normalize();
    mesh.position.copy(hero.pos).addScaledVector(dir, skill.range / 2).setY(y);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    if (impact) impact.position.copy(hero.pos).addScaledVector(dir, skill.range).setY(markerY);
  } else if (skill.id === "field") {
    skillPreviewMesh("range")?.position.copy(hero.pos).setY(y);
    updateSkillPreviewTargetMarkers(enemiesInRadius(hero.pos, skill.radius));
  } else if (skill.id === "ultimate") {
    const target = nearestEnemy(hero, skill.range);
    skillPreviewMesh("range")?.position.copy(hero.pos).setY(y);
    const impact = skillPreviewMesh("impact");
    if (impact) impact.visible = Boolean(target);
    if (target && impact) impact.position.copy(target.pos).setY(y + 0.01);
    updateSkillPreviewTargetMarkers(target ? enemiesInRadius(target.pos, skill.splashRadius) : []);
  }
}

function skillPreviewMesh(role) {
  return state.skillPreview.meshes.find((mesh) => mesh.userData.previewRole === role) || null;
}

function skillPreviewMeshes(role) {
  return state.skillPreview.meshes.filter((mesh) => mesh.userData.previewRole === role);
}

function updateSkillPreviewTargetMarkers(targets) {
  const markers = skillPreviewMeshes("target");
  for (let i = 0; i < markers.length; i += 1) {
    const target = targets[i];
    markers[i].visible = Boolean(target);
    if (target) markers[i].position.copy(target.pos).setY(skillPreviewVfxConfig.markerYOffset);
  }
}

function enemiesInRadius(pos, radius) {
  return enemies(hero)
    .filter((target) => target.pos.distanceTo(pos) <= radius)
    .sort((a, b) => a.pos.distanceTo(pos) - b.pos.distanceTo(pos))
    .slice(0, skillPreviewVfxConfig.maxTargetMarkers);
}

function skillPreviewRequiredRoles(skill) {
  if (skill.id === "dash") return ["path", "impact"];
  if (skill.id === "field") return ["range", "target"];
  if (skill.id === "ultimate") return ["range", "impact", "target"];
  return ["range"];
}

function nearestEnemy(source, maxRange = Infinity) {
  let best = null;
  let bestD = maxRange;
  for (const target of enemies(source)) {
    const d = distance(source, target);
    if (d < bestD) {
      best = target;
      bestD = d;
    }
  }
  return best;
}

function enemies(source) {
  return [...state.entities, ...state.structures].filter((target) => canTarget(source, target));
}

function canTarget(source, target) {
  if (!source || !target || source === target || !alive(target) || source.team === target.team) return false;
  if (!hasVisionOf(source, target)) return false;
  if (source.team === "neutral") return target.kind === "hero" && target.team !== "neutral";
  if (target.team === "neutral") return source.kind === "hero";
  return source.team !== target.team;
}

function hasVisionOf(source, target) {
  if (!source || !target || source.team === target.team || target.team === "neutral" || target.kind !== "hero") return true;
  if (!isInBush(target)) return true;
  return distance(source, target) <= visionRuntimeConfig.bushRevealRadius || sameBush(source, target);
}

function isVisibleToPlayer(entity) {
  if (!entity || entity === hero || entity.team === hero.team || entity.team === "neutral" || entity.kind === "structure") return true;
  if (entity.kind !== "hero") return true;
  if (!isInBush(entity)) return true;
  return distance(hero, entity) <= visionRuntimeConfig.bushRevealRadius || sameBush(hero, entity);
}

function isInBush(entity) {
  return Boolean(entity && bushAt(entity.pos));
}

function sameBush(a, b) {
  const aBush = bushAt(a?.pos);
  const bBush = bushAt(b?.pos);
  return Boolean(aBush && aBush === bBush);
}

function bushAt(pos) {
  if (!pos) return null;
  return state.bushes.find((bush) => Math.hypot(pos.x - bush.x, pos.z - bush.z) <= bush.radius) || null;
}

function distance(a, b) {
  return a.pos.distanceTo(b.pos);
}

function alive(entity) {
  return entity && entity.hp > 0;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function moveEntity(entity, dx, dz) {
  if (!dx && !dz) return true;
  if (rustCoreReady() && entity.coreId) {
    const accepted = getRustCore().move_entity(entity.coreId, dx, dz);
    if (!accepted) return false;
  }
  let moved = false;
  const nextX = clamp(entity.pos.x + dx, -arena.w / 2 + entity.radius, arena.w / 2 - entity.radius);
  if (!hitsObstacle(nextX, entity.pos.z, entity.radius)) {
    entity.pos.x = nextX;
    moved = moved || Math.abs(dx) > 0.001;
  }
  const nextZ = clamp(entity.pos.z + dz, -arena.h / 2 + entity.radius, arena.h / 2 - entity.radius);
  if (!hitsObstacle(entity.pos.x, nextZ, entity.radius)) {
    entity.pos.z = nextZ;
    moved = moved || Math.abs(dz) > 0.001;
  }
  return moved;
}

function avoidObstacle(entity, dir, distance) {
  const sideA = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
  if (moveEntity(entity, sideA.x * distance, sideA.z * distance)) return;
  const sideB = sideA.multiplyScalar(-1);
  moveEntity(entity, sideB.x * distance, sideB.z * distance);
}

function hitsObstacle(x, z, radius) {
  for (const wall of state.walls) {
    const closest = closestWallPoint(x, z, wall);
    if (Math.hypot(x - closest.x, z - closest.z) < radius + wall.radius) return true;
  }
  for (const structure of state.structures) {
    if (!alive(structure)) continue;
    if (Math.hypot(x - structure.pos.x, z - structure.pos.z) < radius + structure.radius + 0.45) return true;
  }
  return false;
}

function syncEntityMesh(entity) {
  entity.mesh.position.copy(entity.pos);
  if (entity === hero && state.input.active) entity.mesh.rotation.y = Math.atan2(state.input.x, state.input.z);
}

function drawMiniMap() {
  const size = miniMapHost.clientWidth || 132;
  miniCtx.clearRect(0, 0, size, size);
  miniCtx.fillStyle = "#071019";
  miniCtx.fillRect(0, 0, size, size);
  miniCtx.strokeStyle = "#8f7951";
  miniCtx.lineWidth = 2;
  for (const lane of lanes) {
    miniCtx.beginPath();
    miniCtx.moveTo(mapX(lane.points[0].x, size), mapZ(lane.points[0].z, size));
    for (const point of lane.points.slice(1)) miniCtx.lineTo(mapX(point.x, size), mapZ(point.z, size));
    miniCtx.stroke();
  }
  miniCtx.fillStyle = "#7f8a92";
  miniCtx.strokeStyle = "#35514f"; miniCtx.lineCap = "round";
  for (const wall of state.walls) {
    miniCtx.lineWidth = wall.radius * 2 / arena.w * size; miniCtx.beginPath();
    miniCtx.moveTo(mapX(wall.ax, size), mapZ(wall.az, size)); miniCtx.lineTo(mapX(wall.bx, size), mapZ(wall.bz, size)); miniCtx.stroke();
  }
  miniCtx.lineCap = "butt";
  miniCtx.fillStyle = "rgba(80, 190, 110, 0.28)";
  for (const bush of state.bushes) {
    miniCtx.beginPath();
    miniCtx.arc(mapX(bush.x, size), mapZ(bush.z, size), Math.max(2, (bush.radius / arena.w) * size), 0, Math.PI * 2);
    miniCtx.fill();
  }
  for (const e of miniMapDrawableEntities()) {
    miniCtx.fillStyle = miniColor(e);
    miniCtx.beginPath();
    miniCtx.arc(mapX(e.pos.x, size), mapZ(e.pos.z, size), e.kind === "structure" ? 4 : 2.5, 0, Math.PI * 2);
    miniCtx.fill();
  }
}

function miniMapDrawableEntities() {
  return [...state.structures, ...state.entities].filter((entity) => alive(entity) && entity.visibleToPlayer !== false);
}

function miniMapSnapshot() {
  const drawable = miniMapDrawableEntities();
  const candidates = [...state.structures, ...state.entities].filter((entity) => alive(entity));
  return {
    drawn: drawable.length,
    blue: drawable.filter((entity) => entity.team === "blue").length,
    red: drawable.filter((entity) => entity.team === "red").length,
    redHeroes: drawable.filter((entity) => entity.team === "red" && entity.kind === "hero").length,
    neutral: drawable.filter((entity) => entity.team === "neutral").length,
    structures: drawable.filter((entity) => entity.kind === "structure").length,
    hiddenByVision: candidates.length - drawable.length,
    hiddenEnemies: candidates.filter((entity) => entity.team === "red" && entity.visibleToPlayer === false).length,
  };
}

function miniColor(e) {
  if (e === hero) return "#ffffff";
  if (e.campType) return jungleType(e.campType).miniColor;
  if (e.team === "blue") return "#42cfff";
  if (e.team === "red") return "#ff6464";
  return "#d5a560";
}

function mapX(x, size) {
  return ((x + arena.w / 2) / arena.w) * size;
}

function mapZ(z, size) {
  return ((z + arena.h / 2) / arena.h) * size;
}

function setJoystickFromEvent(event) {
  const rect = ui.joystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const x = event.clientX - cx;
  const y = event.clientY - cy;
  const len = Math.min(52, Math.hypot(x, y));
  const a = Math.atan2(y, x);
  state.input.x = Math.cos(a) * (len / 52);
  state.input.z = Math.sin(a) * (len / 52);
  state.input.active = true;
  ui.stick.style.transform = `translate(calc(-50% + ${Math.cos(a) * len}px), calc(-50% + ${Math.sin(a) * len}px))`;
}

ui.joystick.addEventListener("pointerdown", (event) => {
  ui.joystick.setPointerCapture(event.pointerId);
  setJoystickFromEvent(event);
});
ui.joystick.addEventListener("pointermove", (event) => {
  if (state.input.active) setJoystickFromEvent(event);
});
ui.joystick.addEventListener("pointerup", () => {
  state.input.x = 0;
  state.input.z = 0;
  state.input.active = false;
  ui.stick.style.transform = "translate(-50%, -50%)";
});

addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.repeat) return;
  if (key === " ") useAttack();
  if (key === "q") showSkillPreview("dash");
  if (key === "e") showSkillPreview("field");
  if (key === "r") showSkillPreview("ultimate");
  if (key === "b") useRecall();
  if (key === "f") useRecover();
});

addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "q") useDash();
  if (key === "e") useField();
  if (key === "r") useUltimate();
});

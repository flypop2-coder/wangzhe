export const projectileVfxConfig = {
  hero: { speed: 34, radius: 0.18 },
  botHero: { speed: 29, radius: 0.2 },
  structure: { speed: 22, radius: 0.22 },
  geometrySegments: 12,
  emissiveIntensity: 0.55,
  heightOffset: { unit: 1.2, structure: 3 },
};

export const ringVfxConfig = {
  durationSeconds: 0.55,
  scaleRate: 1.8,
  opacity: 0.72,
  innerRadiusRatio: 0.75,
  segments: 36,
  yOffset: 0.05,
  hit: {
    blueColor: 0x7ee4ff,
    redColor: 0xff8d8d,
    fallbackRadius: 1.6,
    targetPadding: 0.6,
  },
  recall: { color: 0x72e7ff, radius: 3.6 },
  recover: { color: 0x35e878, radius: 3.2 },
  levelUp: { color: 0xffd36c, radius: 3.5 },
  victory: { radius: 5.0 },
};

export const skillPreviewVfxConfig = {
  opacity: 0.28,
  yOffset: 0.12,
  markerYOffset: 0.16,
  lineWidth: 0.42,
  segments: 72,
  innerRadiusRatio: 0.965,
  targetInnerRadiusRatio: 0.78,
  impactMarkerRadius: 1.15,
  targetMarkerRadius: 1.05,
  maxTargetMarkers: 6,
};

export const rustEventRingVfx = {
  dash: { color: 0x72e7ff, radius: 2.2 },
  field: { color: 0xf8dc7a, radius: 6.6 },
  ultimate: { color: 0xd972ff, radius: 5.4 },
  recall: ringVfxConfig.recall,
  recover: ringVfxConfig.recover,
  levelUp: ringVfxConfig.levelUp,
  victory: ringVfxConfig.victory,
};

export function projectileStyleForSource(source) {
  if (source?.kind === "structure") return projectileVfxConfig.structure;
  if (source?.kind === "hero" && source.player === false) return projectileVfxConfig.botHero;
  return projectileVfxConfig.hero;
}

export function hitRingColor(team) {
  return team === "red" ? ringVfxConfig.hit.redColor : ringVfxConfig.hit.blueColor;
}

export function hitRingRadius(target, fallbackRadius = 0) {
  if (fallbackRadius > 0) return fallbackRadius;
  if (target) return target.radius + ringVfxConfig.hit.targetPadding;
  return ringVfxConfig.hit.fallbackRadius;
}

export function validateVfxConfig({
  projectile = projectileVfxConfig,
  ring = ringVfxConfig,
  skillPreview = skillPreviewVfxConfig,
  rustEvents = rustEventRingVfx,
} = {}) {
  if (!positiveNumber(projectile.hero?.speed) || !positiveNumber(projectile.hero?.radius)) return false;
  if (!positiveNumber(projectile.botHero?.speed) || !positiveNumber(projectile.botHero?.radius)) return false;
  if (!positiveNumber(projectile.structure?.speed) || !positiveNumber(projectile.structure?.radius)) return false;
  if (!positiveNumber(projectile.geometrySegments) || !positiveNumber(projectile.emissiveIntensity)) return false;
  if (!positiveNumber(projectile.heightOffset?.unit) || !positiveNumber(projectile.heightOffset?.structure)) return false;
  if (!positiveNumber(ring.durationSeconds) || !positiveNumber(ring.scaleRate) || !positiveNumber(ring.opacity)) return false;
  if (!positiveNumber(ring.innerRadiusRatio) || ring.innerRadiusRatio >= 1) return false;
  if (!positiveNumber(ring.segments) || !positiveNumber(ring.yOffset)) return false;
  if (!Number.isInteger(ring.hit?.blueColor) || !Number.isInteger(ring.hit?.redColor)) return false;
  if (!positiveNumber(ring.hit?.fallbackRadius) || !positiveNumber(ring.hit?.targetPadding)) return false;
  for (const key of ["recall", "recover", "levelUp"]) {
    if (!Number.isInteger(ring[key]?.color) || !positiveNumber(ring[key]?.radius)) return false;
  }
  if (!positiveNumber(ring.victory?.radius)) return false;
  if (!positiveNumber(skillPreview.opacity) || skillPreview.opacity >= 1) return false;
  if (!positiveNumber(skillPreview.yOffset) || !positiveNumber(skillPreview.markerYOffset)) return false;
  if (!positiveNumber(skillPreview.lineWidth) || !positiveNumber(skillPreview.segments)) return false;
  if (!positiveNumber(skillPreview.innerRadiusRatio) || skillPreview.innerRadiusRatio >= 1) return false;
  if (!positiveNumber(skillPreview.targetInnerRadiusRatio) || skillPreview.targetInnerRadiusRatio >= 1) return false;
  if (!positiveNumber(skillPreview.impactMarkerRadius) || !positiveNumber(skillPreview.targetMarkerRadius)) return false;
  if (!Number.isInteger(skillPreview.maxTargetMarkers) || skillPreview.maxTargetMarkers < 1) return false;
  for (const [key, config] of Object.entries(rustEvents)) {
    if (!positiveNumber(config?.radius)) return false;
    if (key !== "victory" && !Number.isInteger(config?.color)) return false;
  }
  return true;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

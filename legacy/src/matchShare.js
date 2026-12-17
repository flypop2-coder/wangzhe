export function buildMatchShare(report) {
  const resultLabel = report.result === "victory" ? "胜利" : report.result === "defeat" ? "失败" : "进行中";
  const player = report.player || {};
  const review = report.review || {};
  const mvp = review.mvp || null;
  const coach = review.coach || {};
  const tags = buildShareTags(report, resultLabel, coach.tags || []);
  const title = `${resultLabel} · ${player.name || "原创英雄"} ${kda(player)}`;
  const lines = [
    `原创MOBA战报｜${resultLabel}`,
    `${player.name || "玩家"} ${kda(player)} · ${Number(player.gold || 0)}金`,
    mvp ? `MVP ${mvp.name} ${kda(mvp)} · 影响 ${mvp.impact}` : "MVP 暂无",
    `比分 蓝 ${report.score?.blue ?? 0} : 红 ${report.score?.red ?? 0} · 用时 ${formatDuration(report.timeSeconds || 0)}`,
    `关键事件 击杀 ${review.eventCounts?.kill || 0} · 目标 ${review.eventCounts?.objective || 0} · 经济 ${review.eventCounts?.economy || 0}`,
    `AI教练 ${coach.tags?.length ? coach.tags.join(" · ") : "样本不足"}`,
    review.advice || "继续积累对局样本，下一局复盘会更准确。",
  ];
  return {
    title,
    text: lines.join("\n"),
    tags,
    summary: lines.slice(0, 4).join(" / "),
  };
}

function buildShareTags(report, resultLabel, coachTags) {
  const tags = ["原创MOBA", "5v5", resultLabel];
  const mvpName = report.review?.mvp?.name;
  if (mvpName) tags.push(`MVP:${mvpName}`);
  for (const tag of coachTags.slice(0, 2)) tags.push(tag);
  return tags;
}

function kda(row) {
  return `${Number(row.kills || 0)}/${Number(row.deaths || 0)}/${Number(row.assists || 0)}`;
}

function formatDuration(seconds) {
  const safeSeconds = Math.max(0, Math.round(Number(seconds || 0)));
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, "0");
  const rest = (safeSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}

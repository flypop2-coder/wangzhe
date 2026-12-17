export function buildMatchReview({ rows, combatLog, hero, winner }) {
  const teams = {
    blue: summarizeTeam(rows, "blue"),
    red: summarizeTeam(rows, "red"),
  };
  const eventCounts = combatLog.reduce((counts, entry) => {
    counts[entry.type] = (counts[entry.type] || 0) + 1;
    return counts;
  }, {});
  const sortedRows = [...rows].sort((a, b) => playerImpactScore(b) - playerImpactScore(a));
  const mvp = sortedRows[0] || null;
  const playerRow = rows.find((row) => row.id === hero.id) || rows.find((row) => row.name === hero.name) || null;
  const winningTeam = winner || (teams.blue.kills >= teams.red.kills ? "blue" : "red");
  const coach = buildCoachSummary(playerRow, teams, winningTeam);
  return {
    mvp: mvp ? reviewPlayer(mvp) : null,
    playerImpact: playerRow ? playerImpactScore(playerRow) : 0,
    teams,
    eventCounts: {
      kill: eventCounts.kill || 0,
      objective: eventCounts.objective || 0,
      economy: eventCounts.economy || 0,
    },
    highlight: buildReviewHighlight(teams, winningTeam, mvp),
    advice: coach.primaryAdvice,
    coach,
  };
}

export function summarizeTeam(rows, team) {
  const teamRows = rows.filter((row) => row.team === team);
  return {
    kills: teamRows.reduce((sum, row) => sum + Number(row.kills || 0), 0),
    deaths: teamRows.reduce((sum, row) => sum + Number(row.deaths || 0), 0),
    assists: teamRows.reduce((sum, row) => sum + Number(row.assists || 0), 0),
    gold: teamRows.reduce((sum, row) => sum + Number(row.gold || 0), 0),
    damageDealt: teamRows.reduce((sum, row) => sum + Number(row.damageDealt || 0), 0),
    damageTaken: teamRows.reduce((sum, row) => sum + Number(row.damageTaken || 0), 0),
  };
}

export function reviewPlayer(row) {
  return {
    id: row.id,
    team: row.team,
    name: row.name,
    kills: Number(row.kills || 0),
    deaths: Number(row.deaths || 0),
    assists: Number(row.assists || 0),
    gold: Number(row.gold || 0),
    damageDealt: Number(row.damageDealt || 0),
    damageTaken: Number(row.damageTaken || 0),
    impact: playerImpactScore(row),
  };
}

export function playerImpactScore(row) {
  return Math.round(
    Number(row.kills || 0) * 320
    + Number(row.assists || 0) * 160
    + Number(row.gold || 0) * 0.28
    + Number(row.damageDealt || 0) * 0.08
    + Number(row.damageTaken || 0) * 0.035
    - Number(row.deaths || 0) * 180
  );
}

function buildReviewHighlight(teams, winningTeam, mvp) {
  const loser = winningTeam === "blue" ? "red" : "blue";
  const goldLead = teams[winningTeam].gold - teams[loser].gold;
  const damageLead = teams[winningTeam].damageDealt - teams[loser].damageDealt;
  const teamName = winningTeam === "blue" ? "蓝方" : "红方";
  const leader = mvp ? `${mvp.name}带动节奏` : `${teamName}掌控节奏`;
  if (goldLead >= 600) return `${leader}，${teamName}经济领先 ${goldLead}。`;
  if (damageLead >= 800) return `${leader}，${teamName}输出压制 ${damageLead}。`;
  return `${leader}，关键资源处理更稳定。`;
}

function buildReviewAdvice(playerRow, teams, winningTeam) {
  return buildCoachSummary(playerRow, teams, winningTeam).primaryAdvice;
}

function buildCoachSummary(playerRow, teams, winningTeam) {
  if (!playerRow) {
    return {
      tags: ["样本不足"],
      primaryAdvice: "继续积累关键事件样本，复盘会更准确。",
      metrics: {
        killParticipation: 0,
        goldShare: 0,
        damageShare: 0,
        damageTakenShare: 0,
      },
    };
  }
  const team = teams[playerRow.team];
  const won = playerRow.team === winningTeam;
  const deaths = Number(playerRow.deaths || 0);
  const metrics = {
    killParticipation: team.kills > 0 ? Math.round(((Number(playerRow.kills || 0) + Number(playerRow.assists || 0)) / team.kills) * 100) : 0,
    goldShare: percentShare(playerRow.gold, team.gold),
    damageShare: percentShare(playerRow.damageDealt, team.damageDealt),
    damageTakenShare: percentShare(playerRow.damageTaken, team.damageTaken),
  };
  const tags = [];
  if (metrics.killParticipation >= 60) tags.push("高参团");
  else if (metrics.killParticipation < 35) tags.push("参团偏低");
  if (metrics.goldShare >= 24) tags.push("经济核心");
  if (metrics.damageShare >= 30) tags.push("输出核心");
  if (metrics.damageTakenShare >= 30) tags.push("前排承压");
  if (deaths >= 3) tags.push("阵亡偏多");
  if (!tags.length) tags.push(won ? "节奏稳定" : "等待机会");
  let primaryAdvice = "对局中段需要更早抱团换资源，避免被逐个击破。";
  if (deaths >= 3) primaryAdvice = "下局优先减少无视野交战，保留技能等队友到位。";
  else if (metrics.killParticipation < 35) primaryAdvice = "多跟随兵线转中立资源，提升参团率和地图影响。";
  else if (metrics.goldShare >= 24 && won) primaryAdvice = "经济领先时继续围绕优势路推进，压缩敌方野区资源。";
  else if (metrics.damageShare >= 30) primaryAdvice = "保持输出位置，等前排开视野后再进场收割。";
  else if (won) primaryAdvice = "节奏选择不错，可以继续围绕优势路滚动推塔。";
  return { tags, primaryAdvice, metrics };
}

function percentShare(value, total) {
  return total > 0 ? Math.round((Number(value || 0) / total) * 100) : 0;
}

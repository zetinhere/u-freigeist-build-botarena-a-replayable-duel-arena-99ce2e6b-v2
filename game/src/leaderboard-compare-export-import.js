// Round-robin leaderboard, version comparison, and duel-log export/import —
// all computed live from the same engine the arena screen plays.
import { runDuel } from './duel-engine-sealed-bid-replay.js';

export const LEAGUE_SEEDS = [7, 42, 2026];

// Every pair duels on every league seed (each duel already plays both seat orders).
// League points: win 3, draw 1, loss 0. Ranked by points, then average score.
export function roundRobinLeaderboard(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map(b => [b.id, { bot: b, played: 0, won: 0, drawn: 0, lost: 0, points: 0, scored: 0 }]));
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++)
    for (const seed of seeds) {
      const d = runDuel(bots[i], bots[j], seed);
      const A = table.get(bots[i].id), B = table.get(bots[j].id);
      A.played++; B.played++; A.scored += d.totalA; B.scored += d.totalB;
      if (d.winner === 'draw') { A.drawn++; B.drawn++; A.points++; B.points++; }
      else if (d.winner === 'A') { A.won++; B.lost++; A.points += 3; }
      else { B.won++; A.lost++; B.points += 3; }
    }
  return [...table.values()].map(r => ({ ...r, avg: r.scored / r.played }))
    .sort((x, y) => y.points - x.points || y.avg - x.avg);
}

// Same three opponents, same seeds, two versions of one bot: what actually changed?
export function compareBotVersions(oldBot, newBot, opponents, seeds = LEAGUE_SEEDS) {
  const legs = opponents.map(foe => {
    let oldScore = 0, newScore = 0, changed = 0, orders = 0;
    for (const seed of seeds) {
      const before = runDuel(oldBot, foe, seed), after = runDuel(newBot, foe, seed);
      oldScore += before.totalA; newScore += after.totalA;
      before.rows.forEach((r, k) => { orders++;
        if (r.winner !== after.rows[k].winner || r.profit !== after.rows[k].profit) changed++; });
    }
    return { foe, oldScore, newScore, delta: newScore - oldScore, changed, orders };
  });
  const sum = k => legs.reduce((t, l) => t + l[k], 0);
  return { legs, oldTotal: sum('oldScore'), newTotal: sum('newScore'),
    delta: sum('newScore') - sum('oldScore'), changed: sum('changed'), orders: sum('orders') };
}

// Export a finished duel as JSON; importing it re-runs the seed and checks the hash,
// so a shared log either reproduces exactly or is rejected as tampered/stale.
export function exportDuelLogJson(duel) {
  return JSON.stringify({ app: 'neon-ledger-botarena', version: 2, seed: duel.seed,
    botA: duel.botA, botB: duel.botB, totalA: duel.totalA, totalB: duel.totalB,
    hash: duel.hash, rows: duel.rows }, null, 1);
}
export function importDuelLogJson(text, resolveBot) {
  const data = JSON.parse(text);
  if (data.app !== 'neon-ledger-botarena') throw new Error('not a Neon Ledger duel log');
  const rerun = runDuel(resolveBot(data.botA), resolveBot(data.botB), data.seed);
  if (rerun.hash !== data.hash) throw new Error(`hash mismatch: log ${data.hash}, replay ${rerun.hash}`);
  return rerun;
}

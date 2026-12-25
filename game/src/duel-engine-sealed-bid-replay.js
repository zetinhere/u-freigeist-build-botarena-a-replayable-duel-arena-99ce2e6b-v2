// Neon Ledger duel engine — the sealed-bid rules, exactly, and nothing else.
// 30 orders (size 1-5, ceiling 8-28) · 24 capacity per bot per playing ·
// cost 3/unit · a bid counts only if cost < bid <= ceiling and capacity fits ·
// lowest valid bid wins, ties go to the LEFT seat (fixed, shown in the UI) ·
// winner pays capacity and banks bid-cost · no valid bid -> order unclaimed ·
// the same 30 orders are played twice, seats swapped, capacity reset to 24.
export const ORDERS_PER_DUEL = 30, START_CAPACITY = 24, COST_PER_UNIT = 3;

export function seededRandom(seed) { // mulberry32: tiny, stable across browsers
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function ordersFromSeed(seed) {
  const rnd = seededRandom(seed * 2654435761);
  return Array.from({ length: ORDERS_PER_DUEL }, (_, i) => ({
    n: i + 1, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21),
  })).map(o => ({ ...o, cost: o.size * COST_PER_UNIT }));
}
export function hashDuelLog(text) { // FNV-1a, shown beside the seed so a replay can be verified at a glance
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return '#' + (h >>> 0).toString(16).padStart(8, '0');
}
const validBid = (bid, order, capacity) =>
  Number.isInteger(bid) && bid > order.cost && bid <= order.ceiling && capacity >= order.size;

// One playing: leftBot sits in the tie-priority seat. Bots see only public state.
export function playHalf(orders, leftBot, rightBot, seed, half) {
  const cap = { left: START_CAPACITY, right: START_CAPACITY };
  const score = { left: 0, right: 0 }, won = { left: 0, right: 0 };
  const rows = orders.map((order, i) => {
    const state = seat => ({ order, index: i, ordersLeft: orders.length - i, half, seed,
      myCapacity: cap[seat], foeCapacity: cap[seat === 'left' ? 'right' : 'left'],
      myScore: score[seat], foeScore: score[seat === 'left' ? 'right' : 'left'],
      validLow: order.cost + 1, validHigh: order.ceiling });
    const bidL = leftBot.bid(state('left')), bidR = rightBot.bid(state('right'));
    const okL = validBid(bidL, order, cap.left), okR = validBid(bidR, order, cap.right);
    let winner = null;
    if (okL && okR) winner = bidL <= bidR ? 'left' : 'right'; // tie -> left seat, always
    else if (okL) winner = 'left'; else if (okR) winner = 'right';
    let profit = 0;
    if (winner) { const bid = winner === 'left' ? bidL : bidR; profit = bid - order.cost;
      cap[winner] -= order.size; score[winner] += profit; won[winner]++; }
    return { half, n: order.n, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bidLeft: bidL ?? null, bidRight: bidR ?? null, okLeft: okL, okRight: okR, winner, profit,
      capLeft: cap.left, capRight: cap.right, scoreLeft: score.left, scoreRight: score.right };
  });
  return { rows, score, won, capLeft: cap.left, capRight: cap.right };
}

// Full duel: half 1 as seated, half 2 with seats swapped on the identical order sequence.
export function runDuel(botA, botB, seed) {
  const orders = ordersFromSeed(seed);
  const h1 = playHalf(orders, botA, botB, seed, 1);
  const h2 = playHalf(orders, botB, botA, seed, 2); // swapped: B now holds tie priority
  const totalA = h1.score.left + h2.score.right, totalB = h1.score.right + h2.score.left;
  const rows = [...h1.rows, ...h2.rows];
  const logText = rows.map(r => [r.half, r.n, r.size, r.ceiling, r.bidLeft, r.bidRight, r.winner, r.profit].join(':')).join('|');
  return { seed, botA: botA.id, botB: botB.id, orders, halves: [h1, h2], rows,
    totalA, totalB, winner: totalA === totalB ? 'draw' : totalA > totalB ? 'A' : 'B',
    hash: hashDuelLog(`${botA.id}v${botB.id}@${seed}|` + logText) };
}
export function explainRow(row, leftName, rightName) {
  const L = row.bidLeft == null ? 'passed' : `bid ${row.bidLeft}${row.okLeft ? '' : ' (invalid)'}`;
  const R = row.bidRight == null ? 'passed' : `bid ${row.bidRight}${row.okRight ? '' : ' (invalid)'}`;
  if (!row.winner) return `No valid bid — order unclaimed. ${leftName} ${L}, ${rightName} ${R}; a counting bid had to be ${row.cost + 1}–${row.ceiling}.`;
  const name = row.winner === 'left' ? leftName : rightName;
  const tie = row.okLeft && row.okRight && row.bidLeft === row.bidRight;
  const why = tie ? 'equal bids, left seat has tie priority' :
    row.okLeft && row.okRight ? 'lowest valid bid wins' : 'the only valid bid';
  return `${name} takes it: ${why}. Banks ${row.profit} (bid − cost ${row.cost}), spends ${row.size} capacity.`;
}

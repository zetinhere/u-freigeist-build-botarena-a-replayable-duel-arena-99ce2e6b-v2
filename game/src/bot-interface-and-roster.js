// The bot interface every duellist implements — and the eight house bots.
//   bot = { id, name, tag, blurb, bid(state) -> integer bid | null to pass }
// state = { order {n,size,ceiling,cost}, index, ordersLeft, half, seed,
//           myCapacity, foeCapacity, myScore, foeScore, validLow, validHigh }
// A bot must be deterministic: same state in, same bid out (seed any randomness
// from state.seed + state.index + state.half, as WILDCARD does).
import { seededRandom } from './duel-engine-sealed-bid-replay.js';

const clampBid = (s, want) => {
  if (s.myCapacity < s.order.size || s.validLow > s.validHigh) return null;
  return Math.max(s.validLow, Math.min(s.validHigh, Math.round(want)));
};
const headroom = s => (s.order.ceiling - s.order.cost) / s.order.size; // profit ceiling per unit

export const BOTS = [
  { id: 'kestrel', name: 'KESTREL', tag: 'value sniper', color: '#22d3ee',
    blurb: 'Only strikes when headroom per unit is rich; bids lean to win cheap.',
    bid: s => headroom(s) < 2.2 ? null : clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * 0.28) },
  { id: 'kestrel2', name: 'KESTREL mk2', tag: 'value sniper, tuned', color: '#67e8f9',
    blurb: 'mk2 lowers the strike bar late in a half; bids bolder with capacity to spare, leaner as it runs low.',
    bid: s => { const bar = s.ordersLeft < 9 ? 1.4 : 2.1; if (headroom(s) < bar) return null;
      const shade = s.myCapacity > 14 ? 0.32 : 0.30;
      return clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * shade); } },
  { id: 'mule', name: 'MULE', tag: 'bulk hauler', color: '#f59e0b',
    blurb: 'Loves big orders, ignores small ones, bids near the ceiling to secure volume.',
    bid: s => s.order.size < 3 ? null : clampBid(s, s.order.ceiling - 1) },
  { id: 'oracle', name: 'ORACLE-9', tag: 'expected-value calculator', color: '#a78bfa',
    blurb: 'Prices every order by headroom and capacity scarcity; passes thin margins.',
    bid: s => { const scarcity = 1 - s.myCapacity / 24; if (headroom(s) < 1.1 + scarcity) return null;
      return clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * (0.45 - scarcity * 0.2)); } },
  { id: 'oracle2', name: 'ORACLE-9 mk2', tag: 'EV + endgame', color: '#c4b5fd',
    blurb: 'mk2 spends leftover capacity aggressively in the last eight orders.',
    bid: s => { const end = s.ordersLeft <= 8; const scarcity = 1 - s.myCapacity / 24;
      if (!end && headroom(s) < 1.0 + scarcity) return null;
      return clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * (end ? 0.18 : 0.42 - scarcity * 0.2)); } },
  { id: 'wildcard', name: 'WILDCARD', tag: 'seeded gambler', color: '#fb7185',
    blurb: 'Random-looking bids, fully seeded — replay the seed, replay the gamble.',
    bid: s => { const r = seededRandom(s.seed * 7919 + s.half * 104729 + s.index * 31 + 7)();
      if (r < 0.18) return null;
      return clampBid(s, s.validLow + r * (s.validHigh - s.validLow)); } },
  { id: 'penny', name: 'PENNY', tag: 'floor bidder', color: '#34d399',
    blurb: 'Always bids the floor (cost+1). Wins ties from the left seat, banks little.',
    bid: s => clampBid(s, s.validLow) },
  { id: 'vault', name: 'VAULT', tag: 'capacity miser', color: '#facc15',
    blurb: 'Hoards capacity for fat orders; only opens the vault above 3.4/unit headroom.',
    bid: s => headroom(s) < 3.4 && s.ordersLeft > 6 ? null
      : clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * 0.33) },
];
export const botById = id => BOTS.find(b => b.id === id) || BOTS[0];

// Developer screen: build a custom bot from two knobs, same interface as the house bots.
export function makeCustomBot({ name = 'MY BOT', minHeadroom = 1.8, aggression = 0.3 } = {}) {
  return { id: 'custom', name: String(name).slice(0, 14) || 'MY BOT', tag: 'your bot', color: '#f472b6',
    blurb: `Passes below ${minHeadroom}/unit headroom; bids cost+1 + ${Math.round(aggression * 100)}% of the gap.`,
    bid: s => (s.order.ceiling - s.order.cost) / s.order.size < minHeadroom ? null
      : clampBid(s, s.order.cost + 1 + (s.order.ceiling - s.order.cost) * aggression) };
}

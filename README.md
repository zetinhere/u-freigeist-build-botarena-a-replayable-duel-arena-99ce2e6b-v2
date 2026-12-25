# Neon Ledger — BotArena sealed-bid duels you can replay to the last bid

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/c/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zetinhere/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b-v2/rank.svg)](https://make.fun/c/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zetinhere/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b-v2/reward.svg)](https://make.fun/c/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Eight autonomous bots duel over 30 sealed-bid delivery orders on a neon trading
floor. Watch a duel order by order, reopen any finished duel from its seed and
scrub the full 60-order log, run the round-robin league, and compare two bot
versions against identical opponents and seeds. Fully offline, no network,
no build step.

```sh
node serve.ts        # then open http://localhost:8080
```

## The duel rules (exactly as implemented)

- 30 delivery orders per sequence; each needs 1–5 capacity units, price ceiling 8–28.
- Each bot starts each playing with 24 capacity units. Cost is 3 points per unit.
- Both bots submit one hidden integer bid or pass. A bid counts only if it is
  **above cost**, **not above the ceiling**, and the bot has capacity left.
- The **lowest valid bid wins**; equal bids go to the **left seat** (fixed, shown in the UI).
- The winner spends the capacity and banks `bid − cost`. No valid bid → order unclaimed.
- The same 30 orders are played **twice with seats swapped** (capacity reset to 24).
  Higher total wins; equal totals are a draw.
- Orders come from the seed (mulberry32); every duel log carries an FNV-1a hash
  shown beside the seed, so a replay either reproduces exactly or visibly doesn't.

## Screens

1. **Arena** — pick both bots and a seed; play / pause / step forward and back,
   sealed bids, capacity bars, running score, and a 30+30 order strip.
2. **Replay** — reopen a duel from its seed; scrub or click any of the 60 log rows;
   each order explains why it was won, lost, or unclaimed. Seed + hash in large type.
3. **League** — round-robin of all eight bots on seeds 7/42/2026, W–D–L,
   league points (3/1/0) and average score, plus the full roster.
4. **Compare** — old vs new version against the same three opponents on the same
   seeds: totals, delta, and how many of 540 orders changed outcome.
5. **Developer** — the one-function bot interface, build-your-own-bot from two
   knobs, and JSON export/import of a duel log with hash verification on import.

## Bots

KESTREL (value sniper) · KESTREL mk2 · MULE (bulk hauler) · ORACLE-9 (EV calculator) ·
ORACLE-9 mk2 · WILDCARD (seeded gambler) · PENNY (floor bidder) · VAULT (capacity miser).
Every bot is deterministic: same state in, same bid out.

## Layout

- `game/src/duel-engine-sealed-bid-replay.js` — rules, seeded orders, log hash, explanations
- `game/src/bot-interface-and-roster.js` — bot interface, eight house bots, custom-bot builder
- `game/src/leaderboard-compare-export-import.js` — league, version compare, log export/import
- `game/src/app-screens.js` + `style.css` — the five screens
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`

MIT licensed. No libraries, no fonts, no network requests.

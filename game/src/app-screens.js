// Neon Ledger screens: Arena, Replay, League, Compare, Developer.
// Every number on every screen comes from runDuel / roundRobinLeaderboard /
// compareBotVersions at render time — no canned results anywhere.
import { runDuel, explainRow, START_CAPACITY } from './duel-engine-sealed-bid-replay.js';
import { BOTS, botById, makeCustomBot } from './bot-interface-and-roster.js';
import { roundRobinLeaderboard, compareBotVersions, exportDuelLogJson, importDuelLogJson, LEAGUE_SEEDS }
  from './leaderboard-compare-export-import.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q = new URLSearchParams(location.search);
const S = { tab: q.get('shot') || 'arena', a: q.get('a') || 'kestrel2', b: q.get('b') || 'vault',
  seed: +(q.get('seed') || 42), step: +(q.get('step') || 0), playing: false, timer: null,
  old: 'kestrel', neu: 'kestrel2', custom: null, msg: '' };
const botOpts = sel => BOTS.map(b => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${b.name} — ${b.tag}</option>`).join('');
const resolve = id => id === 'custom' && S.custom ? S.custom : botById(id);
const duel = () => runDuel(resolve(S.a), resolve(S.b), S.seed);
// Seat mapping: half 1 A is left, half 2 seats swap so B is left.
const seatBots = half => half === 1 ? [resolve(S.a), resolve(S.b)] : [resolve(S.b), resolve(S.a)];

function tabs() {
  $('#tabs').innerHTML = [['arena','⚔ ARENA'],['replay','↺ REPLAY'],['league','🏆 LEAGUE'],['compare','⇄ COMPARE'],['dev','⌨ DEVELOPER']]
    .map(([id, label]) => `<button data-tab="${id}" class="${S.tab === id ? 'on' : ''}">${label}</button>`).join('');
  document.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => { stop(); S.tab = el.dataset.tab; render(); });
}
function fighter(bot, score, cap, bid, ok, won) {
  return `<div class="fighter" style="border-color:${bot.color};background:linear-gradient(180deg,${bot.color}22,transparent)">
    <div class="name" style="color:${bot.color}">${esc(bot.name)}</div><div class="tag">${esc(bot.tag)}${won ? ' · ★ order won' : ''}</div>
    <div class="score">${score}</div><div class="tag">points banked</div>
    <div class="capbar"><i style="width:${cap / START_CAPACITY * 100}%;background:${bot.color}"></i></div>
    <div class="tag">capacity ${cap} / ${START_CAPACITY}</div>
    <div class="bid">${bid == null ? '✋ PASS' : `sealed bid <b>${bid}</b>${ok ? '' : ' <span style="color:#fb7185">invalid</span>'}`}</div></div>`;
}
function arena() {
  const d = duel(), step = Math.min(S.step, 60), row = step ? d.rows[step - 1] : null;
  const half = row ? row.half : 1, [L, R] = seatBots(half);
  const next = step < 60 ? d.rows[step] : null;
  const strip = h => `<div class="strip">${d.rows.filter(r => r.half === h).map((r, i) => {
    const idx = (h - 1) * 30 + i, done = idx < step;
    const col = !done ? '#26265a' : !r.winner ? '#475569' : (r.winner === 'left' ? seatBots(h)[0] : seatBots(h)[1]).color;
    return `<i style="background:${col};${idx === step - 1 ? 'outline:2px solid #fff' : ''}" title="order ${r.n}"></i>`; }).join('')}</div>`;
  $('#screen').innerHTML = `
  <div class="controls">
    <div><label>LEFT SEAT · HALF 1 (TIE PRIORITY)</label><select id="selA">${botOpts(S.a)}</select></div>
    <div><label>RIGHT SEAT</label><select id="selB">${botOpts(S.b)}</select></div>
    <div><label>SEED</label><input id="seed" type="number" value="${S.seed}" style="width:110px"></div>
    <button class="ghost" id="back">◀ step</button><button class="act" id="play">${S.playing ? '❚❚ PAUSE' : '▶ PLAY DUEL'}</button>
    <button class="ghost" id="fwd">step ▶</button><button class="ghost" id="reset">reset</button>
    <div class="sp"></div><div style="text-align:right"><span style="color:#818cf8;font-size:11px;letter-spacing:2px">SEED ${S.seed} · LOG HASH</span>
    <div style="font-size:30px;font-weight:900;color:#facc15">${d.hash}</div></div>
  </div>
  <div class="vs">${fighter(L, row ? row.scoreLeft : 0, row ? row.capLeft : 24, row?.bidLeft, row?.okLeft, row?.winner === 'left')}
    <div class="ordercard"><div class="n">${row ? `HALF ${half} · ORDER ${row.n} / 30` : 'READY'}</div>
      <div class="big">${row ? `📦 ×${row.size}` : '⚔'}</div>
      <div class="row"><div>ceiling<b>${row ? row.ceiling : '—'}</b></div><div>cost<b>${row ? row.cost : '—'}</b></div>
      <div>valid bid<b>${row ? (row.cost + 1 <= row.ceiling ? `${row.cost + 1}–${row.ceiling}` : 'none') : '—'}</b></div></div>
      <div style="margin-top:12px;color:#f9a8d4">${step >= 60 ? `🏁 ${d.winner === 'draw' ? 'DRAW' : esc(resolve(d.winner === 'A' ? S.a : S.b).name) + ' WINS'} ${d.totalA}–${d.totalB}`
        : next ? `next: half ${next.half} order ${next.n}` : ''}</div></div>
    ${fighter(R, row ? row.scoreRight : 0, row ? row.capRight : 24, row?.bidRight, row?.okRight, row?.winner === 'right')}</div>
  <div class="why">${row ? esc(explainRow(row, L.name, R.name)) : 'Pick two bots and a seed, press PLAY — both bids stay sealed until the order resolves.'}</div>
  <label>HALF 1 — AS SEATED</label>${strip(1)}<label>HALF 2 — SEATS SWAPPED, SAME 30 ORDERS, CAPACITY RESET TO 24</label>${strip(2)}`;
  $('#selA').onchange = e => { S.a = e.target.value; S.step = 0; render(); };
  $('#selB').onchange = e => { S.b = e.target.value; S.step = 0; render(); };
  $('#seed').onchange = e => { S.seed = +e.target.value || 1; S.step = 0; render(); };
  $('#fwd').onclick = () => { S.step = Math.min(60, S.step + 1); render(); };
  $('#back').onclick = () => { S.step = Math.max(0, S.step - 1); render(); };
  $('#reset').onclick = () => { stop(); S.step = 0; render(); };
  $('#play').onclick = () => S.playing ? (stop(), render()) : (S.playing = true,
    S.timer = setInterval(() => { S.step++; if (S.step >= 60) { S.step = 60; stop(); } render(); }, 650), render());
}
function stop() { S.playing = false; clearInterval(S.timer); }

function replay() {
  const d = duel(), step = Math.max(1, Math.min(S.step || 38, 60)), row = d.rows[step - 1];
  const [L, R] = seatBots(row.half);
  $('#screen').innerHTML = `
  <div class="controls"><div><label>BOT A</label><select id="selA">${botOpts(S.a)}</select></div>
    <div><label>BOT B</label><select id="selB">${botOpts(S.b)}</select></div>
    <div><label>REOPEN FROM SEED</label><input id="seed" type="number" value="${S.seed}" style="width:110px"></div>
    <button class="act" id="open">↺ REPLAY THIS SEED</button><div class="sp"></div>
    <div class="seedhash" style="text-align:right"><small>SEED ${S.seed} · DUEL-LOG HASH — SAME SEED, SAME LOG, ALWAYS</small>${d.hash}</div></div>
  <input type="range" id="scrub" min="1" max="60" value="${step}">
  <div class="why"><b>Half ${row.half} · order ${row.n}</b> (size ${row.size}, ceiling ${row.ceiling}, cost ${row.cost}) — ${esc(explainRow(row, L.name, R.name))}
    &nbsp;Running: ${esc(L.name)} ${row.scoreLeft} · ${esc(R.name)} ${row.scoreRight} · capacity ${row.capLeft}/${row.capRight}</div>
  <div class="panel" style="max-height:330px;overflow:auto;padding:6px 16px"><table>
    <tr><th>HALF</th><th>#</th><th>SIZE</th><th>CEILING</th><th>COST</th><th>LEFT BID</th><th>RIGHT BID</th><th>WINNER</th><th>BANKED</th><th>SCORE L–R</th></tr>
    ${d.rows.map((r, i) => { const [l, rr] = seatBots(r.half); return `<tr class="${i === step - 1 ? 'hl' : ''}" data-row="${i + 1}" style="cursor:pointer">
      <td>${r.half}</td><td>${r.n}</td><td>${r.size}</td><td>${r.ceiling}</td><td>${r.cost}</td>
      <td>${r.bidLeft ?? 'pass'}${r.bidLeft != null && !r.okLeft ? ' ✗' : ''}</td><td>${r.bidRight ?? 'pass'}${r.bidRight != null && !r.okRight ? ' ✗' : ''}</td>
      <td>${r.winner ? esc((r.winner === 'left' ? l : rr).name) : '— unclaimed'}</td><td>${r.profit || ''}</td><td>${r.scoreLeft}–${r.scoreRight}</td></tr>`; }).join('')}
  </table></div>
  <p class="sub" style="margin-top:10px">Final: ${esc(resolve(S.a).name)} ${d.totalA} — ${d.totalB} ${esc(resolve(S.b).name)} · click any row or drag the scrubber · export this log from Developer and re-import it to verify the hash.</p>`;
  $('#selA').onchange = e => { S.a = e.target.value; render(); };
  $('#selB').onchange = e => { S.b = e.target.value; render(); };
  $('#open').onclick = () => { S.seed = +$('#seed').value || 1; S.step = 1; render(); };
  $('#scrub').oninput = e => { S.step = +e.target.value; render(); };
  document.querySelectorAll('[data-row]').forEach(el => el.onclick = () => { S.step = +el.dataset.row; render(); });
}

function league() {
  const rows = roundRobinLeaderboard(BOTS), max = Math.max(...rows.map(r => r.avg));
  $('#screen').innerHTML = `<h2>🏆 League — <span class="pink">every bot vs every bot</span></h2>
  <p class="sub">Round-robin on seeds ${LEAGUE_SEEDS.join(', ')} · each duel plays both seat orders · 3 pts win / 1 draw · computed live by the duel engine, click a bot to take it into the arena.</p>
  <div class="panel"><table><tr><th>#</th><th>BOT</th><th>PLAYED</th><th>W–D–L</th><th>LEAGUE PTS</th><th>AVG SCORE / DUEL</th><th></th></tr>
  ${rows.map((r, i) => `<tr data-bot="${r.bot.id}" style="cursor:pointer"><td>${i === 0 ? '👑' : i + 1}</td>
    <td><b style="color:${r.bot.color}">${r.bot.name}</b> <span style="color:#818cf8">${r.bot.tag}</span></td>
    <td>${r.played}</td><td>${r.won}–${r.drawn}–${r.lost}</td><td><b style="font-size:20px">${r.points}</b></td>
    <td>${r.avg.toFixed(1)}</td><td><div class="bar"><i style="width:${r.avg / max * 100}%;background:${r.bot.color}"></i></div></td></tr>`).join('')}
  </table></div>
  <div class="grid3" style="margin-top:14px;grid-template-columns:repeat(4,1fr)">${BOTS.map(b =>
    `<div class="panel" style="padding:12px"><b style="color:${b.color}">${b.name}</b>
     <div style="color:#a5b4fc;font-size:12.5px;margin-top:4px">${esc(b.blurb)}</div></div>`).join('')}</div>`;
  document.querySelectorAll('[data-bot]').forEach(el => el.onclick = () => { S.a = el.dataset.bot; S.step = 0; S.tab = 'arena'; render(); });
}

function compare() {
  const foes = ['oracle', 'mule', 'wildcard'].map(botById);
  const c = compareBotVersions(botById(S.old), botById(S.neu), foes);
  const max = Math.max(...c.legs.flatMap(l => [l.oldScore, l.newScore]));
  $('#screen').innerHTML = `<h2>⇄ Compare versions — <span class="pink">same foes, same seeds, what changed?</span></h2>
  <div class="controls"><div><label>OLD VERSION</label><select id="old">${botOpts(S.old)}</select></div>
    <div><label>NEW VERSION</label><select id="neu">${botOpts(S.neu)}</select></div>
    <div class="sp"></div><div class="kpis"><div><b>${c.oldTotal}</b><span>OLD TOTAL</span></div>
    <div><b>${c.newTotal}</b><span>NEW TOTAL</span></div>
    <div><b style="color:${c.delta >= 0 ? '#34d399' : '#fb7185'}">${c.delta >= 0 ? '+' : ''}${c.delta}</b><span>DELTA</span></div>
    <div><b>${c.changed}/${c.orders}</b><span>ORDERS CHANGED</span></div></div></div>
  <div class="panel"><table><tr><th>OPPONENT (SEEDS ${LEAGUE_SEEDS.join(', ')})</th><th>OLD</th><th></th><th>NEW</th><th></th><th>Δ</th><th>ORDERS CHANGED</th></tr>
  ${c.legs.map(l => `<tr><td><b style="color:${l.foe.color}">${l.foe.name}</b></td><td>${l.oldScore}</td>
    <td><div class="bar"><i style="width:${l.oldScore / max * 100}%;background:#64748b"></i></div></td><td>${l.newScore}</td>
    <td><div class="bar"><i style="width:${l.newScore / max * 100}%;background:#34d399"></i></div></td>
    <td><b style="color:${l.delta >= 0 ? '#34d399' : '#fb7185'}">${l.delta >= 0 ? '+' : ''}${l.delta}</b></td><td>${l.changed} / ${l.orders}</td></tr>`).join('')}
  </table></div>${devStrip()}`;
  $('#old').onchange = e => { S.old = e.target.value; render(); };
  $('#neu').onchange = e => { S.neu = e.target.value; render(); };
  wireDev();
}
function devStrip() {
  return `<div class="panel" style="margin-top:14px"><label>⌨ DEVELOPER — BOT INTERFACE · BUILD YOUR OWN · EXPORT / IMPORT A DUEL LOG</label>
  <div class="grid3"><pre>bot = { id, name, tag, blurb,
  bid(state) -> int | null }  // null = pass
state = { order{size,ceiling,cost},
  ordersLeft, half, seed, myCapacity,
  foeCapacity, myScore, foeScore,
  validLow, validHigh }  // deterministic!</pre>
  <div><label>YOUR BOT NAME</label><input id="cname" type="text" value="MY BOT" style="width:100%">
    <label style="margin-top:8px">MIN HEADROOM / UNIT TO BID</label><input id="chead" type="number" step="0.1" value="1.8" style="width:100%">
    <label style="margin-top:8px">AGGRESSION 0–1 (0 = floor bid)</label><input id="cagg" type="number" step="0.05" value="0.3" style="width:100%">
    <button class="act" id="cgo" style="margin-top:10px">⚔ DUEL MY BOT vs KESTREL</button></div>
  <div><label>DUEL LOG JSON (EXPORT / IMPORT — HASH VERIFIED ON IMPORT)</label>
    <textarea id="logbox" rows="5" style="width:100%" placeholder="Export fills this; paste a log here and import to replay it"></textarea>
    <button class="ghost" id="exp">⬇ export current duel</button> <button class="ghost" id="imp">⬆ import &amp; replay</button>
    <div id="devmsg" style="color:#facc15;margin-top:6px;font-size:13px">${esc(S.msg)}</div></div></div></div>`;
}
function wireDev() {
  const go = $('#cgo'); if (!go) return;
  go.onclick = () => { S.custom = makeCustomBot({ name: $('#cname').value, minHeadroom: +$('#chead').value, aggression: +$('#cagg').value });
    S.a = 'custom'; S.b = 'kestrel'; S.step = 60; S.tab = 'arena'; render(); };
  $('#exp').onclick = () => { $('#logbox').value = exportDuelLogJson(duel()); S.msg = 'exported — hash ' + duel().hash; $('#devmsg').textContent = S.msg; };
  $('#imp').onclick = () => { try { const d = importDuelLogJson($('#logbox').value, resolve);
      S.a = d.botA; S.b = d.botB; S.seed = d.seed; S.step = 60; S.tab = 'replay'; S.msg = ''; render();
    } catch (e) { S.msg = '✗ ' + e.message; $('#devmsg').textContent = S.msg; } };
}
function dev() {
  $('#screen').innerHTML = `<h2>⌨ Developer — <span class="pink">write a bot in one function</span></h2>
  <p class="sub">House bots: ${BOTS.map(b => `<b style="color:${b.color}">${b.name}</b> ${esc(b.blurb)}`).join(' · ')}</p>${devStrip()}`;
  wireDev();
}
function render() { tabs(); ({ arena, replay, league, compare, dev })[S.tab](); }
if (S.tab === 'arena' && !q.get('step')) S.step = 18;
if (S.tab === 'replay' && !q.get('step')) S.step = 38;
render();

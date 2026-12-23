/* Rush: fast meme coin day trading with borrowed money. Every trader bets its whole pot times its leverage on one coin at a time.
   It buys at the asking price and sells at the bid, pays the fee on the full borrowed size, and is wiped out ("liquidated") when
   the loss eats the pot. A wiped-out trader pays in another £10,000, and every pound paid in is counted. Pure functions, no clock. */
const RUSH = (() => {
  const MIN = 60e3, POT = 1e4, FEE = .0005, SLIP = .0003, KEEP = .005, DUST = 500, CAP = 1e6, WARM = 47;
  const COINS = [['DOGE', 'Dogecoin'], ['SHIB', 'Shiba Inu'], ['PEPE', 'Pepe'], ['BONK', 'Bonk'], ['TRUMP', 'Trump coin'], ['PUMP', 'Pump.fun'], ['WIF', 'dogwifhat'], ['FARTCOIN', 'Fartcoin']].map(([sym, name]) => ({ sym, name, cdc: sym + 'USD-PERP', bn: sym == 'FARTCOIN' ? null : sym + 'USDT' }));
  const LEVS = [1, 5, 10, 25];
  /* n = minutes looked back, th = how strong the signal must be, k = stop distance in normal minutes, r = target as a multiple of the stop, hold = longest minutes in a trade */
  const STYLES = {
    chase: { name: 'Chaser', say: 'Jumps on a coin the moment it breaks out', n: 15, th: 1, k: 12, r: 3, hold: 120 },
    dip: { name: 'Dipper', say: 'Buys sharp drops and shorts sharp spikes', n: 15, th: 2.5, k: 6, r: 1.5, hold: 45 },
    ride: { name: 'Rider', say: 'Joins a trend and holds while it lasts', n: 10, th: 3, k: 8, r: 3, hold: 90 },
    luck: { name: 'Gambler', say: 'Flips a coin. The check on whether the others have any skill', n: 15, th: .1, k: 8, r: 2, hold: 60 },
  };
  const rnd = S => { let x = S.rng | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; S.rng = x; return (x >>> 0) / 4294967296; };
  function fresh(t, seed = 77) {
    const S = { v: 1, start: t, last: 0, rng: seed, n: 0, tr: [], log: [], hist: [[t, 0]], sb: [], id: 1 };
    for (const style of Object.keys(STYLES)) for (const lev of LEVS) S.tr.push({ id: S.id++, style, lev, cash: POT, put: POT, busts: 0, n: 0, wins: 0, best: 0, worst: 0, pos: null, want: null });
    return S;
  }
  /* what the last n minutes looked like, ending at bar i */
  function look(b, i, n) {
    let hi = -1 / 0, lo = 1 / 0, sum = 0, sq = 0, long = 0, tr = 0; const c = b[i][3];
    for (let j = i - n + 1; j <= i; j++) { const v = b[j][3]; sum += v; sq += v * v; } for (let j = i - n; j < i; j++) { if (b[j][1] > hi) hi = b[j][1]; if (b[j][2] < lo) lo = b[j][2]; }
    for (let j = i - 39; j <= i; j++) { tr += Math.max(b[j][1], b[j - 1][3]) - Math.min(b[j][2], b[j - 1][3]); } for (let j = i - 3 * n + 1; j <= i; j++) long += b[Math.max(0, j)][3];
    const mean = sum / n; return { c, hi, lo, mean, sd: Math.sqrt(Math.max(0, sq / n - mean * mean)), long: long / (3 * n), move: c - b[i - n][3], atr: Math.max(tr / 40, c * .0008) };
  }
  function signal(style, g, x) {
    if (style == 'chase') { const m = x.move / (x.atr * Math.sqrt(g.n)); return x.c > x.hi && m > g.th ? m : x.c < x.lo && m < -g.th ? m : 0; }
    if (style == 'dip') { const z = x.sd > x.c * 2e-4 ? (x.c - x.mean) / x.sd : 0; return Math.abs(z) > g.th ? -z : 0; }
    if (style == 'ride') { const m = (x.mean - x.long) / x.atr; return Math.abs(m) > g.th && Math.sign(x.c - x.mean) == Math.sign(m) ? m : 0; }
    return 0;
  }
  const why = (style, g, x, s) => { const pc = v => Math.abs(v * 100).toFixed(2) + '%', m = COINS[s].name; return style == 'chase' ? `${m} broke its ${g.n}-minute ${x.move > 0 ? 'high' : 'low'} after a ${pc(x.move / x.c)} move` : style == 'dip' ? `${m} ${x.c < x.mean ? 'dropped' : 'spiked'} ${pc(x.c / x.mean - 1)} away from its ${g.n}-minute average` : style == 'ride' ? `${m} has been trending ${x.mean > x.long ? 'up' : 'down'} for ${3 * g.n} minutes` : 'A coin flip'; };
  const say = (S, a, t, k, e) => { S.log.unshift({ t, id: a.id, k, ...e }); if (S.log.length > 80) S.log.length = 80; };
  const open = a => a.pos ? a.pos.q * (a.pos.mk - a.pos.px) : 0, worth = a => Math.max(0, a.cash + open(a)), made = a => worth(a) - a.put;
  function enter(S, a, bid, ask, t) {
    const w = a.want; a.want = null; const d = w.d, px = (d > 0 ? ask : bid) * (1 + d * SLIP), amt = Math.min(CAP, a.cash * a.lev), q = d * amt / px, fee = amt * FEE; a.cash -= fee;
    a.pos = { s: w.s, d, q, px, mk: d > 0 ? bid : ask, amt, t, stop: px * (1 - d * w.dist), goal: px * (1 + d * w.dist * w.r), dead: a.lev > 1 ? px * (1 - d * (1 / a.lev - KEEP)) : 0, end: t + w.hold * MIN, fee, why: w.why };
    say(S, a, t, 'in', { s: w.s, d, amt, px, why: w.why });
  }
  function leave(S, a, price, t, why, dead) {
    const p = a.pos, f = price * (1 - p.d * SLIP), v = dead ? -(a.cash) : p.q * (f - p.px) - Math.abs(p.q) * f * FEE; a.cash = Math.max(0, a.cash + v); a.pos = null; const net = v - p.fee; a.n++; S.n++; a.wins += net > 0; a.best = Math.max(a.best, net); a.worst = Math.min(a.worst, net);
    say(S, a, t, dead ? 'dead' : 'out', { s: p.s, d: p.d, v: net, px: f, m: Math.max(0, Math.round((t - p.t) / MIN)), why });
    if (a.cash < DUST) { a.busts++; a.put += POT; a.cash += POT; say(S, a, t, 'bust', { n: a.busts }); }
  }
  /* one look at the market between candles: q[s] = [bid, ask]. Fills waiting orders, then checks wipe-outs, stops and targets */
  function tick(S, q, t) {
    for (const a of S.tr) {
      if (a.want && q[a.want.s]) enter(S, a, ...q[a.want.s], t);
      const p = a.pos, x = p && q[p.s]; if (!x) continue; const v = p.d > 0 ? x[0] : x[1]; p.mk = v;
      if (p.dead && (v - p.dead) * p.d <= 0) leave(S, a, v, t, 'The loss ate the whole pot', 1); else if ((v - p.stop) * p.d <= 0) leave(S, a, v, t, 'Hit its stop'); else if ((v - p.goal) * p.d >= 0) leave(S, a, v, t, 'Hit its target'); else if (t >= p.end) leave(S, a, v, t, p.over ? 'The trend ended' : 'Ran out of time');
    }
  }
  /* a stretch nobody watched, from its open, high, low and close: the worst is assumed to come first */
  function pass(S, bar, t, len = MIN) {
    for (const a of S.tr) {
      const p = a.pos, b = p && bar(p.s); if (!b || p.t >= t + len) continue; const bad = p.d > 0 ? b[2] : b[1], good = p.d > 0 ? b[1] : b[2], first = p.dead && (p.dead - p.stop) * p.d > 0 ? p.dead : p.stop;
      if ((bad - first) * p.d <= 0) leave(S, a, (b[0] - first) * p.d < 0 ? b[0] : first, t, first == p.dead ? 'The loss ate the whole pot' : 'Hit its stop', first == p.dead); else if ((good - p.goal) * p.d >= 0) leave(S, a, p.goal, t, 'Hit its target'); else { p.mk = b[3]; if (t + len >= p.end) leave(S, a, b[3], t + len, p.over ? 'The trend ended' : 'Ran out of time'); }
    }
  }
  /* a minute has closed: B[s] = that coin's candles ending with it. Every free trader looks for its next trade */
  function decide(S, B, t, G = STYLES) {
    const seen = {}; for (const st in G) { if (st == 'luck') { const u = rnd(S), s = Math.floor(rnd(S) * B.length), w = rnd(S), b = B[s]; seen.luck = u < G.luck.th && b?.length > WARM && b.at(-1) ? { s, v: w < .5 ? 1 : -1, x: look(b, b.length - 1, G.luck.n) } : null; continue; } let top = null; for (let s = 0; s < B.length; s++) { const b = B[s], i = b?.length - 1; if (!(i >= WARM) || !b[i]) continue; const x = look(b, i, G[st].n), v = signal(st, G[st], x); if (v && (!top || Math.abs(v) > Math.abs(top.v))) top = { s, v, x }; } seen[st] = top; }
    for (const a of S.tr) {
      const g = G[a.style], o = seen[a.style];
      if (a.pos && a.style == 'ride') { const b = B[a.pos.s], i = b?.length - 1; if (i >= WARM) { const x = look(b, i, g.n); if ((x.mean - x.long) * a.pos.d < 0) { a.pos.end = t; a.pos.over = 1; } } }
      if (a.pos || !o) { a.want = null; continue; } a.want = { s: o.s, d: Math.sign(o.v), dist: Math.max(.0025, g.k * o.x.atr / o.x.c), r: g.r, hold: g.hold, why: why(a.style, g, o.x, o.s) };
    }
    const H2 = 120 * MIN, edge = Math.floor(t / H2) * H2; if (S.last && S.last < edge) { S.sb.push([edge, Math.round(S.tr.reduce((x, a) => x + made(a), 0)), S.n]); if (S.sb.length > 400) S.sb.shift(); }
    S.last = t; const m = S.tr.reduce((x, a) => x + made(a), 0); S.hist.push([t, Math.round(m)]); if (S.hist.length > 900) S.hist = S.hist.filter((_, j) => j % 2 == 0 || j > 600);
  }
  /* minutes that passed while the page was asleep, played in order exactly as the live page would have: fill, watch, decide.
     rows[s][i] = [o, h, l, c] for the minute t0 + i; sig = the same candles with the joins between two price sources smoothed, used only to decide; spr[s] = that coin's spread as a share of its price */
  function replay(S, rows, sig, t0, from, to, spr) {
    for (let i = from; i < to; i++) { const t = t0 + i * MIN; for (const a of S.tr) { const w = a.want, b = w && rows[w.s]?.[i]; if (b) enter(S, a, b[0] * (1 - spr[w.s] / 2), b[0] * (1 + spr[w.s] / 2), t); } pass(S, s => rows[s]?.[i], t); decide(S, sig.map(r => r ? r.slice(Math.max(0, i - WARM - 1), i + 1) : []), t + MIN); }
  }
  /* a longer absence: open trades are finished on longer candles, and nothing new is opened */
  function settle(S, rows, len, seen) { const l = rows.flatMap((r, s) => (r || []).map(b => [b[0], s, b.slice(1)])).filter(x => x[0] >= seen).sort((a, b) => a[0] - b[0]); for (const [t, s, b] of l) pass(S, k => k == s ? b : null, t, len); for (const a of S.tr) a.want = null; }
  return { replay, settle, MIN, POT, FEE, SLIP, WARM, COINS, LEVS, STYLES, fresh, look, signal, tick, pass, decide, worth, made, open };
})();
if (typeof module !== 'undefined') module.exports = RUSH;

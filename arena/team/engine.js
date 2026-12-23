/* The Trading Team engine: 5-minute bars, simulated £10,000 pots, no randomness that is not seeded.
   The same bars always give the same trades, so a page that was closed can catch up exactly.
   Decisions are taken on a closed bar and filled at the next bar's open. */
const TE = (() => {
  const BAR = 3e5, HOUR = 36e5, DAY = 864e5, POT = 1e4;
  /* symbol, name, kind, slippage in 1/100 of a percent (from the spreads seen on 22 Dec 2026), Crypto.com's name, Binance's name.
     Shares are share-price contracts (Crypto.com) or tokenised shares (Binance): both follow the real share, day and night */
  const MARKETS = [
    ['BTC', 'Bitcoin', 'coin', 2], ['ETH', 'Ethereum', 'coin', 2], ['SOL', 'Solana', 'coin', 3], ['XRP', 'XRP', 'coin', 3], ['ADA', 'Cardano', 'coin', 4], ['LINK', 'Chainlink', 'coin', 4], ['LTC', 'Litecoin', 'coin', 4], ['SUI', 'Sui', 'coin', 4],
    ['DOGE', 'Dogecoin', 'meme', 4], ['SHIB', 'Shiba Inu', 'meme', 4], ['PEPE', 'Pepe', 'meme', 6], ['BONK', 'Bonk', 'meme', 10], ['FLOKI', 'Floki', 'meme', 12], ['TRUMP', 'Trump coin', 'meme', 9, 'TRUMPUSD-PERP'],
    ['NVDA', 'Nvidia', 'stock', 4], ['TSLA', 'Tesla', 'stock', 3], ['AAPL', 'Apple', 'stock', 3], ['AMD', 'AMD', 'stock', 4], ['META', 'Meta', 'stock', 5], ['GOOGL', 'Google', 'stock', 4], ['PLTR', 'Palantir', 'stock', 3], ['INTC', 'Intel', 'stock', 5], ['MSTR', 'Strategy', 'stock', 6], ['QQQ', 'Nasdaq 100', 'stock', 3],
  ].map(([sym, name, kind, bp, cdc, bn]) => ({ sym, name, kind, slip: bp / 1e4, cdc: cdc || (kind == 'stock' ? sym + 'USD-PERP' : sym + '_USD'), bn: bn || sym + (kind == 'stock' ? 'BUSDT' : 'USDT') }));
  const COINS = MARKETS.map(m => m.sym), SLIP = MARKETS.map(m => m.slip), FEE = 0.001, BLOCK = 2 * HOUR;
  const R = { fee: FEE, risk: 0.005, maxPos: 3, maxShare: 0.4, dayStop: 0.02, out: 0.10, prize: 250, seats: 40, coin: 4, cull: 2 };
  const N = [6, 12, 24, 36, 48, 72, 96, 144], ATR = 48, WARM = 146;
  const TEAMS = {
    trend: 'Trend', breakout: 'Breakout', dip: 'Dip buyer', momentum: 'Momentum', squeeze: 'Squeeze', rotate: 'Rotator', coin: 'Coin flip', scout: 'Scout',
  };
  const MAKERS = ['trend', 'breakout', 'dip', 'momentum', 'squeeze', 'rotate'];

  /* seeded random numbers, kept in the state */
  const rnd = S => { S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(S.rng ^ S.rng >>> 15, 1 | S.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];

  /* ---- price history and indicators. Every indicator looks back a fixed number of bars, so where the
     history starts never changes a decision. H.b[s] = [[o,h,l,c] or null, ...], bar i opens at H.t0 + i*BAR.
     step 3 or 12 means 15-minute or hourly bars, used to fill a long absence: the same rules over the same spans of time, looked at less often.
     unit is what one bar means to a rule: five minutes for the team, an hour for Solo */
  class Hist {
    constructor(t0, bars, step = 1, unit = BAR) { this.t0 = t0; this.b = bars; this.step = step; this.u = unit; this.bar_ = unit * step; this.m = new Map(); }
    get n() { return this.b[0].length; }
    idx(t) { return Math.round((t - this.t0) / this.bar_); }
    bar(s, i) { return this.b[s][i] || null; }
    col(s, k) { const id = 'c' + s + k; let a = this.m.get(id); if (!a) { let last = NaN; a = Float64Array.from(this.b[s], r => r ? (last = r[k]) : last); this.m.set(id, a); } return a; }
    f(kind, s, n) { const id = kind + s + '/' + n; let a = this.m.get(id); if (!a) { a = this.make(kind, s, this.step == 1 ? n : Math.max(kind == 'sd' ? 2 : 1, Math.round(n / this.step))); if (kind == 'atr' && this.step > 1) a = a.map(v => v / Math.sqrt(this.step)); this.m.set(id, a); } return a; }
    make(kind, s, n) {
      const c = this.col(s, 3), h = this.col(s, 1), l = this.col(s, 2), L = c.length, a = new Float64Array(L).fill(NaN);
      if (kind == 'ret') { for (let i = n; i < L; i++) a[i] = c[i] / c[i - n] - 1; return a; }
      if (kind == 'hi' || kind == 'lo') {                    /* highest high / lowest low of the n bars before this one */
        const v = kind == 'hi' ? h : l, up = kind == 'hi', q = []; let z = 0;
        for (let i = 0; i < L; i++) {
          if (i >= n) { while (q[z] < i - n) z++; if (!Number.isNaN(v[i - n])) a[i] = v[q[z]]; }
          while (q.length > z && (up ? v[q.at(-1)] <= v[i] : v[q.at(-1)] >= v[i])) q.pop(); q.push(i);
        } return a;
      }
      for (let i = n; i < L; i++) {                          /* summed afresh each time: exact, whatever the start */
        let x = 0, y = 0;
        if (kind == 'atr') { for (let j = i - n + 1; j <= i; j++) x += Math.max(h[j], c[j - 1]) - Math.min(l[j], c[j - 1]); a[i] = x / n; }
        else { for (let j = i - n + 1; j <= i; j++) x += c[j]; x /= n; if (kind == 'sma') a[i] = x; else { for (let j = i - n + 1; j <= i; j++) y += (c[j] - x) ** 2; a[i] = Math.sqrt(y / n); } }
      } return a;
    }
  }

  /* ---- what each kind of trader does. Returns [wanted side or 0, should an open trade close, reason, gap to entry] */
  let U = BAR;
  const p2 = v => (v * 100).toFixed(2) + '%', hrs = n => (n *= U / BAR) * 5 < 60 ? n * 5 + ' min' : n > 576 ? +(n / 288).toFixed(1) + 'd' : +(n / 12).toFixed(1) + 'h';
  const SIG = {
    trend(H, g, s, i, d) { const a = H.f('atr', s, ATR)[i], x = (H.f('sma', s, g.n)[i] - H.f('sma', s, g.m)[i]) / a; return [x > g.th ? 1 : x < -g.th ? -1 : 0, d * x < 0, () => `${hrs(g.n)} average is ${Math.abs(x).toFixed(1)} normal moves ${x > 0 ? 'above' : 'below'} the ${hrs(g.m)} one`]; },
    breakout(H, g, s, i, d) { const c = H.col(s, 3)[i], u = H.f('hi', s, g.m)[i], w = H.f('lo', s, g.m)[i]; return [c > u ? 1 : c < w ? -1 : 0, d > 0 ? c < H.f('lo', s, g.n)[i] : c > H.f('hi', s, g.n)[i], () => `broke its ${hrs(g.m)} ${c > u ? 'high' : 'low'}`]; },
    dip(H, g, s, i, d) { const c = H.col(s, 3)[i], z = (c - H.f('sma', s, g.n)[i]) / H.f('sd', s, g.n)[i], up = c > H.f('sma', s, g.m)[i]; return [z < -g.th && up ? 1 : z > g.th && !up ? -1 : 0, d * z > 0, () => `stretched ${Math.abs(z).toFixed(1)} deviations ${z < 0 ? 'below' : 'above'} its ${hrs(g.n)} average`]; },
    momentum(H, g, s, i, d) { const r = H.f('ret', s, g.m)[i], x = r * H.col(s, 3)[i] / (H.f('atr', s, ATR)[i] * Math.sqrt(g.m)), q = H.f('ret', s, g.n)[i]; return [x > g.th && q > 0 ? 1 : x < -g.th && q < 0 ? -1 : 0, d * r < 0, () => `${r > 0 ? 'up' : 'down'} ${p2(Math.abs(r))} in ${hrs(g.m)} and still going`]; },
    squeeze(H, g, s, i, d) { const q = H.f('sd', s, g.n)[i - 1] / H.f('sd', s, g.m)[i - 1], c = H.col(s, 3)[i], u = H.f('hi', s, g.n)[i], w = H.f('lo', s, g.n)[i]; return [q < g.th / 4 && c > u ? 1 : q < g.th / 4 && c < w ? -1 : 0, d * (c - H.f('sma', s, g.n)[i]) < 0, () => `went quiet, then burst ${c > u ? 'up' : 'down'} out of its ${hrs(g.n)} range`]; },
    rotate(H, g, s, i, d, k) { const r = H.f('ret', s, g.m)[i]; k = k || rank(H, g.m, s, i); return [k <= g.top && r > g.th / 100 ? 1 : 0, k > 5 || r < 0, () => `number ${k} of ${COINS.length} over ${hrs(g.m)}, up ${p2(r)}`]; },
    coin(H, g, s, i, d) { const x = noise((H.t0 + i * H.bar_) / H.u, s, g.key), k = H.step; return [x < .0003 * k ? 1 : x > 1 - .0003 * k ? -1 : 0, x > .3 && x < .3 + .015 * k, () => 'a coin flip']; },
  };
  const noise = (a, b, c) => { let t = Math.imul(a ^ Math.imul(b + 1, 0x9E3779B1) ^ Math.imul(c + 7, 0x85EBCA6B), 0xC2B2AE35); t ^= t >>> 15; t = Math.imul(t, 0x2C1B3C6D); t ^= t >>> 12; return (t >>> 0) / 4294967296; };
  const rank = (H, n, s, i) => { const id = 'rk' + n; let m = H.m.get(id); if (!m) H.m.set(id, m = new Map()); let a = m.get(i); if (!a) { const v = COINS.map((_, j) => H.f('ret', j, n)[i]); a = v.map(x => 1 + v.filter(y => y > x).length); m.set(i, a); } return a[s]; };
  const HOW = {
    trend: g => `Buys when the ${hrs(g.n)} average pulls ${g.th} normal moves above the ${hrs(g.m)} average, shorts when it falls as far below. Leaves when they cross back.`,
    breakout: g => `Buys a new ${hrs(g.m)} high, shorts a new ${hrs(g.m)} low. Leaves at the opposite ${hrs(g.n)} extreme.`,
    dip: g => `Buys drops of ${g.th} deviations below the ${hrs(g.n)} average while price is above its ${hrs(g.m)} average, and shorts spikes the other way round. Leaves at the average.`,
    momentum: g => `Joins moves of more than ${g.th} times normal over ${hrs(g.m)}, if the last ${hrs(g.n)} agree. Leaves when the move is undone.`,
    squeeze: g => `Waits for the last ${hrs(g.n)} to be ${Math.round(100 - g.th * 25)}% quieter than the last ${hrs(g.m)}, then follows the breakout.`,
    rotate: g => `Holds the ${g.top == 1 ? 'strongest market' : 'strongest ' + g.top + ' markets'} over ${hrs(g.m)} if up at least ${g.th}%. Drops them when they fall out of the top five.`,
    coin: () => 'Buys and sells at random. Pure luck, here so the others have something to beat.',
  };
  const how = (g, unit = BAR) => { U = unit; return `${HOW[g.fam](g)}${g.long && g.fam != 'rotate' ? ' Never shorts.' : ''} Stop ${g.k} normal moves away, trailing. Out after ${hrs(g.hold)} at most.`; };

  function genome(S, fam) {
    const a = pick(S, N.slice(0, 6)), b = pick(S, N.filter(n => n >= a * 2));
    const g = { fam, n: a, m: b, th: { trend: pick(S, [.5, 1, 1.5, 2, 3]), breakout: 0, dip: pick(S, [1.5, 2, 2.5, 3]), momentum: pick(S, [.5, .75, 1, 1.5, 2]), squeeze: pick(S, [1, 1.5, 2, 2.5]), rotate: pick(S, [.25, .5, 1, 2]), coin: 0 }[fam], k: pick(S, [6, 8, 10, 14, 20]), hold: pick(S, [24, 48, 96, 144, 288]), long: rnd(S) < .5 ? 1 : 0 };
    if (fam == 'rotate') g.top = pick(S, [1, 2, 3]); if (fam == 'coin') g.key = Math.floor(rnd(S) * 1e6); return g;
  }
  function mutate(S, g) { const f = genome(S, g.fam), o = { ...g }; const ks = Object.keys(o).filter(k => k != 'fam' && f[k] !== o[k]); for (const k of ks) if (rnd(S) < .34) o[k] = f[k]; if (o.m < o.n * 2) { o.n = g.n; o.m = g.m; } return o; }
  /* a rule from outside (Claude) is forced into the same limits as everyone else's */
  function clean(g) {
    if (!g || !MAKERS.includes(g.fam)) return null; const near = (v, a) => a.reduce((p, q) => Math.abs(q - v) < Math.abs(p - v) ? q : p), num = (v, d) => Number.isFinite(+v) ? +v : d;
    const o = { fam: g.fam, n: near(num(g.n, 12), N.slice(0, 6)), m: 0, th: Math.min(4, Math.max(.2, num(g.th, 1))), k: Math.min(20, Math.max(5, num(g.k, 10))), hold: Math.round(Math.min(288, Math.max(12, num(g.hold, 96)))), long: g.long ? 1 : 0 };
    o.m = near(num(g.m, 72), N.filter(n => n >= o.n * 2)); if (g.fam == 'rotate') o.top = Math.min(3, Math.max(1, Math.round(num(g.top, 2)))); return o;
  }

  function join(S, team, g, par, t, note) { const id = S.next++, a = { id, name: `${TEAMS[team]} ${id}`, team, g, gen: par ? par.gen + 1 : 0, par: par ? par.id : 0, born: t, cash: POT, eq: POT, bonus: 0, nav: 1, peak: 1, day0: 1, n: 0, w: 0, wins: 0, pos: [], ord: [], c: [], note: note || '' }; S.ag.push(a); return a; }
  function fresh(t, seeds, seed = 7) {
    const S = { v: 1, rng: seed, next: 1, start: t, last: t - BAR, ag: [], gone: [], tape: [], log: [], curve: [], n: 0, wall: 0, day: null, b0: null };
    for (const g of seeds) join(S, g.fam, g, null, t); return S;
  }
  const emit = (S, who, t, msg, x) => { const e = { who, t, msg, ...x }; S.log.push(e); if (S.log.length > 160) S.log.splice(0, S.log.length - 160); return e; };

  const nav = (a, px) => { let e = a.cash; for (const p of a.pos) e += p.q * (px(p.s) - p.px); return e; };
  function close(S, a, p, px, t, why) {
    const f = px * (1 - Math.sign(p.q) * SLIP[p.s]), pnl = p.q * (f - p.px) - Math.abs(p.q) * f * FEE; a.cash += pnl; a.pos = a.pos.filter(o => o !== p); a.n++; S.n++; const net = pnl - p.fee; a.wins += net > 0; S.real = (S.real || 0) + net; if (a.team == 'coin') S.realC = (S.realC || 0) + net;
    const tr = { id: a.id, nm: a.name, team: a.team, s: p.s, d: Math.sign(p.q), amt: p.amt, t0: p.t, p0: p.px, t1: t, p1: f, pnl: net, why0: p.why, why, R: +(net / (p.amt * p.dist / p.px)).toFixed(4), ...(p.e != null && { e: p.e }) }; S.tape.unshift(tr); if (S.tape.length > 160) S.tape.length = 160;
    emit(S, why.startsWith('Stop') ? 'stops' : a.team, t, `${a.name} ${p.q > 0 ? 'sold' : 'closed its short on'} ${COINS[p.s]} for ${net < 0 ? '−' : '+'}£${Math.abs(net).toFixed(2)}. ${why}.`, { k: 'exit', id: a.id, s: p.s, v: net });
  }
  /* play one bar: fills at the open, then stops, then mark to the close */
  function trade(S, t, bar, max = R.maxPos) {
    for (const a of S.ag) {
      for (const o of a.ord) {
        const b = bar(o.s); if (!b) continue; const p = a.pos.find(q => q.s == o.s);
        if (!o.d) { if (p) close(S, a, p, b[0], t, o.why); continue; }
        if (p || a.pos.length >= (a.max || max)) continue;
        const f = b[0] * (1 + o.d * SLIP[o.s]), amt = Math.min((o.risk || R.risk) * a.eq * f / o.dist, R.maxShare * a.eq), q = o.d * amt / f, fee = amt * FEE; a.cash -= fee;
        a.pos.push({ ...o.tag, s: o.s, q, px: f, t, amt, fee, dist: o.dist, best: b[0], stop: f - o.d * o.dist, why: o.why });
        emit(S, a.team, t, `${a.name} ${o.d > 0 ? 'bought' : 'shorted'} £${Math.round(amt).toLocaleString('en-GB')} of ${COINS[o.s]}: ${o.why}.`, { k: 'entry', id: a.id, s: o.s, d: o.d });
      } a.ord = [];
      for (const p of [...a.pos]) { const b = bar(p.s); if (!b) continue; const d = Math.sign(p.q); if (d > 0 ? b[2] <= p.stop : b[1] >= p.stop) close(S, a, p, d > 0 ? Math.min(b[0], p.stop) : Math.max(b[0], p.stop), t, p.moved ? 'Stop, after trailing' : 'Stop loss'); }
    }
  }
  /* pounds made or lost since the start, eliminated traders included. A new trader taking a loser's seat does not wipe the loss */
  const made = (S, px, coin) => (coin == null ? S.real || 0 : coin ? S.realC || 0 : (S.real || 0) - (S.realC || 0)) + S.ag.reduce((x, a) => x + (coin == null || (a.team == 'coin') == !!coin ? a.pos.reduce((y, p) => y + p.q * (px(p.s) - p.px) - p.fee, 0) : 0), 0);
  const perf = (S, px, coin) => 1 + made(S, px, coin) / (POT * (S.ag.filter(a => (a.team == 'coin') == !!coin).length || 1));
  function mark(S, px) { for (const a of S.ag) { a.eq = nav(a, px); a.nav = (a.eq - a.bonus) / POT; if (a.nav > a.peak) a.peak = a.nav; } }
  function leave(S, a, t, cause, px) { for (const p of [...a.pos]) close(S, a, p, px(p.s), t, cause); a.eq = a.cash; a.nav = (a.cash - a.bonus) / POT; S.ag = S.ag.filter(b => b !== a); S.gone.unshift({ id: a.id, name: a.name, team: a.team, gen: a.gen, par: a.par, born: a.born, died: t, nav: a.nav, n: a.n, cause }); if (S.gone.length > 60) S.gone.length = 60; S.out = (S.out || 0) + 1; }

  /* close the bar: eliminations, clones, prizes, trailing stops and the next orders */
  function settle(S, H, i, opt = {}) {
    U = H.u;
    const t = H.t0 + i * H.bar_, end = t + H.bar_, px = s => H.col(s, 3)[i]; mark(S, px); if (S.b0 == null) S.b0 = COINS.map((_, s) => px(s)); const said = {}, st = { seen: 0, wall: 0, new: 0, exit: 0 };
    if (opt.evolve !== false) {
      for (const a of [...S.ag]) if (a.nav <= a.peak * (1 - R.out)) { leave(S, a, t, 'Eliminated', px); emit(S, 'darwin', end, `${a.name} is out: ${Math.round((1 - a.nav / a.peak) * 100)}% below its best.`, { k: 'out', id: a.id }); }
      if (end % DAY == 0) {
        const l = S.ag.filter(a => a.team != 'coin' && end - a.born >= DAY / 2).sort((x, y) => y.nav / y.day0 - x.nav / x.day0);
        if (l.length && l[0].nav > l[0].day0) { l[0].cash += R.prize; l[0].bonus += R.prize; l[0].eq += R.prize; l[0].won = (l[0].won || 0) + 1; emit(S, 'darwin', end, `${l[0].name} won the day and £${R.prize} extra to trade with.`, { k: 'prize', id: l[0].id }); }
        for (const a of l.slice(-R.cull)) if (a.nav < 1 && end - a.born >= DAY) { leave(S, a, t, 'Retired', px); emit(S, 'darwin', end, `${a.name} retired: weakest of the day.`, { k: 'out', id: a.id }); }
        for (const a of S.ag) a.day0 = a.nav;
      }
      if (end % HOUR == 0) while (S.ag.length < R.seats) {
        if (S.ag.filter(a => a.team == 'coin').length < R.coin) { join(S, 'coin', genome(S, 'coin'), null, end); continue; }
        const top = S.ag.filter(a => a.team != 'coin' && a.nav > 1 && a.n > 2).sort((x, y) => y.nav - x.nav).slice(0, 5);
        if (top.length && rnd(S) < .7) { const p = pick(S, top), c = join(S, p.team, mutate(S, p.g), p, end); emit(S, 'darwin', end, `${p.name} cloned itself. ${c.name} starts with £10,000 and a small twist.`, { k: 'clone', id: c.id }); }
        else { const f = pick(S, MAKERS), c = join(S, f, genome(S, f), null, end); emit(S, 'darwin', end, `${c.name} joins with a brand new rule.`, { k: 'clone', id: c.id }); }
      }
    }
    for (const a of S.ag) {
      if (!a.g) continue;
      const stopped = a.nav <= a.day0 * (1 - R.dayStop), g = a.g, f = SIG[g.fam]; let room = R.maxPos - a.pos.length;
      for (let s = 0; s < COINS.length; s++) {
        const at = H.f('atr', s, ATR)[i], b = H.bar(s, i), p = a.pos.find(q => q.s == s); if (!b || !(at > 0) || opt.bad?.has(s) && !p) continue;
        const d = p ? Math.sign(p.q) : 0, [want, exit, why] = f(H, g, s, i, d); st.seen++;
        if (p) {
          p.best = d > 0 ? Math.max(p.best, b[1]) : Math.min(p.best, b[2]); const ns = p.best - d * p.dist; if (d * (ns - p.stop) > 1e-12) { p.stop = ns; p.moved = 1; }
          if (exit || (end - p.t) / H.u >= g.hold) { a.ord.push({ s, d: 0, why: exit ? { trend: 'Averages crossed back', breakout: 'Range broke the other way', dip: 'Back to its average', momentum: 'Move undone', squeeze: 'Burst faded', rotate: 'Lost its lead', coin: 'Coin said sell' }[g.fam] : 'Held long enough' }); st.exit++; room++; }
          continue;
        }
        if (!want || want < 0 && g.long || !(H.f('sma', s, g.m)[i] > 0)) continue;
        if (stopped || room <= 0) { st.wall++; S.wall++; said.wall = `${a.name} wanted ${COINS[s]}. Refused: ${stopped ? 'down 2% today' : 'already holds 3'}.`; continue; }
        a.ord.push({ s, d: want, dist: Math.max(g.k * at, px(s) * .004), why: why() }); room--; st.new++;
      }
    }
    if (end % BLOCK == 0) { (S.bl ||= []).push([end, +made(S, px).toFixed(2), S.n]); if (S.bl.length > 400) S.bl.shift(); }
    if (end % (HOUR / 2) == 0) for (const a of S.ag) { a.c.push(+a.nav.toFixed(5)); if (a.c.length > 96) a.c.shift(); }
    if (S.curve.length < 600 || end % HOUR == 0) S.curve.push([end, +perf(S, px, 0).toFixed(6), +perf(S, px, 1).toFixed(6), +(px(0) / S.b0[0]).toFixed(6)]); if (S.curve.length > 1500) S.curve = S.curve.filter((_, j) => j % 2 == 0 || j > 1300);
    S.last = end - H.u; S.runs = (S.runs || 0) + 1; return { ...st, said };
  }
  /* bars split out of a longer candle carry a fifth value. Their highs and lows are real, so stops are honest there,
     but nobody takes new decisions until the last four hours are proper 5-minute candles again */
  const rough = (H, i) => { for (let j = Math.max(0, i - Math.ceil(ATR / H.step)); j <= i; j++) if (H.b[0][j]?.[4]) return true; return false; };
  const split = (rows, k, unit = BAR) => rows.flatMap(([t, o, h, l, c]) => Array.from({ length: k }, (_, j) => [t + j * unit, o + (c - o) * j / k, h, l, o + (c - o) * (j + 1) / k, 1]));
  const run = (S, H, i, opt) => { const t = H.t0 + i * H.bar_; trade(S, t, s => H.bar(s, i)); if (rough(H, i)) { mark(S, s => H.col(s, 3)[i]); S.last = t + H.bar_ - H.u; return null; } return settle(S, H, i, opt); };
  /* k bars into one: the first open, the highest high, the lowest low, the last close */
  function coarse(H, k) {
    const B = BAR * k, t0 = Math.ceil(H.t0 / B) * B, a = Math.round((t0 - H.t0) / BAR), n = Math.floor((H.n - a) / k);
    return new Hist(t0, H.b.map(r => Array.from({ length: n }, (_, j) => { const c = r.slice(a + j * k, a + j * k + k).filter(Boolean); return c.length ? [c[0][0], Math.max(...c.map(x => x[1])), Math.min(...c.map(x => x[2])), c.at(-1)[3]] : null; })), k);
  }

  /* a plain reading of each market, for the Scanner */
  function regime(H, s, i) { const x = (H.f('sma', s, 24)[i] - H.f('sma', s, 144)[i]) / H.f('atr', s, ATR)[i], v = H.f('sd', s, 24)[i] / H.f('sd', s, 144)[i]; return Number.isNaN(x) ? 'unknown' : x > 3 ? 'rising' : x < -3 ? 'falling' : v < .35 ? 'quiet' : 'ranging'; }
  return { BAR, HOUR, DAY, BLOCK, POT, MARKETS, COINS, SLIP, FEE, R, ATR, rnd, pick, rough, coarse, TEAMS, MAKERS, N, WARM, Hist, SIG, how, hrs, genome, mutate, clean, split, fresh, join, trade, mark, made, perf, settle, run, regime, nav, emit };
})();
if (typeof module !== 'undefined') module.exports = TE;

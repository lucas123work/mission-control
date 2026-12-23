/* Solo: one trader, one £10,000 pot, no clones, no prizes, no second chances.
   It keeps a notebook of 24 slow rules that trade on paper all the time with real fees. Solo's own money holds the blend of
   what they all hold, a little more behind rules with good grades and less behind poor ones, and is adjusted every hour as
   they change their minds. Eight new ideas sit on a bench, trading on paper only. A bench idea gets real money only after
   80 paper trades, and only by beating the weakest rule in the notebook clearly.
   It works on hourly bars and holds for days: in testing, fees ate every faster rule. It learns slowly on purpose too:
   jumping onto whatever had just worked lost money. Grades only ever use trades that have already closed. */
const SOLO = (() => {
  const { HOUR, DAY, POT, MARKETS, COINS, SLIP, FEE } = TE;
  const C = { book: 24, half: 180 * DAY, shy: 60, tilt: .3, min: .5, top: 1.5, scale: 2, gross: 1, share: .25, band: .3, least: .01, every: DAY, bench: 8, proof: 80, margin: .15, makers: ['momentum', 'momentum', 'trend', 'breakout'] };
  const grade = () => ({ w: 0, m: 0, n: 0, t: 0 });
  const fade = (g, t) => Math.pow(.5, Math.max(0, t - g.t) / C.half);
  const note = (g, r, t) => { const k = fade(g, t); g.w = g.w * k + 1; g.m = g.m * k + r; g.t = t; g.n++; };
  /* average result of a rule's paper trades in units of what each risked, pulled to zero until there is enough evidence */
  const worth = (L, a, t) => { const g = L.rule[a.id], k = fade(g, t); return g.m * k / (g.w * k + C.shy); };
  const weight = (L, a, t) => Math.max(C.min, Math.min(C.top, 1 + worth(L, a, t) / C.tilt));

  function fresh(t, seeds, seed = 23) {
    const L = TE.fresh(t, [], seed); Object.assign(L, { rule: {}, mk: MARKETS.map(grade), less: 0, paper: 0 }); clear(L, t);
    for (let i = 0; i < C.book; i++) learn(L, seeds[i] || TE.genome(L, TE.pick(L, C.makers)), t); if (C.bench) while (L.ag.length < C.book + C.bench) idea(L, t); return L;
  }
  /* start from a notebook made earlier: its rules and grades, no trades */
  function from(t, book, seed = 23) {
    const L = TE.fresh(t, [], seed); Object.assign(L, { rule: {}, mk: book.mk.map(g => ({ ...g })), less: 0, paper: book.paper }); clear(L, t);
    for (const r of book.rules) { const a = learn(L, r.g, t); L.rule[a.id] = { ...r.grade }; if (r.bench) a.bench = 1; } return L;
  }
  const clear = (L, t) => Object.assign(L, { start: t, cash: POT, eq: POT, nav: 1, peak: 1, low: 1, hold: [], want: [], diary: [], notes: [], hist: [[t, 1]], sb: [], mine: 0, wins: 0, less: 0, log: [], tape: [], curve: [], bl: [], real: 0, n: 0 });
  /* studying is over: keep the notebook, hand it a clean £10,000 and a clean diary */
  const open = (L, t) => { clear(L, t); L.fees = 0; L.studied = L.paper; return L; };
  const learn = (L, g, t, par) => { const a = TE.join(L, g.fam, g, par, t); L.rule[a.id] = grade(); return a; };
  const idea = (L, t) => { const own = TE.rnd(L) < .7, on = L.ag.filter(a => !a.bench), p = own ? TE.pick(L, on) : null, a = learn(L, own ? TE.mutate(L, p.g) : TE.genome(L, TE.pick(L, C.makers)), t, p); a.bench = 1; return a; };
  const push = (l, x, n) => { l.unshift(x); if (l.length > n) l.length = n; };
  const value = (L, px) => L.cash + L.hold.reduce((x, p) => x + p.q * (px(p.s) - p.px), 0);

  /* move one holding to q units at price o, paying slippage and the fee */
  function fill(L, s, q, o, t, why) {
    let p = L.hold.find(h => h.s == s); const old = p ? p.q : 0; if (p && q && Math.sign(q) != Math.sign(old)) { fill(L, s, 0, o, t, 'The rules changed sides'); p = null; return fill(L, s, q, o, t, why); }
    const d = q - old; if (!d) return; const f = o * (1 + Math.sign(d) * SLIP[s]), amt = Math.abs(d) * f, fee = amt * FEE; L.cash -= fee; L.fees = (L.fees || 0) + fee;
    if (!p) { L.hold.push({ s, q, px: f, t, why, fee, got: 0 }); push(L.diary, { t, s, k: 'open', d: Math.sign(q), amt, px: f, why }, 150); return; }
    p.fee += fee;
    if (Math.abs(q) > Math.abs(old)) { p.px = (p.px * Math.abs(old) + f * Math.abs(d)) / Math.abs(q); p.q = q; push(L.diary, { t, s, k: 'add', d: Math.sign(q), amt, px: f, why }, 150); return; }
    const got = -d * (f - p.px); L.cash += got; p.got += got; p.q = q;
    if (q) return push(L.diary, { t, s, k: 'trim', d: Math.sign(q), amt, px: f, v: got - fee, why }, 150);
    const net = p.got - p.fee; L.hold = L.hold.filter(h => h !== p); L.mine++; L.wins += net > 0; push(L.diary, { t, s, k: 'close', d: Math.sign(old), amt, px: f, v: net, t0: p.t, why }, 150);
  }

  function run(L, H, i) {
    const t = H.t0 + i * H.bar_, end = t + H.bar_, px = s => H.col(s, 3)[i];
    for (const o of L.want) { const b = H.bar(o.s, i); if (b) fill(L, o.s, o.f * L.eq / b[0], b[0], t, o.why); } L.want = [];
    TE.trade(L, t, s => H.bar(s, i)); for (const x of L.tape) if (x.id && L.rule[x.id]) { const r = Math.max(-2, Math.min(4, x.R)); note(L.rule[x.id], r, x.t1); note(L.mk[x.s], r, x.t1); L.paper++; } L.tape = []; L.log = [];
    const st = TE.settle(L, H, i, { evolve: false }); L.log = [];
    for (const a of L.ag) { if (a.nav < .9) { a.cash += POT - a.eq; a.eq = POT; a.nav = 1; } if (end % DAY == 0) a.day0 = a.nav; }
    L.eq = value(L, px); L.nav = L.eq / POT; L.peak = Math.max(L.peak, L.nav); L.low = Math.min(L.low, L.nav);
    aim(L, H, i, end); if (end % C.every == 0) lesson(L, end);
    L.hist.push([end, +L.nav.toFixed(6)]); if (L.hist.length > 1400) L.hist = L.hist.filter((_, j) => j % 2 == 0 || j > 1200);
    if (end % (2 * HOUR) == 0) { L.sb.push([end, +L.nav.toFixed(6), L.mine]); if (L.sb.length > 400) L.sb.shift(); } return st;
  }
  /* where the notebook wants the money: the weighted average of every rule's holdings, capped */
  function aim(L, H, i, t) {
    const px = s => H.col(s, 3)[i], on = L.ag.filter(a => !a.bench), f = COINS.map(() => 0), W = on.map(a => weight(L, a, t)), sum = W.reduce((x, y) => x + y, 0);
    on.forEach((a, j) => { for (const p of a.pos) f[p.s] += W[j] * p.q * px(p.s) / a.eq; }); for (let s = 0; s < f.length; s++) f[s] = Math.max(-C.share, Math.min(C.share, f[s] / sum * C.scale));
    const g = f.reduce((x, v) => x + Math.abs(v), 0); if (g > C.gross) for (let s = 0; s < f.length; s++) f[s] *= C.gross / g;
    for (let s = 0; s < f.length; s++) {
      const h = L.hold.find(p => p.s == s), now = h ? h.q * px(s) / L.eq : 0, to = Math.abs(f[s]) < C.least ? 0 : f[s]; if (!H.bar(s, i) || to == now) continue;
      if (to && Math.sign(to) == Math.sign(now) && Math.abs(to - now) < Math.max(C.least, C.band * Math.abs(now))) continue;
      const side = Math.sign(to || now), who = on.filter(a => a.pos.some(p => p.s == s && Math.sign(p.q) == side)), up = side > 0 ? 'buying' : 'shorting';
      L.want.push({ s, f: to, why: to ? `${who.length} of ${on.length} rules ${who.length == 1 ? 'is' : 'are'} ${up}${who[0] ? ': ' + who[0].pos.find(p => p.s == s).why : ''}` : who.length ? 'Too few rules still agree' : 'Every rule has left' });
    }
  }
  function lesson(L, t) {
    const by = (x, y) => worth(L, y, t) - worth(L, x, t), out = a => { L.ag = L.ag.filter(b => b !== a); delete L.rule[a.id]; }, ready = L.ag.filter(a => a.bench && L.rule[a.id].n >= C.proof).sort(by); if (!ready.length) return;
    const weak = L.ag.filter(a => !a.bench).sort(by).at(-1), best = ready[0], w = a => worth(L, a, t).toFixed(2).replace('-', '−');
    if (worth(L, best, t) > Math.max(0, worth(L, weak, t) + C.margin)) { delete best.bench; L.less++; push(L.notes, { t, msg: `${best.name} earned a place after ${L.rule[best.id].n} paper trades (grade ${w(best)}). It replaces ${weak.name} (grade ${w(weak)}).`, rule: TE.how(best.g, HOUR) }, 40); out(weak); }
    else { const a = ready.at(-1); if (worth(L, a, t) > 0 && L.rule[a.id].n < C.proof * 3) return; L.tried = (L.tried || 0) + 1; push(L.notes, { t, msg: `${a.name} did not make it: grade ${w(a)} after ${L.rule[a.id].n} paper trades. A new idea takes its seat on the bench.` }, 40); out(a); }
    idea(L, t);
  }
  /* what it holds right now: orders decided at the last hour's close, filled at this hour's opening prices */
  function peek(L, t, at) { const W = structuredClone(L); for (const o of W.want) { const p = at(o.s); if (p) fill(W, o.s, o.f * W.eq / p, p, t, o.why); } W.want = []; return W; }
  /* go live: a clean £10,000 at time t, put straight into what the notebook wants, at the prices of that moment. i = the last closed hour */
  function begin(L, H, i, t, at) { open(L, t); aim(L, H, i, t); const W = peek(L, t, at); W.eq = value(W, s => at(s) || H.col(s, 3)[i]); W.nav = W.eq / POT; return W; }
  return { C, fresh, from, open, begin, run, peek, worth, weight, value };
})();
if (typeof module !== 'undefined') module.exports = SOLO;

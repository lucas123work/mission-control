/* Picks the starting traders on real Binance 5-minute history: chosen on the first 70%, then checked on the rest.
   node arena/team/train.js fetch [days]   |   node arena/team/train.js family <name>   |   node arena/team/train.js report */
const fs = require('fs'), path = require('path'), TE = require('./engine.js'), D = path.join(__dirname, '..', 'cache', 'team'), F = path.join(D, 'bars.json');
const [cmd, arg] = process.argv.slice(2); fs.mkdirSync(D, { recursive: true });
const dd = c => { let p = 1, m = 0; for (const v of c) { p = Math.max(p, v); m = Math.max(m, 1 - v / p); } return m; };
async function get() {
  const days = +arg || 120, end = Math.floor(Date.now() / TE.BAR) * TE.BAR, t0 = end - days * TE.DAY, n = (end - t0) / TE.BAR, B = TE.COINS.map(() => Array(n).fill(null)), jobs = [];
  TE.COINS.forEach((c, s) => { for (let t = t0; t < end; t += 1000 * TE.BAR) jobs.push([c, s, t]); });
  await Promise.all([...Array(8)].map(async () => { for (let j; j = jobs.pop();) { const [c, s, t] = j, r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${TE.MARKETS[s].bn}&interval=5m&limit=1000&startTime=${t}`); if (!r.ok) throw Error(r.status); for (const k of await r.json()) { const i = (k[0] - t0) / TE.BAR; if (i < n) B[s][i] = k.slice(1, 5).map(Number); } } }));
  fs.writeFileSync(F, JSON.stringify({ t0, b: B })); console.log(days, 'days,', n, 'bars a coin, missing', B.map(b => b.filter(x => !x).length).join(' '));
}
function family(fam) {
  const { t0, b } = JSON.parse(fs.readFileSync(F)), H = new TE.Hist(t0, b), S = TE.fresh(t0, [], 11 + TE.MAKERS.indexOf(fam)), K = fam == 'coin' ? 40 : 120, cut = Math.floor(H.n * .7), T = {}, C = {};
  const seen = new Set(); while (S.ag.length < K) { const g = TE.genome(S, fam), k = JSON.stringify(g); if (!seen.has(k)) { seen.add(k); TE.join(S, fam, g, null, t0); } }
  for (let i = TE.WARM; i < H.n; i++) { TE.run(S, H, i, { evolve: false }); S.log = []; S.tape = []; if (i % 288 == 0) for (const a of S.ag) { a.day0 = a.nav; (C[a.id] ||= []).push(a.nav); } if (i == cut) for (const a of S.ag) T[a.id] = [a.nav, a.n]; }
  fs.writeFileSync(path.join(D, fam + '.json'), JSON.stringify(S.ag.map(a => ({ g: a.g, train: T[a.id][0] - 1, test: a.nav / T[a.id][0] - 1, n: a.n, win: a.n ? a.wins / a.n : 0, mdd: dd(C[a.id]) })))); console.log(fam, 'done');
}
function report() {
  const out = { fams: {}, seeds: [] }, { t0, b } = JSON.parse(fs.readFileSync(F));
  for (const f of [...TE.MAKERS, 'coin']) {
    const l = JSON.parse(fs.readFileSync(path.join(D, f + '.json'))).filter(r => r.n >= 200).sort((x, y) => y.train - x.train), top = [];
    for (const r of l) if (top.length < (f == 'coin' ? 4 : 6) && !top.some(q => q.g.n == r.g.n && q.g.m == r.g.m)) top.push(r);
    out.fams[f] = { tried: l.length, up: l.filter(r => r.train > 0 && r.test > 0).length, train: med(l.map(r => r.train)), test: med(l.map(r => r.test)), trades: med(l.map(r => r.n)) };
    out.seeds.push(...top.map(r => ({ ...r, train: +r.train.toFixed(4), test: +r.test.toFixed(4), win: +r.win.toFixed(3), mdd: +r.mdd.toFixed(4) }))); console.log(f, JSON.stringify(out.fams[f])); if (f != 'coin') top.forEach(r => console.log('   ', JSON.stringify(r.g), 'train', (r.train * 100).toFixed(1), 'test', (r.test * 100).toFixed(1), 'n', r.n, 'win', r.win.toFixed(2)));
  }
  out.from = t0; out.to = t0 + b[0].length * TE.BAR; out.split = t0 + Math.floor(b[0].length * .7) * TE.BAR; fs.writeFileSync(path.join(__dirname, 'seeds.js'), '/* made by train.js from real Binance prices */\nconst SEEDS = ' + JSON.stringify(out) + ';\nif (typeof module !== "undefined") module.exports = SEEDS;\n');
}
/* ---- Solo: the same rules on hourly bars. hours = the last two years, old = three earlier years that nothing was chosen on ---- */
const HF = k => path.join(D, k + '.json'), load = k => JSON.parse(fs.readFileSync(HF(k))), med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
async function hours() {
  const old = arg == 'old', H = TE.HOUR, end = old ? Date.UTC(2024, 11, 20) : Math.floor(Date.now() / H) * H, n = (old ? 1080 : 730) * 24, t0 = end - n * H, B = TE.COINS.map(() => Array(n).fill(null)), jobs = [];
  TE.MARKETS.forEach((m, s) => { if (!old || m.kind != 'stock') for (let t = t0; t < end; t += 1000 * H) jobs.push([m.bn, s, t]); });
  await Promise.all([...Array(8)].map(async () => { for (let j; j = jobs.pop();) { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${j[0]}&interval=1h&limit=1000&startTime=${j[2]}`); if (!r.ok) throw Error(r.status); for (const k of await r.json()) { const i = (k[0] - t0) / H; if (i >= 0 && i < n) B[j[1]][i] = k.slice(1, 5).map(Number); } } }));
  fs.writeFileSync(HF(arg == 'old' ? 'old' : 'hours'), JSON.stringify({ t0, b: B })); console.log(n, 'hours');
}
const walk = (H, ag, S, cut) => { const T = {}; for (let i = TE.WARM; i < H.n; i++) { TE.run(S, H, i, { evolve: false }); S.log = []; S.tape = []; if (i % 24 == 0) for (const a of S.ag) a.day0 = a.nav; if (i == cut) for (const a of S.ag) T[a.id] = a.nav; } return T; };
/* 120 rules of one kind: ranked on the first 70% of two years, checked on the rest, then on the three older years */
function slow() {
  const { t0, b } = load('hours'), H = new TE.Hist(t0, b, 1, TE.HOUR), S = TE.fresh(t0, [], 11 + TE.MAKERS.indexOf(arg)), seen = new Set(); while (S.ag.length < 120) { const g = TE.genome(S, arg), k = JSON.stringify(g); if (!seen.has(k)) { seen.add(k); TE.join(S, arg, g, null, t0); } }
  const T = walk(H, S.ag, S, Math.floor(H.n * .7)), l = S.ag.map(a => ({ g: a.g, tr: T[a.id] - 1, te: a.nav / T[a.id] - 1, n: a.n })).filter(r => r.n >= 60).sort((x, y) => y.tr - x.tr);
  if (fs.existsSync(HF('old'))) { const o = load('old'), O = new TE.Hist(o.t0, o.b, 1, TE.HOUR), Z = TE.fresh(o.t0, [], 3); l.forEach(r => TE.join(Z, arg, r.g, null, o.t0)); walk(O, Z.ag, Z); Z.ag.forEach((a, i) => l[i].old = a.nav - 1); }
  fs.writeFileSync(HF('slow-' + arg), JSON.stringify(l)); console.log(arg, l.length, 'rules; made money both times', l.filter(r => r.tr > 0 && r.te > 0).length, '; in 2022-24', l.filter(r => r.old > 0).length, 'median', (100 * med(l.map(r => r.old))).toFixed(1) + '%');
}
const chosen = () => Object.entries({ momentum: 12, trend: 6, breakout: 6 }).flatMap(([f, k]) => { const t = []; for (const r of load('slow-' + f)) if (t.length < k && !t.some(x => x.n == r.g.n && x.m == r.g.m)) t.push(r.g); return t; });
/* what Solo itself would have made: node train.js trial old | recent */
function trial() {
  global.TE = TE; const SOLO = require('./solo.js'), old = arg == 'old', { t0, b } = load(old ? 'old' : 'hours'), H = new TE.Hist(t0, b, 1, TE.HOUR), a0 = old ? TE.WARM : Math.floor(H.n * .35), a = old ? Math.floor(H.n * .02) : Math.floor(H.n * .7), G = chosen(), out = [];
  for (const seed of [1, 2, 3]) { const L = SOLO.fresh(t0 + a0 * TE.HOUR, G, seed); for (let i = a0; i < H.n; i++) { if (i == a) SOLO.open(L, t0 + a * TE.HOUR); SOLO.run(L, H, i); } out.push(L.nav - 1); console.log(arg, 'seed', seed, 'return', (100 * (L.nav - 1)).toFixed(1) + '%', 'closed trades', L.mine, 'worst drop', (100 * dd(L.hist.map(x => x[1]))).toFixed(1) + '%', 'fees', Math.round(L.fees)); }
  fs.writeFileSync(HF('trial-' + arg), JSON.stringify({ from: t0 + a * TE.HOUR, to: t0 + H.n * TE.HOUR, out, btc: H.col(0, 3)[H.n - 1] / b[0][a][0] - 1 }));
}
/* study everything up to now and write the notebook the page starts from */
function study() {
  global.TE = TE; const SOLO = require('./solo.js'), { t0, b } = load('hours'), H = new TE.Hist(t0, b, 1, TE.HOUR), a = Math.floor(H.n * .35), L = SOLO.fresh(t0 + a * TE.HOUR, chosen(), 23); for (let i = a; i < H.n; i++) SOLO.run(L, H, i);
  const g5 = g => ({ ...g, w: +g.w.toFixed(3), m: +g.m.toFixed(3) }), mom = load('slow-momentum'), coin = load('slow-coin'), out = { to: t0 + H.n * TE.HOUR, paper: L.paper, mk: L.mk.map(g5), rules: L.ag.map(x => ({ g: x.g, bench: x.bench || 0, grade: g5(L.rule[x.id]) })), test: { mom: mom.filter(r => r.old > 0).length / mom.length, coin: coin.filter(r => r.old > 0).length / coin.length, old: load('trial-old'), recent: load('trial-recent') } };
  fs.writeFileSync(path.join(__dirname, 'notebook.js'), '/* made by train.js study, from real Binance prices */\nconst NOTEBOOK = ' + JSON.stringify(out) + ';\nif (typeof module !== "undefined") module.exports = NOTEBOOK;\n'); console.log(L.ag.length, 'rules,', L.paper, 'paper trades', JSON.stringify(out.test));
}
({ fetch: get, hours, slow, trial, study, family: () => family(arg), report })[cmd]();

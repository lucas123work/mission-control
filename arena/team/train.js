/* Picks the starting traders on real Binance 5-minute history: chosen on the first 70%, then checked on the rest.
   node arena/team/train.js fetch [days]   |   node arena/team/train.js family <name>   |   node arena/team/train.js report */
const fs = require('fs'), path = require('path'), TE = require('./engine.js'), D = path.join(__dirname, '..', 'cache', 'team'), F = path.join(D, 'bars.json');
const [cmd, arg] = process.argv.slice(2); fs.mkdirSync(D, { recursive: true });
const dd = c => { let p = 1, m = 0; for (const v of c) { p = Math.max(p, v); m = Math.max(m, 1 - v / p); } return m; };
async function get() {
  const days = +arg || 120, end = Math.floor(Date.now() / TE.BAR) * TE.BAR, t0 = end - days * TE.DAY, n = (end - t0) / TE.BAR, B = TE.COINS.map(() => Array(n).fill(null)), jobs = [];
  TE.COINS.forEach((c, s) => { for (let t = t0; t < end; t += 1000 * TE.BAR) jobs.push([c, s, t]); });
  await Promise.all([...Array(8)].map(async () => { for (let j; j = jobs.pop();) { const [c, s, t] = j, r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${c}USDT&interval=5m&limit=1000&startTime=${t}`); if (!r.ok) throw Error(r.status); for (const k of await r.json()) { const i = (k[0] - t0) / TE.BAR; if (i < n) B[s][i] = k.slice(1, 5).map(Number); } } }));
  fs.writeFileSync(F, JSON.stringify({ t0, b: B })); console.log(days, 'days,', n, 'bars a coin, missing', B.map(b => b.filter(x => !x).length).join(' '));
}
function family(fam) {
  const { t0, b } = JSON.parse(fs.readFileSync(F)), H = new TE.Hist(t0, b), S = TE.fresh(t0, [], 11 + TE.MAKERS.indexOf(fam)), K = fam == 'coin' ? 40 : 120, cut = Math.floor(H.n * .7), T = {}, C = {};
  const seen = new Set(); while (S.ag.length < K) { const g = TE.genome(S, fam), k = JSON.stringify(g); if (!seen.has(k)) { seen.add(k); TE.join(S, fam, g, null, t0); } }
  for (let i = TE.WARM; i < H.n; i++) { TE.run(S, H, i, { evolve: false }); S.log = []; S.tape = []; if (i % 288 == 0) for (const a of S.ag) { a.day0 = a.nav; (C[a.id] ||= []).push(a.nav); } if (i == cut) for (const a of S.ag) T[a.id] = [a.nav, a.n]; }
  fs.writeFileSync(path.join(D, fam + '.json'), JSON.stringify(S.ag.map(a => ({ g: a.g, train: T[a.id][0] - 1, test: a.nav / T[a.id][0] - 1, n: a.n, win: a.n ? a.wins / a.n : 0, mdd: dd(C[a.id]) })))); console.log(fam, 'done');
}
function report() {
  const out = { fams: {}, seeds: [] }, med = a => [...a].sort((x, y) => x - y)[a.length >> 1], { t0, b } = JSON.parse(fs.readFileSync(F));
  for (const f of [...TE.MAKERS, 'coin']) {
    const l = JSON.parse(fs.readFileSync(path.join(D, f + '.json'))).filter(r => r.n >= 200).sort((x, y) => y.train - x.train), top = [];
    for (const r of l) if (top.length < (f == 'coin' ? 4 : 6) && !top.some(q => q.g.n == r.g.n && q.g.m == r.g.m)) top.push(r);
    out.fams[f] = { tried: l.length, up: l.filter(r => r.train > 0 && r.test > 0).length, train: med(l.map(r => r.train)), test: med(l.map(r => r.test)), trades: med(l.map(r => r.n)) };
    out.seeds.push(...top.map(r => ({ ...r, train: +r.train.toFixed(4), test: +r.test.toFixed(4), win: +r.win.toFixed(3), mdd: +r.mdd.toFixed(4) }))); console.log(f, JSON.stringify(out.fams[f])); if (f != 'coin') top.forEach(r => console.log('   ', JSON.stringify(r.g), 'train', (r.train * 100).toFixed(1), 'test', (r.test * 100).toFixed(1), 'n', r.n, 'win', r.win.toFixed(2)));
  }
  out.from = t0; out.to = t0 + b[0].length * TE.BAR; out.split = t0 + Math.floor(b[0].length * .7) * TE.BAR; fs.writeFileSync(path.join(__dirname, 'seeds.js'), '/* made by train.js from real Binance prices */\nconst SEEDS = ' + JSON.stringify(out) + ';\nif (typeof module !== "undefined") module.exports = SEEDS;\n');
}
({ fetch: get, family: () => family(arg), report })[cmd]();

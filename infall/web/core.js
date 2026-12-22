/* core.js: the rules of the game and the date, sky, money and study maths. No DOM in here, so it can be tested on its own. */
(function (root) {
  "use strict";
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fmtN = n => Math.round(n).toLocaleString("en-GB");

  /* ---------- dates: a day belongs to where you are, and runs from 4 in the morning ---------- */
  const DAY_START = 4;
  const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London"; } catch (e) { return "Europe/London"; } };
  const isoIn = (d, tz) => d.toLocaleDateString("en-CA", { timeZone: tz });
  let sec = -1, iso1 = "";                        // asking the clock for the date is slow, and one redraw asks hundreds of times, so the answer is kept for a second
  const today = (now, tz) => {
    if (now || tz) return isoIn(new Date((now || new Date()).getTime() - DAY_START * 36e5), tz || zone());
    const s = Math.floor(Date.now() / 1000); if (s !== sec) { sec = s; iso1 = isoIn(new Date(Date.now() - DAY_START * 36e5), zone()); } return iso1;
  };
  const minutes = (now = new Date(), tz = zone()) => { const p = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).split(":"), m = (+p[0] % 24) * 60 + +p[1]; return m < DAY_START * 60 ? m + 1440 : m; };   // 1am reads as 25:00, still last night
  const noon = iso => new Date(iso + "T12:00:00Z");
  const addDays = (iso, n) => { const d = noon(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diff = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);   // days from a to b
  const weekday = iso => (noon(iso).getUTCDay() + 6) % 7;           // Monday is 0
  const monday = iso => addDays(iso, -weekday(iso));
  const isoWeek = iso => { const d = noon(iso), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w + 3); const y = d.getUTCFullYear(), f = new Date(Date.UTC(y, 0, 4)); return y + "-W" + String(1 + Math.round(((d - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7)).padStart(2, "0"); };
  const isIso = s => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(noon(s));
  const seed = s => { let x = 7; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; x ^= x >>> 15; return Math.imul(x, 2246822519) >>> 0; };

  /* ---------- the ladder: nine real black holes, lightest first ---------- */
  const RANKS = [
    { name: "Gaia BH1", mass: 9.62, far: "1,560 light-years away", fact: "The closest black hole we know of. A star like our Sun circles it every 186 days." },
    { name: "Cygnus X-1", mass: 21.2, far: "7,200 light-years away", fact: "The first black hole ever found. Hawking bet against it and lost." },
    { name: "GW150914", mass: 62, far: "1.3 billion light-years away", fact: "Two black holes hit each other and shook space itself. The first gravitational wave anyone detected." },
    { name: "GW190521", mass: 142, far: "17 billion light-years away", fact: "A merger so heavy that nobody is sure how its black holes formed." },
    { name: "HLX-1", mass: 20000, far: "290 million light-years away", fact: "Probably the core of a small galaxy that a bigger one tore apart. Young blue stars ring it." },
    { name: "Sagittarius A*", mass: 4.3e6, far: "26,000 light-years away", fact: "The one in the middle of our own galaxy. You are orbiting it right now." },
    { name: "Andromeda M31*", mass: 1.4e8, far: "2.5 million light-years away", fact: "The heart of the nearest big galaxy, the one that will one day merge with ours." },
    { name: "M87*", mass: 6.5e9, far: "55 million light-years away", fact: "The first black hole ever photographed. It fires a jet thousands of light-years long." },
    { name: "TON 618", mass: 6.6e10, far: "18.2 billion light-years away", fact: "One of the most massive black holes ever found. Its disc outshines 140 trillion Suns." }
  ];
  const DIV = ["III", "II", "I"];

  /* XP to climb from level n to n+1. TON 618 starts at level 25, about 40,000 XP */
  const STEP = Array.from({ length: 26 }, (_, i) => Math.round(120 * Math.pow(1.19, i) / 10) * 10);
  const CUM = STEP.reduce((a, s) => (a.push(a[a.length - 1] + s), a), [0]);
  const PRESTIGE = 9500;
  function level(xp) {
    xp = Math.max(0, xp); let i = 0; while (i < 26 && xp >= CUM[i + 1]) i++;
    let need = STEP[i], base = CUM[i], extra = 0;
    if (i >= 26) { extra = Math.floor((xp - CUM[26]) / PRESTIGE); base = CUM[26] + extra * PRESTIGE; need = PRESTIGE; }
    const rank = Math.min(8, Math.floor(i / 3));
    return { n: i + 1 + extra, i, rank, div: i >= 26 ? 2 : i % 3, name: RANKS[rank].name, into: xp - base, need, left: need - (xp - base), frac: (xp - base) / need, pos: i + extra + (xp - base) / need, nextRank: rank < 8 ? { ...RANKS[rank + 1], at: CUM[(rank + 1) * 3], left: CUM[(rank + 1) * 3] - xp } : null };
  }
  const rankAt = r => CUM[Math.min(26, r * 3)];
  function mass(xp) {                              // suns, exponential in XP
    const p = level(xp).pos / 3, i = Math.min(8, Math.floor(p)), a = Math.log(RANKS[i].mass), b = i < 8 ? Math.log(RANKS[i + 1].mass) : a + Math.log(1.6);
    return Math.exp(a + (b - a) * (i < 8 ? p - i : p - 8));
  }
  function suns(m) {
    if (m < 1000) return m.toFixed(m < 100 ? 2 : 1);
    if (m < 1e6) return fmtN(m);
    const [d, w] = m < 1e9 ? [1e6, "million"] : [1e9, "billion"], v = m / d; return v.toFixed(v < 10 ? 3 : v < 100 ? 2 : 1) + " " + w;
  }
  /* horizon size against things people know. Diameters in km */
  const SIZES = [[34, "all of Greater London, side to side"], [57, "the length of Manhattan, nearly three times over"], [121, "the Channel at its widest, halfway"], [211, "everything from London to Bristol"], [340, "everything from London to Paris"], [797, "everything from London to Edinburgh, and back a bit"], [3474, "the Moon"], [12742, "Earth"], [142984, "Jupiter"], [1.3914e6, "the Sun"], [1.158e8, "Mercury's whole orbit"], [2.992e8, "Earth's whole orbit"], [4.56e8, "Mars's whole orbit"], [1.557e9, "Jupiter's whole orbit"], [8.997e9, "the solar system out to Neptune"]];
  const width = m => 2 * 2.953 * m;
  function swallow(m, own) {                       // own: a list of [km, text] that means more to this person
    const w = width(m), list = [...(own && own.length ? own.concat(SIZES.filter(s => s[0] > 3000)) : SIZES)].sort((a, b) => a[0] - b[0]); let s = list[0]; for (const x of list) if (w >= x[0]) s = x;
    const n = Math.floor(w / 8.997e9); if (n >= 2) return n + " solar systems side by side"; return s[1];
  }

  /* ---------- XP ---------- */
  const TIER = { S: 150, A: 80, B: 45, C: 20 }, TIERS = ["S", "A", "B", "C"];
  const AREA = { money: "Money", body: "Body", career: "Career", mind: "Mind" };
  function tierOf(t, top = []) {                   // top: the ventures that matter most
    if (t.tier && TIER[t.tier]) return t.tier;
    const s = (t.text || "").toLowerCase();
    if (/[£$€]\d|go\/no-go|appl(y|ication)|clos(es|ing)|deadline|register/.test(s)) return "S";
    if (top.includes(t.venture)) return "A";
    return s.length < 34 ? "C" : "B";
  }
  const MUST_BONUS = 1.5, COMBO_MS = 30 * 60e3;
  const comboX = n => 1 + Math.min(Math.max(0, n - 1), 5) * .1;
  /* rare events. The odds are shown in How XP works */
  function chance(r) { return r < .02 ? { x: 3, id: "burst", name: "Gamma-ray burst" } : r < .125 ? { x: 2, id: "sling", name: "Slingshot" } : null; }
  const XP = { daily: 15, full: 30, block: 5, checkin: 20, review: 100, milestone: 250, msg: 1, stage: 40, mockup: 80, won: 500, boss: [30, 40, 60, 150], reply: 60, side: 25, workout: 35, walk: 15, prep: 60, story: 30, sorted: 20, card: 1, cardCap: 30, water: 10, sleep: 5, journal: 15, call: 20, breathe: 10, built: 40, challenge: 100, recap: 20, steps: 15 };

  /* ---------- kinds of day ---------- */
  const LIT = 100;                                 // XP that lights an ordinary day
  const TYPES = [{ id: "work", name: "Work", lit: 100, icon: "bag" }, { id: "build", name: "Study", lit: 100, icon: "book" }, { id: "travel", name: "Travel", lit: 40, icon: "plane" }, { id: "off", name: "Rest", lit: 40, icon: "moon" }];
  const typeOf = id => TYPES.find(t => t.id === id) || TYPES[1];
  const RAMP = [.25, .5, .75];                     // the bar for the first three days back
  const round5 = x => Math.max(5, Math.round(x / 5) * 5);
  const barFor = (type, back) => { const l = type ? typeOf(type).lit : LIT; return back ? round5(l * RAMP[back.day - 1]) : l; };
  const barOf = d => d && d.bar ? d.bar : d && d.mode === "travel" ? 40 : LIT;   // what lit that day back then

  /* every XP entry sits in its day: days/<date>.xp = {key: {a, v, t, n, x?, s?}} */
  const entries = d => Object.entries((d && d.xp) || {}).filter(([, e]) => e && e.v > 0).map(([k, e]) => ({ k, ...e }));
  const dayXP = d => d ? entries(d).reduce((s, e) => s + e.v, 0) : 0;
  function totals(days, legacy) {
    const o = { all: 0, money: 0, body: 0, career: 0, mind: 0 };
    const add = (a, v) => { o.all += v; if (a in o && a !== "all") o[a] += v; };
    for (const [a, v] of Object.entries(legacy || {})) add(a, +v || 0);
    for (const d of days) for (const e of entries(d)) add(e.a, e.v); return o;
  }
  /* streak with shields: every 7th day earns one, at most 3 held, a missed day spends one */
  function streak(byDay, from, to, start = 2) {
    let run = 0, best = 0, sh = start; const saved = [];
    for (let iso = from; diff(iso, to) >= 0; iso = addDays(iso, 1)) {
      const d = byDay[iso], lit = d && dayXP(d) >= barOf(d); if (d) sh = Math.min(3, sh + entries(d).filter(e => e.s).length);
      if (lit) { run++; if (run % 7 === 0) sh = Math.min(3, sh + 1); } else if (iso === to) { /* today is still open */ } else if (sh > 0 && run > 0) { sh--; saved.push(iso); } else run = 0;
      best = Math.max(best, run);
    }
    return { run, best, shields: sh, saved };
  }
  /* comeback: the first active day after two or more empty ones starts a gentle three day climb */
  function comeback(byDay, iso, back = 3) {
    for (let k = 0; k < back; k++) {
      const d = addDays(iso, -k); if (k && !dayXP(byDay[d])) continue;
      let gap = 0, before = false; for (let i = 1; i <= 400; i++) { if (dayXP(byDay[addDays(d, -i)]) > 0) { before = true; break; } gap++; }
      if (before && gap >= 2) return { day: k + 1, missed: gap };
    }
    return null;
  }
  /* each part of life has its own rank */
  const GRADES = [["E", 0], ["D", 250], ["C", 800], ["B", 2000], ["A", 4500], ["S", 9000], ["SS", 16000]];
  function grade(v) { let i = 0; while (i < GRADES.length - 1 && v >= GRADES[i + 1][1]) i++; const lo = GRADES[i][1], hi = i < GRADES.length - 1 ? GRADES[i + 1][1] : null; return { g: GRADES[i][0], i, next: hi ? GRADES[i + 1][0] : null, left: hi ? hi - v : 0, frac: hi ? (v - lo) / (hi - lo) : 1 }; }
  /* stardust: XP you can spend on your own rewards. Spending never touches rank */
  function wallet(days, rewards) {
    const got = days.reduce((s, d) => s + dayXP(d), 0), spent = (rewards || []).reduce((s, r) => s + (r.claims || []).reduce((a, c) => a + (+c.cost || 0), 0), 0);
    return { got, spent, left: Math.max(0, got - spent) };
  }

  /* ---------- the one next thing. o holds the facts of this moment; every idea comes back, best first ---------- */
  function nextUp(o) {
    const out = [], m = o.min, wd = o.weekday, add = (kind, id, s, why) => out.push({ kind, id, s, why });
    const day = m >= 540 && m < 1230, night = m >= 1230, morning = m < 720;
    const part = m < 720 ? "This morning" : m < 1020 ? "This afternoon" : m < 1290 ? "This evening" : "Before bed";
    if (o.back && o.back.day === 1 && !o.xp && o.habits.length) add("tiny", o.habits[0].id, 200, `Away ${o.back.missed} days. Start tiny`);
    if (o.plan && !o.plan.done && m >= o.plan.min - 5) add("must", o.plan.key, 120, "You said now");
    for (const h of o.habits) {
      if (h.done) continue; const [a, b] = h.at || [540, 1260], inside = m >= a && m < b;
      add("habit", h.id, inside ? 62 + 10 * clamp((m - a) / Math.max(1, b - a), 0, 1) : m >= b ? 46 : 22 - Math.min(18, (a - m) / 60), inside ? part : m >= b ? "Still time" : "Coming up");
    }
    o.musts.filter(x => !x.done).forEach((x, i) => add("must", x.key, (day ? 60 : morning ? 50 : 30) - i * 4 + (x.tier === "S" ? 6 : 0) - Math.min(14, x.stuck || 0), x.stuck > 6 ? `On the list ${x.stuck} days` : "One of today's three"));
    for (const a of o.apps) { if (a.sent) continue; const n = a.days; if (n != null && n <= 21 && n >= 0) add("app", a.id, n <= 3 ? 96 : n <= 7 ? 78 : 57, n === 0 ? "Closes today" : `Closes in ${n} ${n === 1 ? "day" : "days"}`); }
    if (o.prep && !o.prep.done) add("prep", o.prep.id, (day ? 48 : 30) + Math.min(12, wd * 2), "This week's prep");
    if (o.side && !o.side.done) add("side", o.side.id, m >= 600 && m < 1290 ? 49 : 14, "Side quest");
    if (o.cards > 0) add("cards", "cards", (m >= 480 ? 44 : 30) + Math.min(8, o.cards / 4), `${o.cards} due`);
    if (o.sleep === false && m < 780) add("sleep", "sleep", 66, "Five seconds");
    for (const p of o.people) if (p.due && p.ok) add("call", p.id, 63 + Math.min(8, p.late), p.late > 0 ? `${p.late} ${p.late === 1 ? "day" : "days"} overdue` : "Good time to call");
    if (o.recap) add("recap", "recap", 84, "Your week in a minute");
    if (night && !o.checkin) add("checkin", "checkin", 70, "Ten seconds");
    if (o.water && o.water.have < o.water.need && m > 600) add("water", "water", 20 + 16 * clamp((m - 480) / 780 - o.water.have / o.water.need, 0, 1), `${o.water.have} of ${o.water.need}`);
    out.sort((a, b) => b.s - a.s); if (!out.length || (o.lit && out[0].s < 48)) out.unshift({ kind: "rest", id: "rest", s: 0, why: "Day lit" });
    return out;
  }

  /* ---------- applications ---------- */
  const APP = [["found", "Found"], ["drafting", "Drafting"], ["sent", "Sent"], ["reply", "Reply"]];
  function appOf(o, b, iso) {
    const st = String(o.status || "").toLowerCase(), hits = [0, 1, 2, 3].map(i => !!(b && b.s && b.s[i])), n = isIso(o.deadline) ? diff(iso, o.deadline) : null, reply = (b && b.reply) || o.reply || null;
    const sent = hits[3] || /applied|submitted|^sent/.test(st), stage = reply ? "reply" : sent ? "sent" : hits.some(Boolean) ? "drafting" : "found";
    const shut = !sent && (/^(closed|likely closed|superseded|needs an employer)/.test(st) || (n != null && n < 0)), soon = !sent && !shut && /^opens/.test(st);
    return { o, id: o.id, n, hits, sent, stage, reply, shut, soon, live: !shut && !soon };
  }
  /* a week is a win with an application out or, when nothing is open, with prep done */
  function careerWeek(iso, days, prep) {
    const mon = monday(iso), end = addDays(mon, 6), inWeek = d => d >= mon && d <= end; let sent = 0, step = 0;
    for (const d of days) if (inWeek(d.id)) for (const e of entries(d)) { if (/^o_.+_3$/.test(e.k)) sent++; else if (/^o_/.test(e.k)) step++; }
    const done = prep.filter(p => p.done && inWeek(p.done)).length; return { mon, end, sent, step, prep: done, won: sent > 0 || done > 0 };
  }

  /* ---------- study: spaced practice ---------- */
  const BOX = [0, 1, 3, 7, 16, 35, 75];            // days until a card comes back
  function answer(c, g, iso) {                      // g: 0 again, 1 hard, 2 good, 3 easy
    const b = clamp(+(c && c.box) || 0, 0, 6), box = g === 0 ? 0 : g === 1 ? Math.max(1, b) : Math.min(6, b + (g === 3 ? 2 : 1)), gap = g === 0 ? 0 : g === 1 ? Math.max(1, Math.round(BOX[box] / 2)) : BOX[box];
    return { box, due: addDays(iso, gap), seen: iso, n: ((c && c.n) || 0) + 1, miss: ((c && c.miss) || 0) + (g === 0 ? 1 : 0) };
  }
  const CONF = ["Not started", "Lost", "Shaky", "OK", "Solid"], AGAIN = [0, 1, 3, 10, 28];   // days until a topic is worth another look
  const topicDue = (t, iso) => t.conf > 0 && t.last ? diff(addDays(t.last, AGAIN[t.conf]), iso) : null;   // 0 or more means due
  function pickTopic(list, iso) {                   // weak, overdue and heavily marked comes first
    const score = t => { const c = t.conf || 0, due = topicDue(t, iso), need = c ? (4 - c) * 1.15 + (due != null ? clamp(due / 5, -3, 3) : 0) : 2.6; return need * (.7 + (t.w || .25) * 1.2) - t.i * .004; };
    return [...list].map((t, i) => ({ ...t, i })).sort((a, b) => score(b) - score(a) || a.i - b.i)[0] || null;
  }
  function studyPlan(list, iso, exam) {
    const solid = list.filter(t => t.conf >= 3).length, left = list.length - solid, days = exam ? Math.max(0, diff(iso, exam) - 21) : null, weeks = days == null ? null : Math.max(1, days / 7);
    return { solid, left, all: list.length, frac: list.length ? list.reduce((s, t) => s + (t.conf || 0) / 4, 0) / list.length : 0, perWeek: weeks == null ? null : Math.ceil(left / weeks * 10) / 10 };
  }

  /* ---------- money on the road. b: {daily, total, from, to} in home money ---------- */
  function budget(spend, b, iso) {
    const sum = l => l.reduce((s, x) => s + (+x.home || 0), 0), t = sum(spend.filter(x => x.date === iso)), from = b.from || (spend.length ? spend.map(x => x.date).sort()[0] : iso), trip = spend.filter(x => x.date >= from && x.date <= iso), all = sum(trip), gone = Math.max(1, diff(from, iso) + 1);
    const full = trip.filter(x => x.date < iso), avg = gone > 1 ? sum(full) / (gone - 1) : t, left = b.total ? b.total - all : null, lasts = left != null && avg > 0 ? Math.floor(left / avg) : null, end = b.to && diff(iso, b.to) >= 0 ? diff(iso, b.to) : null;
    const perDay = b.total && end != null ? Math.max(0, (b.total - (all - t)) / (end + 1)) : b.daily || 0;
    return { today: t, perDay, leftToday: perDay - t, all, avg, left, lasts, until: lasts != null ? addDays(iso, lasts) : null, short: lasts != null && end != null ? end - lasts : null, days: gone };
  }

  /* ---------- what better days have in common ---------- */
  function moodLink(days, habits) {
    const done = days.filter(d => d.mood), avg = a => a.reduce((s, x) => s + x.mood, 0) / a.length, tests = habits.map(h => [h.label, d => !!(d.habits || {})[h.id]]);
    tests.push(["seven hours of sleep", d => d.sleep && d.sleep.h >= 7], ["your water done", d => (d.water || 0) >= 6]);
    let best = null; for (const [label, f] of tests) { const p = done.filter(f), q = done.filter(d => !f(d)); if (p.length < 2 || q.length < 2) continue; const g = avg(p) - avg(q); if (!best || g > best.g) best = { g, label, p: avg(p), q: avg(q), n: done.length }; }
    return { n: done.length, avg: done.length ? avg(done) : null, best: best && best.g > .1 ? best : null };
  }

  /* ---------- the week, told back ---------- */
  function recap(o) {                               // o: {iso (any day in it), byDay, habits, journal, from}
    const mon = monday(o.iso), isos = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), get = x => o.byDay[x], xs = isos.map(x => dayXP(get(x))), was = Array.from({ length: 7 }, (_, i) => dayXP(get(addDays(mon, i - 7)))), sum = a => a.reduce((p, q) => p + q, 0);
    const all = isos.flatMap(x => entries(get(x)).map(e => ({ ...e, d: x }))), big = [...all].filter(e => !/^h_|^b_/.test(e.k)).sort((a, b) => b.v - a.v).slice(0, 3), bi = xs.indexOf(Math.max(...xs));
    const hab = o.habits.map(h => ({ h, n: isos.filter(x => ((get(x) || {}).habits || {})[h.id]).length })).sort((a, b) => b.n - a.n)[0], moods = isos.map(get).filter(d => d && d.mood), bright = [...moods].sort((a, b) => b.mood - a.mood || b.energy - a.energy)[0] || null;
    const by = {}; all.forEach(e => by[e.a] = (by[e.a] || 0) + e.v); const area = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    return { mon, isos, xs, was, xp: sum(xs), last: sum(was), lit: isos.filter(x => { const d = get(x); return d && dayXP(d) >= barOf(d); }).length, best: xs[bi] ? { iso: isos[bi], xp: xs[bi] } : null, big, habit: hab && hab.n ? hab : null, bright, proud: isos.map(get).filter(d => d && d.proud).map(d => ({ iso: d.id, text: d.proud })), photos: (o.journal || []).filter(j => j.id >= mon && j.id <= isos[6]), area: area ? { a: area[0], v: area[1] } : null, count: all.length };
  }

  /* ---------- the sky ---------- */
  const rad = Math.PI / 180, wrap = x => ((x % 360) + 360) % 360;
  const TON = { ra: 187.10375, dec: 31.47722 };
  const jd = t => t / 864e5 + 2440587.5;
  function altaz(ra, dec, lat, lon, t) {
    const lst = wrap(280.46061837 + 360.98564736629 * (jd(t) - 2451545) + lon), H = (lst - ra) * rad, a = lat * rad, d = dec * rad;
    const alt = Math.asin(Math.sin(d) * Math.sin(a) + Math.cos(d) * Math.cos(a) * Math.cos(H));
    const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(a) - Math.cos(d) * Math.sin(a) * Math.cos(H));
    return { alt: alt / rad, az: wrap(az / rad) };
  }
  function sun(t) { const n = jd(t) - 2451545, L = wrap(280.46 + .9856474 * n), g = wrap(357.528 + .9856003 * n) * rad, l = L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g), e = 23.439 * rad; return { lon: wrap(l), ra: wrap(Math.atan2(Math.cos(e) * Math.sin(l * rad), Math.cos(l * rad)) / rad), dec: Math.asin(Math.sin(e) * Math.sin(l * rad)) / rad }; }
  /* the point on Earth with the Sun straight overhead, for the day and night side of the globe */
  function subsolar(t) { const s = sun(t), gmst = wrap(280.46061837 + 360.98564736629 * (jd(t) - 2451545)); return { lat: s.dec, lon: ((s.ra - gmst + 540) % 360) - 180 }; }
  function moon(t) {
    const n = jd(t) - 2451545, L = wrap(218.316 + 13.176396 * n), M = wrap(134.963 + 13.064993 * n) * rad, F = wrap(93.272 + 13.22935 * n) * rad, Dm = wrap(297.85 + 12.190749 * n) * rad, Ms = wrap(357.528 + .9856003 * n) * rad;
    const l = L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * Dm - M) + .658 * Math.sin(2 * Dm) - .186 * Math.sin(Ms), b = 5.128 * Math.sin(F), e = 23.439 * rad, lr = l * rad, br = b * rad;
    const ra = wrap(Math.atan2(Math.sin(lr) * Math.cos(e) - Math.tan(br) * Math.sin(e), Math.cos(lr)) / rad), dec = Math.asin(Math.sin(br) * Math.cos(e) + Math.cos(br) * Math.sin(e) * Math.sin(lr)) / rad;
    const el = wrap(l - sun(t).lon), lit = (1 - Math.cos(el * rad)) / 2;
    const q = [[0, "New moon"], [90, "First quarter"], [180, "Full moon"], [270, "Last quarter"], [360, "New moon"]].find(x => Math.abs(el - x[0]) < 7), nm = q ? q[1] : el < 90 ? "Waxing crescent" : el < 180 ? "Waxing gibbous" : el < 270 ? "Waning gibbous" : "Waning crescent";
    return { ra, dec, el, lit, name: nm };
  }
  const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  const compass = az => COMPASS[Math.round(az / 45) % 8];
  function sunTimes(lat, lon, t) {                 // next rise and set, scanned in 4 min steps
    let rise = null, set = null, p = null; const f = x => { const s = sun(x); return altaz(s.ra, s.dec, lat, lon, x).alt + .833; };
    for (let i = 0; i <= 390 && !(rise && set); i++) { const x = t + i * 24e4, v = f(x); if (p != null) { if (p < 0 && v >= 0 && !rise) rise = x; if (p >= 0 && v < 0 && !set) set = x; } p = v; } return { rise, set };
  }

  /* ---------- places ---------- */
  let cityList = null, lead = null;
  function cities() {
    if (cityList) return cityList; const D = root.CITIES || { z: [], land: {}, c: "", lead: {} };
    cityList = D.c ? D.c.split(";").map(r => { const p = r.split("|"); return { name: p[0], cc: p[1], land: D.land[p[1]] || p[1], lat: +p[2], lon: +p[3], tz: D.z[+p[4]] }; }) : [];
    lead = {}; for (const c of cityList) if (!lead[c.tz]) lead[c.tz] = c; for (const z in D.lead) lead[z] = cityList.find(c => c.name === D.lead[z]) || lead[z]; return cityList;
  }
  const landName = cc => ((root.CITIES || {}).land || {})[cc] || cc || "";
  const OLD = { "Asia/Saigon": "Asia/Ho_Chi_Minh", "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu", "Asia/Rangoon": "Asia/Yangon", "Europe/Kiev": "Europe/Kyiv" };
  const near = (lat, lon) => cities().reduce((b, c) => { const d = Math.pow(c.lat - lat, 2) + Math.pow((c.lon - lon) * Math.cos(lat * rad), 2); return !b || d < b.d ? { d, c } : b; }, null).c;
  /* your own pick counts only in the time zone you picked it in, so flying home puts you back home */
  function place(tz = zone()) {
    const K = root.Core, home = K.home, o = K.city, ok = c => c && Number.isFinite(c.lat) && Number.isFinite(c.lon); cities(); const z = OLD[tz] || tz, away = !!home && z !== (OLD[home.tz] || home.tz);
    const own = ok(o) && (o.tz === tz || o.tz === z) ? o : null, base = own || (!away && ok(home) ? home : null) || lead[z] || { name: z.split("/").pop().replace(/_/g, " "), lat: null, lon: null, cc: "" };
    const cc = base.cc || (ok(base) ? near(base.lat, base.lon).cc : ""); return { name: base.name, cc, land: landName(cc), lat: base.lat, lon: base.lon, tz, own: !!own, away };
  }
  const km = (a, b) => { const p = (b.lat - a.lat) * rad / 2, q = (b.lon - a.lon) * rad / 2, s = Math.sin(p) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(q) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); };

  /* what an iPhone widget puts behind its link: #w-<date>-<daily mask>[-temp-code-hi-lo-rain][~d.<daily id>][~t.<task id>][~g.<glasses of water>] */
  const MASK = ["wake", "move", "read", "noscroll", "outreach", "sleep"];
  function readHand(hash) {
    let s = hash || ""; try { s = decodeURIComponent(s); } catch (e) { }
    const m = /^#?w-(\d{8})-(\d+)(?:-(\d+)-(\d+)-(\d+)-(\d+)-(\d+))?((?:~[dtg]\.[\w-]+)*)$/.exec(s); if (!m) return null;
    const iso = m[1].slice(0, 4) + "-" + m[1].slice(4, 6) + "-" + m[1].slice(6), ids = k => (m[8] || "").split("~").filter(x => x.startsWith(k + ".")).map(x => x.slice(2)).slice(0, 12);
    return { iso, d: [...new Set([...ids("d"), ...MASK.filter((_, i) => +m[2] >> i & 1)])], t: ids("t"), water: clamp(+ids("g")[0] || 0, 0, 20), wx: m[3] ? { t: +m[3] - 60, code: +m[4], hi: +m[5] - 60, lo: +m[6] - 60, rain: +m[7] } : null };
  }
  const WX = c => c === 0 ? ["Clear", "sun"] : c <= 2 ? ["Part cloud", "partly"] : c === 3 ? ["Cloudy", "cloud"] : c <= 48 ? ["Fog", "fog"] : c <= 57 ? ["Drizzle", "rain"] : c <= 67 ? ["Rain", "rain"] : c <= 77 ? ["Snow", "snow"] : c <= 82 ? ["Showers", "rain"] : c <= 86 ? ["Snow showers", "snow"] : ["Thunder", "storm"];

  root.Core = { clamp, fmtN, zone, isoIn, today, minutes, addDays, diff, weekday, monday, isoWeek, isIso, seed, RANKS, DIV, STEP, CUM, level, rankAt, mass, suns, width, swallow, TIER, TIERS, AREA, tierOf, MUST_BONUS, COMBO_MS, comboX, chance, XP, LIT, TYPES, typeOf, barFor, barOf, entries, dayXP, totals, streak, comeback, GRADES, grade, wallet, nextUp, APP, appOf, careerWeek, BOX, answer, CONF, AGAIN, topicDue, pickTopic, studyPlan, budget, moodLink, recap, TON, altaz, sun, subsolar, moon, compass, sunTimes, cities, landName, place, near, km, readHand, WX, home: null, city: null };
})(typeof window === "undefined" ? globalThis : window);

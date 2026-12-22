/* game.js: what the facts mean. Reads the stored rows, works out today, and hands out XP. Screens ask this file, they never do the sums. */
(function () {
  "use strict";
  const C = window.Core, P = window.Packs, K = window.Store, S = K.S, U = window.UI, { Stage, Fx, Sound, haptic, count, store, calm } = window.FX, { Say, plural, nice } = U, APP = window.APP || {};
  const A = window.App = { ready: false, tab: "now", M: {}, screens: {} };          // screens and big moments hang themselves on here
  let memoX = null, hold = 0;
  const T = () => C.today(), dayOf = iso => S.days.find(d => d.id === iso), day = () => dayOf(T()) || { id: T() };
  const byDay = () => memoX && memoX.by || (X(), memoX.by), venture = id => S.ventures.find(v => v.id === id);
  const put = K.put, putPlayer = p => K.one("player", p), putMetrics = p => K.one("metrics", p);
  const hash = s => { let x = 7; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x.toString(36); };
  const errText = e => { const c = e && e.code; return c === "quota_exceeded" ? "Storage is full. Back up, then delete some photos" : c === "invalid_argument" || c === "not_granted" ? "This view can't save" : c === "revoked" ? "Lost access. Reopen the page" : c === "none" ? APP.local ? "This device isn't letting the app save" : "Open this in Claude to save" : "That didn't save. Try again"; };

  /* ================= who this is for ================= */
  const DEF = { name: "", goal: "", goalDate: null, types: ["work", "build", "travel", "off"], packs: { travel: true, career: true, study: true, clients: false }, water: { goal: 8 }, steps: { goal: 8000 } };
  function profile() {
    if (memoX && memoX.p) return memoX.p; const p = S.player && S.player.profile, o = { ...DEF, ...(p || {}) };
    if (!p && S.player) o.packs = { travel: true, career: S.opps.length > 0 || !S.metrics, study: true, clients: !!S.metrics || S.leads.length > 0 };   // someone from before profiles existed
    o.packs = { ...DEF.packs, ...o.packs }; if (memoX) memoX.p = o; return o;
  }
  const setProfile = patch => putPlayer({ profile: patch }), has = k => !!profile().packs[k];
  const fresh = () => !(S.player && (S.player.profile || S.player.created)) && !S.days.length && !S.tasks.length;
  const area = t => C.AREA[t.area] ? t.area : (profile().areas || {})[t.venture] || (/\b(gym|run|sleep|doctor|dentist|train|swim|walk|food|eat)\b/i.test(t.text || "") ? "body" : /\b(appl|cv|interview|course|exam|maths|study|job)/i.test(t.text || "") ? "career" : /[£$€]|\b(client|invoice|sell|website|outreach)\b/i.test(t.text || "") ? "money" : "mind");

  /* ================= today ================= */
  function guess() { const p = profile(); if (C.place().away && has("travel")) return "travel"; const wd = C.weekday(T()), old = [...S.days].filter(d => d.mode && d.mode !== "travel" && C.diff(d.id, T()) > 0 && C.diff(d.id, T()) < 29 && C.weekday(d.id) === wd).sort((a, b) => b.id.localeCompare(a.id))[0]; const t = old ? old.mode : wd > 4 ? "off" : "build"; return p.types.includes(t) ? t : p.types[0]; }
  const typeNow = () => day().mode || guess();
  const back = () => memoX && "back" in memoX ? memoX.back : (X(), memoX.back = C.comeback(byDay(), T()));
  const bar = () => day().bar || C.barFor(typeNow(), back());
  const custom = () => profile().custom || {};
  const habit = id => { const c = custom()[id]; if (c && !c.gone) return { id, short: c.label, icon: "star", area: "mind", at: [540, 1290], tiny: "Do the first two minutes", d: "", ...P.habit(id), ...c }; return P.habit(id) || (S.player && (S.player.dailies || []).map(d => ({ short: d.label, at: [540, 1290], tiny: "Do the first two minutes", d: "", ...d })).find(d => d.id === id)) || null; };
  const habitIds = type => { const l = (profile().habits || {})[type]; return Array.isArray(l) && l.length ? l : P.DAYS[type] || P.DAYS.build; };
  const habits = (d = day(), type) => habitIds(type || d.mode || (d.id === T() ? typeNow() : "build")).map(habit).filter(Boolean).map(h => ({ ...h, done: !!((d.habits || {})[h.id]) }));
  const everyHabit = () => { const ids = new Set(profile().types.flatMap(habitIds)); return [...ids].map(habit).filter(Boolean); };
  const allOf = () => { const o = {}; P.HABITS.forEach(h => o[h.id] = h); Object.keys(custom()).forEach(k => { const h = habit(k); if (h) o[k] = h; }); return Object.values(o); };
  function setType(id) {
    const d = day(); if (d.mode === id) return; const b = back(), dx = C.dayXP(d); put("days", T(), { mode: id, ...(d.bar || dx ? { bar: C.barFor(id, b) } : {}) }); haptic(); const hs = habits();
    if (hs.length && hs.every(h => h.done) && !(d.xp && d.xp.h_all)) bank({ h_all: earn("mind", C.XP.full, "Every habit done", { chain: false }) });
  }

  /* ================= XP ================= */
  function X() { if (!memoX) memoX = {}; if (!memoX.t) { memoX.t = C.totals(S.days, S.player && S.player.legacy && S.player.legacy.xp); memoX.by = Object.fromEntries(S.days.map(d => [d.id, d])); } return memoX.t; }
  const clear = () => memoX = null, level = () => C.level(X().all), dx = () => C.dayXP(day());
  const season = () => { const s = profile().season; if (s && C.isIso(s.from) && C.isIso(s.to)) return s; const f = first(), g = profile().goalDate; return { from: f, to: C.isIso(g) && C.diff(T(), g) > 6 && C.diff(f, g) <= 366 ? g : C.addDays(f, 100) }; };
  const first = () => { const l = S.days.filter(d => C.dayXP(d)).map(d => d.id).sort(); return S.player && C.isIso(S.player.created) ? S.player.created : l[0] || T(); };
  const streak = () => { X(); return memoX.s || (memoX.s = C.streak(byDay(), first(), T())); };
  function earn(a, base, label, o = {}) {
    const now = Date.now(), c = store.get("combo", { n: 0, at: 0 }), n = o.chain === false ? 0 : now - c.at < C.COMBO_MS ? c.n + 1 : 1; if (n) store.set("combo", { n, at: now });
    const ev = o.luck ? C.chance(Math.random()) : null, e = { a, v: Math.max(1, Math.round(base * (n ? C.comboX(n) : 1) * (ev ? ev.x : 1))), t: now, n: String(label).slice(0, 70) };
    if (ev) e.x = ev.id; if (n > 1) e.c = n; if (o.luck && Math.random() < .03) e.s = 1; return e;
  }
  /* everything that happens in a day lands in one place, along with what that day needed */
  const bank = (xp, patch = {}) => { const d = day(), b = back(); return put("days", T(), { ...(d.mode ? {} : { mode: typeNow() }), ...(d.bar ? {} : { bar: bar() }), ...(b && !d.back ? { back: b.day } : {}), ...patch, tz: C.zone(), xp: { ...(patch.xp || {}), ...xp } }); };
  const key = k => ((day().xp || {})[k] || {}).v > 0, keyDay = k => S.days.find(d => d.xp && d.xp[k] && d.xp[k].v > 0);
  function unbank(k) { const d = keyDay(k); if (d) put("days", d.id, { xp: { [k]: null } }); }

  /* one act can finish several things. o: {items: [{k, a, v, n, luck, chain}], tick: [habit ids], patch, also(), card, thrown, big, quiet} */
  function award(o) {
    const run = () => {
      const xp = {}, hs = {}, d = day(); let top = null; const give = (k, e) => { xp[k] = e; if (!top || e.v > top.v) top = e; };
      for (const it of o.items || []) { if (key(it.k) || (it.once && keyDay(it.k))) continue; give(it.k, earn(it.a, it.v, it.n, { luck: it.luck, chain: it.chain })); }
      const today = habits(); for (const id of o.tick || []) { const h = today.find(x => x.id === id && !x.done); if (h) { give("h_" + id, earn(h.area, C.XP.daily, h.label, { chain: false })); hs[id] = true; } }
      const full = Object.keys(hs).length && today.every(h => h.done || hs[h.id]) && !key("h_all"); if (full) give("h_all", earn("mind", C.XP.full, "Every habit done", { chain: false }));
      if (o.also) o.also(); if (Object.keys(xp).length || o.patch) bank(xp, { ...(o.patch || {}), ...(Object.keys(hs).length ? { habits: hs } : {}) });
      const v = Object.values(xp).reduce((s, e) => s + e.v, 0); if (full) setTimeout(() => Say.say(`Every habit done, +${C.XP.full}`, "moon", 2600), 900); return { ...(top || {}), v, c: top ? top.c : 1, name: o.say };
    };
    return o.card ? swallow(o.card, o.thrown, run) : quick(run, o);
  }
  /* after something has fallen in: light, sound, numbers, level */
  function land(before, e, o = {}) {
    clear(); if (!e || !e.v) { if (e && e.name) Say.say(e.name, "check"); A.dirty(); return; }
    const after = X().all, H = Stage.hole(), a = C.level(before), b = C.level(after), big = Math.min(1.7, .45 + e.v / 130), ev = e.x === "sling" ? "Slingshot" : e.x === "burst" ? "Gamma-ray burst" : null, now = dx(), lit = bar();
    Stage.boom(o.small ? big * .5 : big); if (!o.small) { Fx.wave(Math.min(1.5, .6 + e.v / 200)); Fx.burst(H.x, H.y, 26, "#fff", 340); }
    Sound.land((e.c || 1) - 1); haptic(); if (H.y > -20 && H.y < innerHeight) Fx.gain("+" + C.fmtN(e.v), H.x, Math.max(70, H.y - H.R * 1.9));
    Say.say(ev ? `${ev}! ${e.x === "sling" ? "Double" : "Triple"} XP, +${e.v}` : e.name ? `${e.name}, +${e.v} XP` : e.c > 1 ? `Chain of ${e.c}, +${e.v} XP` : `+${e.v} XP. You swallowed ${C.suns(C.mass(after) - C.mass(before))} suns`, ev ? "star" : "now", ev ? 2600 : 2000);
    if (e.s) setTimeout(() => Say.say("Found a streak shield", "shield"), 500);
    const best = Math.max(0, ...S.days.filter(d => d.id !== T()).map(C.dayXP)); if (best >= C.LIT && now > best && now - e.v <= best) setTimeout(() => Say.say(`Best day yet: ${C.fmtN(now)} XP`, "trophy", 2800), 1500);
    if (b.rank > a.rank) setTimeout(() => A.M.rankUp(b), 1100); else if (now >= lit && now - e.v < lit) setTimeout(() => A.M.lit(), 950); else if (b.n > a.n) setTimeout(() => { Sound.level(); Stage.boom(1.7); Fx.wave(1.6); Say.say(`Level ${b.n}. ${C.fmtN(b.left)} XP to the next`, "progress", 2600); }, 900);
    setTimeout(() => A.checkPlates && A.checkPlates(), 1600);
  }
  async function swallow(card, thrown, commit, o = {}) { const before = X().all; hold++; let e; if (card._svg) await U.shut(card); const fly = Fx.swallow(card, thrown || {}); e = commit(); await fly; hold--; land(before, e, o); A.dirty(); }
  function quick(commit, o = {}) { const before = X().all; hold++; const e = commit(); hold--; land(before, e, { small: !o.big }); A.dirty(); return Promise.resolve(); }

  function toggleHabit(h, src, o = {}) {
    const d = day(), on = !((d.habits || {})[h.id]); haptic(); if (!on) { put("days", T(), { habits: { [h.id]: false }, xp: { ["h_" + h.id]: null, h_all: null } }); Say.say(`${h.short} is open again`, "x"); return; }
    if (src && !Stage.slow) { const r = src.getBoundingClientRect(); Fx.burst(r.left + r.width / 2, r.top + 28, 14, getComputedStyle(document.documentElement).getPropertyValue("--" + h.area).trim(), 170); }
    Sound.moon(); award({ tick: [h.id], say: o.say || h.short });
  }

  /* ================= quests ================= */
  const cuts = new Map(), split = t => { let r = cuts.get(t); if (!r) { if (cuts.size > 600) cuts.clear(); cuts.set(t, r = cut2(t)); } return r; };
  function cut2(t) {                                // a long note becomes a title and a detail line
    t = String(t || "").replace(/\s+/g, " ").trim(); if (t.length <= 58) return [t, ""];
    const cut = [], add = (i, w) => { if (i >= 14 && i <= 84) cut.push([i, w]); }; let m, r = / \(|\. (?=[A-Z])|: |, then |; /g; while ((m = r.exec(t))) add(m.index, m[0]); if (!cut.length) { const i = t.length > 100 ? t.indexOf(", ", 30) : -1; if (i < 0 || i > 96) return [t, ""]; cut.push([i, ", "]); }
    const best = cut.find(c => c[1] === " (" || c[1] === ". ") || cut.filter(c => c[1] !== ": " || c[0] > 24)[0] || cut[0]; let a = t.slice(0, best[0]), d = t.slice(best[0] + best[1].length); if (best[1] === " (") { const i = d.indexOf(")"); if (i >= 0) d = d.slice(0, i) + d.slice(i + 1).replace(/^[:.,;]?\s*/, x => d.length > i + 2 ? ". " : ""); }
    d = d.replace(/\.? ?— ?/g, ", ").replace(/^./, c => c.toUpperCase()).replace(/\. ([a-z])/g, (x, c) => ". " + c.toUpperCase()); return [a, d.trim()];
  }
  const top2 = () => S.ventures.filter(v => (v.priority || 9) <= 2).map(v => v.id);
  function model(t, must) {
    const task = t.taskId ? S.tasks.find(x => x.id === t.taskId) : t.id ? t : null, src = task ? { ...task, text: t.text || task.text } : t, [main, detail] = split(src.text), v = venture(src.venture), tier = C.tierOf(task || src, top2()), a = area(task || src);
    return { key: task ? "t_" + task.id : "m_" + hash(src.text || ""), task, text: src.text, main, detail, venture: v ? v.name : C.AREA[a] || "Life", vid: src.venture, tier, area: a, must: !!must, done: !!t.done || !!(must && task && task.done), stuck: task ? stuck(task) : 0, xp: Math.round(C.TIER[tier] * (must ? C.MUST_BONUS : 1)) };
  }
  /* how many days a quest has sat in the three without moving */
  function stuck(t) { X(); const m = memoX.st || (memoX.st = S.days.reduce((o, d) => { if (d.id < T()) for (const x of d.top3 || []) if (x.taskId && !x.done) o[x.taskId] = (o[x.taskId] || 0) + 1; return o; }, {})); const since = t.shrunk && C.isIso(t.shrunk) ? C.diff(t.shrunk, T()) : 999; return Math.min(m[t.id] || 0, since); }
  function picks(n = 3) {                           // our own choice: strong ones first, what hasn't moved for weeks steps back, and one quick win
    const pri = Object.fromEntries(S.ventures.map(v => [v.id, v.priority || 9])), l = S.tasks.filter(t => !t.done && !(t.later && t.later > T())).map(t => { const o = model(t), s = C.TIERS.indexOf(o.tier); return { t, o, s: (3 - s) * 10 - Math.min(9, pri[t.venture] || 6) - Math.min(26, o.stuck) + (C.seed(t.id + T()) % 50) / 10 }; }).sort((a, b) => b.s - a.s);
    const out = l.slice(0, n); if (n === 3 && out.length === 3 && !out.some(x => "BC".includes(x.o.tier))) { const q = l.slice(3).find(x => "BC".includes(x.o.tier)); if (q) out[2] = q; } return out.map(x => ({ text: x.t.text, taskId: x.t.id, done: false, venture: x.t.venture || "" }));
  }
  function musts() {
    const d = day(); if (Array.isArray(d.top3) && d.top3.length) { const stale = !d.picked && !d.top3.some(x => x.done) && d.top3.every(x => { const t = x.taskId && S.tasks.find(y => y.id === x.taskId); return t && (t.done || stuck(t) > 9); }); if (!stale) return { items: d.top3, stored: true }; }
    const b = back(), y = dayOf(C.addDays(T(), -1)), carry = y && y.picked ? (y.top3 || []).filter(x => !x.done && x.taskId && S.tasks.some(t => t.id === x.taskId && !t.done && stuck(t) < 5)) : [], own = picks(b && b.day === 1 ? 1 : 3).filter(x => !carry.some(c => c.taskId === x.taskId));
    return { stored: false, items: [...carry.map(x => ({ ...x, done: false })), ...own].slice(0, b && b.day === 1 ? 1 : 3) };
  }
  const setMusts = l => put("days", T(), { top3: l.slice(0, 3), picked: true });
  const openQuests = () => { const m = new Set(musts().items.map(x => x.taskId).filter(Boolean)); return S.tasks.filter(t => !t.done).map(t => model(t, m.has(t.id))); };
  const mustI = (m, o) => m.items.findIndex(x => o.task ? x.taskId === o.task.id : "m_" + hash(x.text || "") === o.key);
  function clearQuest(o, card, thrown) {
    if (o.done || (card && card._gone)) return; if (card) card._gone = true; haptic(); const m = musts(), i = mustI(m, o), patch = {}; if (i >= 0) { patch.top3 = m.items.map((x, j) => j === i ? { ...x, done: true } : { ...x }); patch.picked = true; }
    const job = o.vid === "apprenticeship" || /\b(cv|application|interview)\b/i.test(o.text || "");
    award({ items: [{ k: o.key, a: o.area, v: o.xp, n: o.main, luck: true }], tick: job ? ["career"] : [], patch, card, thrown, big: true, also: () => { if (o.task) put("tasks", o.task.id, { done: true, doneAt: T() }); } }).then(() => { if (card) card._gone = false; if (i >= 0 && patch.top3.length > 1 && patch.top3.every(x => x.done)) setTimeout(() => Say.say("Everything you picked for today is done", "star", 2600), 1800); });
  }
  function undoQuest(o) { const m = musts(), i = mustI(m, o); if (i >= 0 && m.stored) put("days", T(), { top3: m.items.map((x, j) => j === i ? { ...x, done: false } : { ...x }) }); if (o.task) put("tasks", o.task.id, { done: false }); unbank(o.key); Say.say("Put back", "check"); haptic(); }
  function promote(o) { const m = musts().items.filter(x => x.taskId !== o.task.id), done = m.filter(x => x.done), open = m.filter(x => !x.done); setMusts([...done, { text: o.text, taskId: o.task.id, done: false, venture: o.vid || "" }, ...open]); Say.say("In today's three", "check"); }
  function removeRow(col, id, msg) { const row = S[col].find(x => x.id === id); K.remove(col, id); if (!row) return; const { id: _, ...data } = row; Say.undo(msg || "Deleted", () => put(col, id, data)); }

  /* ================= applications and the week ================= */
  const apps = () => S.opps.map(o => C.appOf(o, S.bosses.find(b => b.id === o.id), T())).sort((a, b) => (a.n ?? 900) - (b.n ?? 900) || String(a.o.employer || "").localeCompare(b.o.employer || ""));
  const HITS = ["Read it", "CV", "Answers", "Sent"];
  function hit(b, i, btn) {
    const s = b.hits.slice(), id = b.id; haptic(); if (s[i]) { s[i] = false; put("bosses", id, { s }); unbank(`o_${id}_${i}`); return; } s[i] = true; if (btn) { const r = btn.getBoundingClientRect(); Fx.burst(r.left + r.width / 2, r.top + 10, 22, "#82b2ff", 240); }
    award({ items: [{ k: `o_${id}_${i}`, a: "career", v: C.XP.boss[i], n: `${HITS[i]}: ${b.o.employer || b.o.title}`, luck: i === 3, once: true }], tick: ["career"], big: i === 3, say: i === 3 ? "Application sent" : HITS[i], also: () => put("bosses", id, { s, ...(s.every(Boolean) ? { beaten: T() } : {}) }) });
    if (i === 3) setTimeout(() => { Sound.level(); Stage.boom(1.7); Fx.wave(1.6); }, 1100);
  }
  const week = () => C.isoWeek(T()), field = () => P.FIELD[profile().field] || null;
  function prep(wk = week()) {                      // one small thing a week, different every time, yours to swap
    const row = S.prep.find(p => p.id === wk), n = C.seed("prep" + wk.slice(0, 4)) % P.PREP.length + +wk.slice(6), i = row && row.n != null ? row.n : n % P.PREP.length, [kind, t, d] = P.PREP[i], f = field(), topic = kind === "skill" && /Explain one idea/.test(t) && f ? f.l[C.seed(wk) % f.l.length] : null;
    return { id: wk, n: i, kind, t: topic ? `Explain ${topic}` : t, d: topic ? "Out loud or on paper, as if to a friend. Two minutes, no jargon." : d, text: row ? row.text || "" : "", done: row ? row.done || null : null, row };
  }
  const career = () => C.careerWeek(T(), S.days, S.prep);

  /* ================= the small daily things ================= */
  function side(iso = T()) {                        // the same quest all day, a new one tomorrow
    const d = dayOf(iso) || {}, s = d.side || {}, away = C.place().away, pool = P.SIDE.map((q, i) => i).filter(i => away || P.SIDE[i].home), seen = new Set(S.days.filter(x => x.side && x.id < iso && C.diff(x.id, iso) < 21).map(x => +x.side.id)), free = pool.filter(i => !seen.has(i)), l = free.length ? free : pool, i = s.id != null && P.SIDE[+s.id] ? +s.id : l[C.seed("side" + iso) % l.length], q = P.SIDE[i]; return { ...q, id: i, done: !!s.done };
  }
  function swapSide() { const s = side(), away = C.place().away, pool = P.SIDE.map((q, i) => i).filter(i => i !== s.id && (away || P.SIDE[i].home)); put("days", T(), { side: { id: pool[Math.floor(Math.random() * pool.length)], done: false } }); haptic(); }
  function doSide(card, thrown) { const s = side(); if (s.done) { put("days", T(), { side: { id: s.id, done: false } }); unbank("side"); return; } award({ items: [{ k: "side", a: "mind", v: C.XP.side, n: s.t, chain: false }], tick: [/explore|people|food|notice/.test(s.k) ? "explore" : s.k === "move" ? "move" : s.k === "learn" ? "learn" : "", /people|kind/.test(s.k) ? "people" : ""].filter(Boolean), patch: { side: { id: s.id, done: true } }, say: "Side quest done", card, thrown }); }
  const water = (d = day()) => ({ have: d.water || 0, need: (profile().water || {}).goal || 8 });
  function drink(n = 1) { const w = water(), have = C.clamp(w.have + n, 0, 30); if (have === w.have) return; haptic(); if (n > 0) Sound.tick(); if (have >= w.need && w.have < w.need) award({ items: [{ k: "water", a: "body", v: C.XP.water, n: "Water for the day", chain: false }], patch: { water: have }, say: "That's your water done" }); else put("days", T(), { water: have }); }
  const saveSleep = (hrs, q) => { const first1 = !key("sleep"); if (first1) award({ items: [{ k: "sleep", a: "body", v: C.XP.sleep, n: "Logged sleep", chain: false }], patch: { sleep: { h: hrs, q } }, say: "Sleep logged" }); else { put("days", T(), { sleep: { h: hrs, q } }); Say.say("Sleep updated", "check"); } };
  function saveSteps(n) { const g = (profile().steps || {}).goal || 8000, was = day().steps || 0; if (n >= g && !key("steps")) award({ items: [{ k: "steps", a: "body", v: C.XP.steps, n: `${C.fmtN(n)} steps`, chain: false }], tick: ["move"], patch: { steps: n }, say: "Step goal reached" }); else { put("days", T(), { steps: n }); if (n !== was) Say.say(n >= g ? "Steps updated" : `${C.fmtN(g - n)} to your goal`, "walk"); } }
  const people = () => S.people.map(p => { const last = C.isIso(p.last) ? p.last : null, every = +p.every || 7, late = last ? C.diff(last, T()) - every : 0, tz = p.tz || (profile().home || {}).tz || C.zone(); let m = 720; try { m = C.minutes(new Date(), tz); } catch (e) { } return { ...p, late, due: late >= 0, ok: m >= 480 && m < 1320, there: m, far: tz !== C.zone() }; }).sort((a, b) => b.late - a.late);
  function called(p) { award({ items: [{ k: "call_" + p.id, a: "mind", v: C.XP.call, n: "Called " + p.name, chain: false }], tick: ["people"], say: `Called ${p.name}`, also: () => put("people", p.id, { last: T() }) }); }

  /* ================= study ================= */
  const pack = () => { const e = profile().exam; return e && e.pack && P.STUDY[e.pack] ? e.pack : "maths"; };
  const doc = id => S.study.find(x => x.id === id) || {};
  function topics() { const st = doc("topics").t || {}, own = Object.entries(doc("own").topics || {}).filter(([, t]) => t && t.name).map(([id, t]) => ({ id, u: "M", name: t.name, w: .3 })), base = pack() === "own" ? [] : P.STUDY[pack()].topics; return [...base, ...own].map(t => ({ ...t, conf: (st[t.id] || {}).conf || 0, last: (st[t.id] || {}).last || null, mins: (st[t.id] || {}).mins || 0 })); }
  const setTopic = (id, patch) => put("study", "topics", { t: { [id]: patch } });
  const cardsAll = () => { const own = Object.entries(doc("own").cards || {}).filter(([, c]) => c && c.q).map(([id, c]) => ({ id, topic: c.topic || "My cards", q: c.q, a: c.a, own: true })); return [...(pack() === "own" ? [] : P.CARDS), ...own]; };
  function deck(topic) {                            // due ones first, then up to eight new ones a day, following the topics you've started
    const st = doc("cards").c || {}, t = T(), all = cardsAll().filter(c => !topic || c.topic === topic), due = all.filter(c => st[c.id] && st[c.id].due <= t).sort((a, b) => st[a.id].due.localeCompare(st[b.id].due)), newToday = Object.values(st).filter(c => c && c.first === t).length;
    const order = new Map(topics().map((x, i) => [x.name, (x.conf ? 0 : 100) + i])), fresh2 = all.filter(c => !st[c.id]).sort((a, b) => (a.own ? -1 : 0) - (b.own ? -1 : 0) || (order.get(a.topic) ?? 99) - (order.get(b.topic) ?? 99)).slice(0, topic ? 12 : Math.max(0, 8 - newToday)); return { due, fresh: fresh2, list: [...due, ...fresh2], known: Object.values(st).filter(c => c && c.box >= 4).length, seen: Object.keys(st).length, all: all.length, st };
  }
  function answer(c, g) {
    const st = doc("cards").c || {}, was = st[c.id], n = C.answer(was, g, T()); if (!was) n.first = T(); put("study", "cards", { c: { [c.id]: n } });
    const e = (day().xp || {}).cards, v = Math.min(C.XP.cardCap, (e ? e.v : 0) + C.XP.card), cnt = (day().cards || 0) + 1; bank(v > (e ? e.v : 0) ? { cards: { a: "mind", v, t: Date.now(), n: plural(cnt, "flashcard") } } : {}, { cards: cnt }); return n;
  }

  /* ================= countdowns, quotes, nearly there ================= */
  const countdowns = () => { const t = T(), g = profile(), l = S.dates.filter(x => C.isIso(x.date) && C.diff(t, x.date) >= 0).map(x => ({ ...x })); if (g.goal && C.isIso(g.goalDate) && C.diff(t, g.goalDate) >= 0) l.push({ id: "goal", label: g.goal, date: g.goalDate, goal: true }); return l.sort((a, b) => a.date.localeCompare(b.date)); };
  function deadline() {                             // the nearest thing with a date on it
    const l = countdowns().map(x => ({ n: C.diff(T(), x.date), t: x.label, kind: "date", x })), a = apps().filter(b => b.live && !b.sent && b.n != null).map(b => ({ n: b.n, t: `${b.o.employer || b.o.title} closes`, kind: "app", x: b })); return [...l, ...a].sort((p, q) => p.n - q.n);
  }
  const quote = (k = T()) => P.QUOTES[Math.floor(Date.parse(k + "T12:00:00Z") / 864e5) % P.QUOTES.length];
  function wins() {                                 // every finish line in reach, nearest first
    const l = [], add = (id, label, have, need, left, go) => { if (need > 0 && have < need) l.push({ id, label, left, f: C.clamp(have / need, 0, 1), go }); }, d = day(), hs = habits(), m = musts().items, lv = level(), best = Math.max(0, ...S.days.filter(x => x.id !== T()).map(C.dayXP)), x = dx(), w = water(), st = streak(), bk = back();
    add("day", bk ? "Day lit, the gentle version" : "Day lit", x, bar(), `${bar() - x} XP to go`); const hd = hs.filter(h => h.done).length; add("habits", "Every habit", hd, hs.length, `${plural(hs.length - hd, "habit")} to go`);
    if (m.length > 1) { const md = m.filter(q => q.done).length; add("musts", "Today's three", md, m.length, `${m.length - md} to go`); } add("level", `Level ${lv.n + 1}`, lv.into, lv.need, `${C.fmtN(lv.left)} XP to go`); if (w.have) add("water", "Water", w.have, w.need, plural(w.need - w.have, "glass", "glasses") + " to go");
    if (best >= C.LIT) add("best", "Your best day", x, best + 1, `${C.fmtN(best + 1 - x)} XP to beat it`); if (st.run % 7) add("shield", "Next streak shield", st.run % 7, 7, plural(7 - st.run % 7, "day") + " to go");
    const r = S.rewards.filter(q => +q.cost > 0).map(q => ({ q, w: C.wallet(S.days, S.rewards).left })).filter(q => q.w < q.q.cost).sort((a, b) => b.w / b.q.cost - a.w / a.q.cost)[0]; if (r) add("reward", r.q.name, r.w, r.q.cost, `${C.fmtN(r.q.cost - r.w)} stardust to go`);
    S.challenges.filter(c => !c.over && c.start).forEach(c => { const k = challenge(c); if (k.n < 7) add("ch_" + c.id, c.name, k.n, 7, plural(7 - k.n, "day") + " to go"); }); return l.sort((a, b) => b.f - a.f);
  }
  /* seven day challenges tick themselves where they can */
  function challenge(c) {
    const pk = P.CHALLENGES.find(x => x.id === c.pack) || { rule: null, icon: "flag", area: "mind" }, days = Array.from({ length: 7 }, (_, i) => C.addDays(c.start, i)), g = profile(), ok = iso => { const d = dayOf(iso) || {}, r = pk.rule; if (!r) return !!(c.done || {})[iso]; switch (r[0]) { case "habit": return !!(d.habits || {})[r[1]]; case "journal": return S.journal.some(j => j.id === iso && (j.photo || j.text)); case "cards": return (d.cards || 0) >= 10; case "water": return (d.water || 0) >= ((g.water || {}).goal || 8); case "steps": return (d.steps || 0) >= ((g.steps || {}).goal || 8000); case "breathe": return !!(d.xp && d.xp.breathe); case "side": return !!(d.side && d.side.done); } return false; };
    const got = days.map(ok), i = C.diff(c.start, T()); return { ...pk, days, got, n: got.filter(Boolean).length, i, left: 7 - i, miss: got.filter((x, k) => k < i && !x).length, today: i >= 0 && i < 7 ? got[i] : null, manual: !pk.rule };
  }

  /* ================= the one next thing ================= */
  let skips = { d: "", l: [] }; const skipped = id => skips.d === T() && skips.l.includes(id), skip = id => { if (skips.d !== T()) skips = { d: T(), l: [] }; skips.l = skips.l.filter(x => x !== id); skips.l.push(id); };
  const recapDue = () => { const wd = C.weekday(T()), seen = ((S.player || {}).seen || {}).recap, wk = wd === 6 && C.minutes() >= 1020 ? T() : wd < 2 ? C.addDays(C.monday(T()), -1) : null; if (!wk || seen === C.isoWeek(wk)) return null; const mon = C.monday(wk); return S.days.some(d => d.id >= mon && d.id <= C.addDays(mon, 6) && C.dayXP(d)) ? wk : null; };
  function ideas() {
    const d = day(), hs = habits(), m = musts().items.map(x => model(x, true)), ap = has("career") ? apps() : [], pr = has("career") ? prep() : null, s = side(), pl = d.plan && m.find(x => x.key === d.plan.key && !x.done), w = water(), st = has("study") && S.study.some(x => x.id === "cards") ? deck() : null, need = bar();
    const l = C.nextUp({ min: C.minutes(), weekday: C.weekday(T()), xp: dx(), lit: dx() >= need, back: back(), habits: hs, plan: pl ? { key: pl.key, min: +d.plan.min || 0, done: false } : null, musts: m, apps: ap.filter(a => a.live).map(a => ({ id: a.id, days: a.n, sent: a.sent })), prep: pr && { id: pr.id, done: !!pr.done }, side: { id: s.id, done: s.done }, cards: st && !key("cards") ? st.list.length : 0, sleep: d.sleep ? true : false, people: people(), recap: recapDue(), checkin: !!d.mood, water: w.need ? w : null });
    const k = x => x.kind + ":" + x.id, open = l.filter(x => !skipped(k(x))), late = l.filter(x => skipped(k(x))).sort((a, b) => skips.l.indexOf(k(a)) - skips.l.indexOf(k(b))); return [...open, ...late].map(x => ({ ...x, k: k(x) }));
  }

  window.G = { S, T, C, P, day, dayOf, byDay, put, putPlayer, putMetrics, removeRow, hash, errText, profile, setProfile, has, fresh, area, venture, typeNow, setType, back, bar, habit, habits, habitIds, everyHabit, allOf, custom, toggleHabit, X, clear, level, dx, season, streak, first, earn, bank, key, keyDay, unbank, award, land, swallow, quick, holding: () => hold > 0, split, model, stuck, musts, setMusts, openQuests, clearQuest, undoQuest, promote, apps, HITS, hit, week, prep, career, field, side, swapSide, doSide, water, drink, saveSleep, saveSteps, people, called, pack, doc, topics, setTopic, cardsAll, deck, answer, countdowns, deadline, quote, wins, challenge, ideas, skip, recapDue, nice };
  A.dirty = () => { }; 
})();

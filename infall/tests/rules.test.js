/* The rules, tested without a browser: node --test */
"use strict";
const test = require("node:test"), ok = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs"), vm = require("node:vm");
const DIR = process.env.APP_DIR || path.join(__dirname, "..", "www");
for (const f of ["cities.js", "world.js", "core.js", "packs.js"]) { const p = path.join(DIR, f), src = fs.readFileSync(p, "utf8"); const w = globalThis; w.window = w; vm.runInThisContext(src, { filename: p }); }
const C = globalThis.Core, P = globalThis.Packs;

test("a day runs from 4 in the morning, wherever you are", () => {
  ok.equal(C.today(new Date("2026-12-22T20:30:00Z"), "Asia/Bangkok"), "2026-12-22");      // 03:30 on the 23rd still belongs to the 22nd
  ok.equal(C.today(new Date("2026-12-22T21:30:00Z"), "Asia/Bangkok"), "2026-12-23");
  ok.equal(C.minutes(new Date("2026-12-22T18:00:00Z"), "Asia/Bangkok"), 25 * 60);         // 1am reads as 25:00
  ok.equal(C.minutes(new Date("2026-12-22T09:05:00Z"), "Europe/London"), 545);
  ok.equal(C.addDays("2026-12-31", 1), "2027-01-01"); ok.equal(C.diff("2026-12-22", "2027-04-01"), 100);
  ok.equal(C.isoWeek("2026-12-28"), "2026-W53"); ok.equal(C.isoWeek("2027-01-04"), "2027-W01"); ok.equal(C.monday("2026-12-22"), "2026-12-21"); ok.equal(C.weekday("2026-12-22"), 1);
  ok.equal(C.isIso("2027-02-30x"), false); ok.equal(C.isIso(null), false);
});
test("the ladder climbs in a straight line and ends at TON 618", () => {
  ok.equal(C.level(0).n, 1); ok.equal(C.level(0).name, "Gaia BH1"); let was = 0;
  for (let xp = 0; xp < 60000; xp += 37) { const l = C.level(xp); ok.ok(l.pos >= was, "never goes back"); was = l.pos; ok.ok(l.left > 0 && l.frac >= 0 && l.frac < 1); }
  ok.equal(C.level(C.rankAt(8)).name, "TON 618"); ok.equal(C.level(C.rankAt(8) - 1).rank, 7); ok.ok(Math.abs(C.mass(0) - 9.62) < .01); ok.ok(Math.abs(C.mass(C.rankAt(5)) / 4.3e6 - 1) < .01);
  ok.match(C.suns(C.mass(C.rankAt(7))), /billion/);
});
const day = (id, v, more) => ({ id, xp: v ? { t_x: { a: "mind", v, t: "x", n: 1 } } : {}, ...more });
test("streaks forgive: a shield covers a missed day, a travel day needs less", () => {
  const by = {}; ["2026-12-01", "2026-12-02", "2026-12-04"].forEach(d => by[d] = day(d, 120));
  let s = C.streak(by, "2026-12-01", "2026-12-04"); ok.equal(s.run, 3); ok.deepEqual(s.saved, ["2026-12-03"]); ok.equal(s.shields, 1);
  by["2026-12-04"] = day("2026-12-04", 45, { mode: "travel" }); ok.equal(C.streak(by, "2026-12-01", "2026-12-04").run, 3);
  by["2026-12-04"] = day("2026-12-04", 45); s = C.streak(by, "2026-12-01", "2026-12-04"); ok.equal(s.run, 2, "today is still open, not lost");
  const week = {}; for (let i = 0; i < 7; i++) { const d = C.addDays("2026-12-01", i); week[d] = day(d, 100); } ok.equal(C.streak(week, "2026-12-01", "2026-12-07").shields, 3);
  ok.equal(C.barOf({ bar: 25, mode: "work" }), 25);
});
test("comeback mode starts after two empty days and lasts three", () => {
  const by = { "2026-12-01": day("2026-12-01", 100) };
  ok.equal(C.comeback(by, "2026-12-03"), null, "one missed day is nothing");
  ok.deepEqual(C.comeback(by, "2026-12-05"), { day: 1, missed: 3 }); by["2026-12-05"] = day("2026-12-05", 30);
  ok.deepEqual(C.comeback(by, "2026-12-06"), { day: 2, missed: 3 }); by["2026-12-06"] = day("2026-12-06", 60); ok.deepEqual(C.comeback(by, "2026-12-07"), { day: 3, missed: 3 });
  by["2026-12-07"] = day("2026-12-07", 80); ok.equal(C.comeback(by, "2026-12-08"), null);
  ok.equal(C.comeback({}, "2026-12-05"), null, "a brand new user is not coming back");
  ok.deepEqual([1, 2, 3].map(d => C.barFor("work", { day: d })), [25, 50, 75]); ok.equal(C.barFor("travel", { day: 1 }), 10); ok.equal(C.barFor("travel"), 40);
});
const base = { min: 600, weekday: 1, xp: 0, lit: false, back: null, habits: [], plan: null, musts: [], apps: [], prep: null, side: null, cards: 0, sleep: true, people: [], recap: false, checkin: false, water: null };
test("the next step fits the hour", () => {
  const hs = [{ id: "move", at: [420, 720] }, { id: "reflect", at: [1260, 1440] }];
  ok.equal(C.nextUp({ ...base, habits: hs })[0].id, "move"); ok.equal(C.nextUp({ ...base, min: 1300, checkin: true, habits: hs })[0].id, "reflect");
  ok.equal(C.nextUp({ ...base, habits: hs, apps: [{ id: "a", days: 2 }] })[0].kind, "app", "a deadline this close beats everything");
  ok.equal(C.nextUp({ ...base, habits: hs, back: { day: 1, missed: 9 } })[0].kind, "tiny"); ok.equal(C.nextUp({ ...base, xp: 200, lit: true })[0].kind, "rest");
  ok.equal(C.nextUp({ ...base, habits: hs, plan: { key: "t1", min: 600, done: false } })[0].why, "You said now"); ok.ok(!C.nextUp({ ...base, apps: [{ id: "a", days: -3 }] }).some(x => x.kind === "app"), "a passed deadline is never next");
});
test("applications: stages come from what you did, and free text from a sync still reads", () => {
  const a = (o, b) => C.appOf({ id: "x", ...o }, b, "2026-12-22");
  ok.equal(a({ status: "open", deadline: "2027-01-22" }).n, 31); ok.equal(a({ status: "open" }).stage, "found"); ok.equal(a({ status: "open" }, { s: [true] }).stage, "drafting"); ok.equal(a({ status: "open" }, { s: [true, true, true, true] }).stage, "sent");
  ok.equal(a({ status: "open (applied)" }).stage, "sent"); ok.equal(a({ status: "opens Jan 2027" }).soon, true); for (const s of ["closed", "likely closed", "superseded", "needs an employer"]) ok.equal(a({ status: s }).shut, true, s);
  ok.equal(a({ status: "open", deadline: "2026-12-01" }).shut, true); ok.equal(a({ status: "open", deadline: "2026-12-01" }, { s: [1, 1, 1, 1] }).shut, false); ok.equal(a({ status: "open", reply: "interview" }).stage, "reply");
});
test("a week with nothing open is still a win if the prep is done", () => {
  ok.equal(C.careerWeek("2026-12-22", [], []).won, false); ok.equal(C.careerWeek("2026-12-22", [], [{ id: "w", done: "2026-12-22" }]).won, true); ok.equal(C.careerWeek("2026-12-22", [], [{ id: "w", done: "2026-12-14" }]).won, false);
  const w = C.careerWeek("2026-12-22", [{ id: "2026-12-23", xp: { "o_thales-1_3": { a: "career", v: 150 }, "o_thales-1_0": { a: "career", v: 30 } } }], []); ok.equal(w.sent, 1); ok.equal(w.step, 1); ok.equal(w.won, true);
});
test("flashcards come back later each time you know them", () => {
  let c = null; const gaps = []; let d = "2026-12-22"; for (let i = 0; i < 5; i++) { c = C.answer(c, 2, d); gaps.push(C.diff(d, c.due)); d = c.due; } ok.deepEqual(gaps, [1, 3, 7, 16, 35]);
  const again = C.answer(c, 0, d); ok.equal(again.due, d); ok.equal(again.miss, 1); ok.ok(C.diff(d, C.answer(c, 1, d).due) < C.diff(d, C.answer(c, 2, d).due));
});
test("study picks weak and overdue topics first, and paces the rest to the exam", () => {
  const l = [{ id: "a", conf: 4, last: "2026-12-20", w: .25 }, { id: "b", conf: 1, last: "2026-12-10", w: .25 }, { id: "c", conf: 0, w: .25 }]; ok.equal(C.pickTopic(l, "2026-12-22").id, "b"); ok.equal(C.pickTopic([], "2026-12-22"), null);
  const p = C.studyPlan(l, "2026-12-22", "2027-06-01"); ok.equal(p.solid, 1); ok.equal(p.left, 2); ok.ok(p.perWeek > 0 && p.perWeek < 1);
});
test("money: today, what's left, and the day it runs out", () => {
  const s = [{ date: "2026-12-20", home: 30 }, { date: "2026-12-21", home: 50 }, { date: "2026-12-22", home: 10 }], b = C.budget(s, { total: 400, from: "2026-12-20", to: "2026-12-31" }, "2026-12-22");
  ok.equal(b.today, 10); ok.equal(b.left, 310); ok.equal(b.avg, 40); ok.equal(b.lasts, 7); ok.equal(b.short, 2); ok.equal(Math.round(b.perDay), 32); ok.equal(C.budget([], { daily: 25 }, "2026-12-22").leftToday, 25);
});
test("stardust can be spent, XP can't", () => { const d = [day("2026-12-01", 300), day("2026-12-02", 200)]; ok.deepEqual(C.wallet(d, [{ claims: [{ cost: 120 }, { cost: 80 }] }]), { got: 500, spent: 200, left: 300 }); ok.equal(C.wallet(d, []).left, 500); });
test("the recap adds up", () => {
  const by = { "2026-12-21": { id: "2026-12-21", xp: { t_a: { a: "money", v: 80, t: "A", n: 1 }, h_move: { a: "body", v: 15, t: "Move", n: 2 } }, habits: { move: true }, mood: 4, energy: 3, proud: "x" }, "2026-12-22": day("2026-12-22", 120), "2026-12-15": day("2026-12-15", 50) };
  const r = C.recap({ iso: "2026-12-23", byDay: by, habits: [{ id: "move", label: "Move" }], journal: [] }); ok.equal(r.xp, 215); ok.equal(r.last, 50); ok.equal(r.lit, 1); ok.equal(r.best.iso, "2026-12-22"); ok.equal(r.habit.n, 1); ok.equal(r.proud.length, 1); ok.equal(C.recap({ iso: "2026-12-23", byDay: {}, habits: [] }).xp, 0);
});
test("the clock finds your city, and links from the widget are read safely", () => {
  C.home = { name: "Leeds", lat: 53.8, lon: -1.55, tz: "Europe/London", cc: "GB" }; ok.equal(C.place("Asia/Bangkok").name, "Bangkok"); ok.equal(C.place("Asia/Bangkok").away, true); ok.equal(C.place("Europe/London").name, "Leeds"); C.home = null; ok.equal(C.place("Europe/London").name, "London");
  ok.ok(C.cities().length > 600); ok.equal(C.place("Asia/Calcutta").cc, "IN");
  const h = C.readHand("#w-20261222-3-90-1-95-80-20~d.explore~t.q1~g.4"); ok.equal(h.iso, "2026-12-22"); ok.deepEqual(h.d.sort(), ["explore", "move", "wake"]); ok.deepEqual(h.t, ["q1"]); ok.equal(h.water, 4); ok.equal(h.wx.t, 30);
  for (const bad of ["#now", "#w-2026", "#w-20261222-1~x.<b>", "", null]) ok.equal(C.readHand(bad), null);
});
test("the sky is where it should be", () => {
  const t = Date.parse("2026-06-21T12:00:00Z"), s = C.subsolar(t); ok.ok(Math.abs(s.lat - 23.43) < .1); ok.ok(Math.abs(s.lon) < 2, "noon in Greenwich"); const w = C.sunTimes(51.5, 0, Date.parse("2026-06-21T00:00:00Z")); ok.ok(Math.abs(new Date(w.rise).getUTCHours() + new Date(w.rise).getUTCMinutes() / 60 - 3.72) < .15, "sunrise in London at midsummer");
});
test("all the content fits together", () => {
  for (const [k, l] of Object.entries(P.DAYS)) { ok.equal(l.length, 5, k); l.forEach(id => ok.ok(P.habit(id), id)); } P.HABITS.forEach(h => ok.ok(C.AREA[h.area] && h.at[0] < h.at[1] && h.tiny, h.id));
  for (const w of P.WORKOUTS) w.moves.forEach(m => ok.ok(P.MOVES.find ? P.MOVES.some(x => x.n === m || x.id === m) || P.MOVES[m] : P.MOVES[m], `${w.id || w.name}: ${m}`));
  const ids = new Set(); Object.values(P.STUDY).forEach(s => s.topics.forEach(t => { ids.add(t.id); ok.ok(s.units && t.name); })); P.CARDS.forEach(c => ok.ok(c.q && c.a && c.topic, c.id)); ok.equal(new Set(P.CARDS.map(c => c.id)).size, P.CARDS.length);
  P.CHALLENGES.forEach(c => { if (c.rule && c.rule[0] === "habit") ok.ok(P.habit(c.rule[1]), c.name); }); P.QUOTES.forEach(q => ok.ok(q.who || q.by || q.a || Array.isArray(q)));
  P.SCIENCE.forEach(s => ok.ok(s[2] && (s[3] === null || /^https:\/\//.test(s[3])), s[0]));
});

/* now.js: one screen. The next thing to do, how far today is, five habits, three small tiles. Everything else is one tap away. */
(function () {
  "use strict";
  const A = window.App, G = window.G, U = window.UI, P = window.Packs, C = window.Core, { S, T, day, put } = G, { $, $$, h, svg, fill, icon, memo, plural, nice, Say, sheet, hm } = U, { Stage, Fx, Sound, haptic, count, calm, wide, throwable, store } = window.FX;
  let shown = null, cur = null, lastKey = null;

  /* ================= what each idea turns into on the plate ================= */
  const FLOW = {                                   // habits that lead somewhere: [button, what it opens]
    move: ["Start 15 minutes", () => A.M.workouts()], stretch: ["Start 8 minutes", () => A.M.workout("stretch")], learn: ["Start 20 minutes", () => A.study()], career: ["Open this week's step", () => A.prepSheet()], explore: ["See the side quest", () => sideSheet()], reflect: ["Add today", () => A.journalSheet()],
    calm: ["Start 5 minutes", () => A.M.breathe()], people: ["Who's next?", () => A.peopleSheet()], outreach: ["Log messages", () => A.go("do", "clients")], deep: ["Start 45 minutes", () => A.M.focusSheet({ label: "Deep work", area: "money", mins: 45, tick: "deep" })], read: ["Start 20 minutes", () => A.M.focusSheet({ label: "Reading", area: "mind", mins: 20, tick: "read" })]
  };
  function face(x) {
    const xp = n => h("small", {}, `+${n} XP`), hs = G.habits();
    if (x.kind === "tiny") { const y = G.habit(x.id); return { area: y.area, why: `You were away ${G.back().missed} days. Start tiny`, t: y.tiny, d: `That counts as ${y.short.toLowerCase()} today, and today only needs ${G.bar()} XP.`, main: ["Done", () => G.toggleHabit(y, plate())], xp: C.XP.daily, side: null }; }
    if (x.kind === "habit") { const y = hs.find(z => z.id === x.id), f = FLOW[y.id]; return { area: y.area, why: x.why, t: y.label, d: y.d, main: f && !(y.id === "outreach" && !G.has("clients")) ? [f[0], f[1]] : ["Done", () => finish(() => G.toggleHabit(y, plate())), C.XP.daily], xp: C.XP.daily, side: f ? ["check", "Mark as done", () => G.toggleHabit(y, plate())] : ["info", "About this habit", () => A.habitSheet(y)] }; }
    if (x.kind === "must") { const o = G.musts().items.map(z => G.model(z, true)).find(z => z.key === x.id); if (!o) return null; return { area: o.area, why: x.why, t: o.main, d: o.detail || o.venture, quest: o, main: ["Done", () => G.clearQuest(o, plate()), o.xp], xp: o.xp, side: o.stuck > 6 ? ["spark", "Make it smaller", () => A.shrinkSheet(o)] : ["clock", "Focus on this", () => A.M.focusSheet({ label: o.main, area: o.area })] }; }
    if (x.kind === "app") { const b = G.apps().find(z => z.id === x.id); if (!b) return null; const i = Math.max(0, b.hits.findIndex(z => !z)); return { area: "career", why: x.why, t: `${["Read the advert", "Fit your CV", "Write the answers", "Send it"][i]}: ${b.o.employer || b.o.title}`, d: b.o.title, main: ["Done", e => G.hit(b, i, e.currentTarget), C.XP.boss[i]], side: U.safe(b.o.url) ? ["link", "Open the page", () => window.open(b.o.url, "_blank", "noopener")] : ["list", "See the application", () => A.go("do", "apply")] }; }
    if (x.kind === "prep") { const p = G.prep(); return { area: "career", why: x.why, t: p.t, d: p.d, main: ["Start", () => A.prepSheet()], xp: C.XP.prep, side: null }; }
    if (x.kind === "side") { const s = G.side(); return { area: "mind", why: x.why, t: s.t, d: s.d, main: ["Done", () => finish(() => G.doSide(plate())), C.XP.side], side: ["swap", "Give me another", () => { G.swapSide(); }] }; }
    if (x.kind === "cards") { const k = G.deck(); return { area: "mind", why: x.why, t: `${plural(Math.min(12, k.list.length), "flashcard")}`, d: "About two minutes. The ones you find hard come back sooner.", main: ["Start", () => A.cards()], xp: null }; }
    if (x.kind === "sleep") return { area: "body", why: "Good morning", t: "How did you sleep?", d: "One tap, then you can see what sleep does to your mood.", main: ["Log it", () => sleepSheet(), C.XP.sleep] };
    if (x.kind === "call") { const p = G.people().find(z => z.id === x.id); if (!p) return null; return { area: "mind", why: x.why, t: `Call ${p.name}`, d: p.far ? `It's ${hm(p.there)} there now.` : p.note || "Five minutes is plenty.", main: ["Called", () => G.called(p), C.XP.call], side: ["pencil", "Edit", () => A.personSheet(p)] }; }
    if (x.kind === "recap") return { area: "all", why: "Last week, told back", t: "Your week in a minute", d: "The best bits, and where next week starts.", main: ["Play it", () => A.M.recap(G.recapDue())] };
    if (x.kind === "checkin") return { area: "mind", why: x.why, t: "How was today?", d: "Drag one star. After five nights you see what your better days share.", main: ["Log the day", () => A.checkinSheet(), C.XP.checkin] };
    if (x.kind === "water") { const w = G.water(); return { area: "body", why: "Easy one", t: "Drink a glass of water", d: `${w.have} of ${w.need} so far today.`, main: ["Done", () => G.drink(1)] }; }
    const q = G.quote(); return { area: "all", why: "Day lit. The rest is extra", t: q[0], d: `${q[1]}, ${q[2]}`, long: true, main: ["Put the phone away", () => { Say.say("Enjoy it. Everything is saved", "moon", 3000); }], side: ["clock", "Focus anyway", () => A.M.focusSheet({})] };
  }
  const plate = () => $("#next"), finish = f => f();

  /* the plate curves around the ring above it */
  function bite() {
    const p = plate(), a = $("#now .hole"); if (!p || !a || wide()) return null; const r = a.getBoundingClientRect(), q = p.getBoundingClientRect(), R = r.width / 2 * 1.36, cy = r.top + r.height / 2 - q.top, d = R + cy; if (d < 8 || !q.width) return null; return { d: Math.min(d, 66), R };
  }
  function shape() {
    const p = plate(); if (!p) return; const b = bite(); p.style.setProperty("--bite", b ? Math.round(b.d) + "px" : "10px");
    U.rim(p, 0, { bite, onpath: (d, w, H) => { const s = $(".skin", p); if (s) s.style.clipPath = `path("${d}")`; const e = p._edge || (p._edge = svg("path", { class: "r0" })); if (e.parentNode !== p._svg) p._svg.prepend(e); e.setAttribute("d", d);
      let g = p._glow; if (!g) { const id = "edge1"; g = p._glow = svg("radialGradient", { id, gradientUnits: "userSpaceOnUse" }, svg("stop", { offset: 0, "stop-color": "color-mix(in srgb,var(--acc) 45%,#fff)" }), svg("stop", { offset: .3, "stop-color": "color-mix(in srgb,var(--acc) 85%,#fff)" }), svg("stop", { offset: .62, "stop-color": "color-mix(in srgb,var(--acc) 34%,#1c2033)" }), svg("stop", { offset: 1, "stop-color": "#1c1f30" })); p._svg.prepend(svg("defs", {}, g)); e.style.stroke = "url(#edge1)"; } g.setAttribute("cx", w / 2); g.setAttribute("cy", b ? b.d - b.R : -60); g.setAttribute("r", Math.max(w * .72, 260)); } });
  }
  function drawNext(list) {
    const x = list[0], f = x && face(x), box = plate(); if (!f) return; cur = { x, f, list }; const k = JSON.stringify([x.k, x.why, f.t, f.d, f.why, f.main[0], f.main[2], list.length > 1]);
    if (box._k === k) return; const swap = lastKey && lastKey !== x.k; box._k = k; lastKey = x.k; box.className = `plate next a-${f.area}` + (f.long ? " say" : "");
    const body = h("div", { class: "what" }, h("p", { class: "why" }, h("i"), f.why), h("h2", {}, f.t), f.d ? h("p", { class: "d" }, f.d) : null), side = f.side;
    const acts = h("div", { class: "go" }, h("button", { class: "rb", "aria-label": "Not this one, show me another", onclick: () => next() }, icon("swap")), h("button", { class: "btn main", onclick: f.main[1] }, f.main[0], f.main[2] ? h("small", {}, `+${f.main[2]} XP`) : null), side ? h("button", { class: "rb", "aria-label": side[1], onclick: side[2] }, icon(side[0])) : h("button", { class: "rb", "aria-label": "See everything for today", onclick: () => listSheet() }, icon("list")));
    fill(box, h("div", { class: "skin" }), box._svg, body, acts); shape(); if (swap && !calm.matches && body.animate) { const d = box._dir || 1; box._dir = 1; body.animate([{ opacity: 0, transform: `translateX(${46 * d}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" }); }
  }
  function next() { if (!cur) return; haptic(); Sound.tick(); G.skip(cur.x.k); const b = $(".what", plate()); if (b && b.animate && !calm.matches) b.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-46px)" }], { duration: 150, easing: "ease-in" }).onfinish = () => A.dirty(); else A.dirty(); }

  /* ================= the ring: today against what today needs ================= */
  function drawRing() {
    const x = G.dx(), need = G.bar(), f = C.clamp(x / need, 0, 1), was = shown; shown = x; const r = $("#ring"), lit = x >= need; r.classList.toggle("lit", lit); for (const p of [$(".p", r), $(".q", r)]) { p.style.strokeDasharray = `${(f * 100).toFixed(2)} 200`; p.style.opacity = f < .004 ? 0 : ""; }
    const a = (f * 360 - 90) * Math.PI / 180, dot = $(".d", r); dot.setAttribute("cx", (110 + 100 * Math.cos(a)).toFixed(1)); dot.setAttribute("cy", (110 + 100 * Math.sin(a)).toFixed(1)); dot.style.opacity = f < .004 || lit ? 0 : 1;
    const n = $("#xpN"), t = $("#xpT"); if (was != null && was !== x) count(n, was, x, v => C.fmtN(v), 900); else n.textContent = C.fmtN(x); $("#core").classList.toggle("long", String(Math.round(x)).length > 3); t.textContent = lit ? "day lit" : `of ${need} XP`; $("#core").setAttribute("aria-label", `${x} XP today${lit ? ", the day is lit" : `, ${need} lights the day`}. Open today`);
  }

  /* ================= habits and tiles ================= */
  function drawOrbs() {
    const m = C.minutes(), hs = G.habits(), box = $("#orbs"); $("#orbs").setAttribute("aria-label", `Habits, ${hs.filter(x => x.done).length} of ${hs.length} done`);
    U.sync(box, hs, x => x.id, (x, old) => {
      const e = old || h("button", { class: "orb" }, h("span", { class: "disc" }), h("span", {})); e.className = `orb a-${x.area}${!x.done && m >= x.at[0] && m < x.at[1] ? " nowish" : ""}`; e.setAttribute("aria-pressed", String(x.done));
      if (e._s !== x.done + x.icon) { const was = e._s; e._s = x.done + x.icon; const d = e.firstChild; fill(d, U.moon(x.done ? 1 : 0, { area: x.area }), icon(x.icon)); if (was != null && x.done && d.animate && !calm.matches) d.animate([{ transform: "scale(.6) rotate(-40deg)" }, { transform: "scale(1.18) rotate(6deg)", offset: .55 }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.3,1.3,.5,1)" }); }
      e.lastChild.textContent = x.short; e.setAttribute("aria-label", x.label); if (!old) hold(e, () => G.toggleHabit(e._x, e.firstChild), () => A.habitSheet(e._x)); e._x = x; return e;
    });
  }
  /* tap does it, hold opens it */
  function hold(el, tap, long) { let t = 0, done = false, x = 0, y = 0; el.addEventListener("pointerdown", e => { done = false; x = e.clientX; y = e.clientY; t = setTimeout(() => { done = true; haptic(); long(); }, 480); }); const stop = () => clearTimeout(t); el.addEventListener("pointermove", e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); }); ["pointerup", "pointercancel", "pointerleave"].forEach(n => el.addEventListener(n, stop)); el.addEventListener("click", e => { stop(); if (done) { done = false; e.preventDefault(); return; } tap(e); }); el.addEventListener("contextmenu", e => e.preventDefault()); }
  A.hold = hold;
  const WAVE = "M0 7C30 -1 60 15 90 7S150 -1 180 7S240 15 270 7S330 -1 360 7V120H0Z";
  function drawTiles() {
    const box = $("#tiles"), s = G.side(), w = G.water(), dl = G.deadline()[0]; if (!box._t) { const mk = c => h("button", { class: "plate tile " + c }); box._t = [mk("a-mind"), mk("a-career"), mk("")]; box.append(...box._t); box._t[0].onclick = () => sideSheet(); hold(box._t[1], () => { G.drink(1); const v = $(".wet svg", box._t[1]); if (v && v.animate && !calm.matches) v.animate([{ translate: "0 0" }, { translate: "-6% -4%" }, { translate: "4% 1%" }, { translate: "0 0" }], { duration: 900, easing: "ease-in-out" }); }, () => waterSheet()); }
    const [a, b, c] = box._t;
    memo(a, [s.t, s.done], e => { e.classList.toggle("done", s.done); fill(e, h("span", { class: "k" }, icon(s.done ? "check" : "compass"), "Side quest"), h("span", { class: "tx" }, s.t), h("span", { class: "ft" }, s.done ? "Done" : `+${C.XP.side} XP`)); });
    memo(b, [w.have, w.need], e => { const f = C.clamp(w.have / w.need, 0, 1); if (!e._w) { e._w = h("span", { class: "wet" }, svg("svg", { viewBox: "0 0 360 120", preserveAspectRatio: "none" }, svg("path", { d: WAVE, fill: "url(#wetg)" }))); } $("svg", e._w).style.transform = `translateY(${(100 - f * 84 - (f ? 6 : 0)).toFixed(1)}%)`; fill(e, e._w, h("span", { class: "k" }, icon("water"), "Water"), h("b", {}, String(w.have), h("small", {}, `of ${w.need}`)), h("span", { class: "ft" }, w.have >= w.need ? "Done for today" : "Tap to add")); e.setAttribute("aria-label", `Water, ${w.have} of ${w.need} glasses. Tap to add one, hold to change it`); });
    memo(c, [T(), dl && [dl.n, dl.t, dl.kind]], e => { if (!dl) { e.className = "plate tile"; fill(e, h("span", { class: "k" }, icon("flag"), "Countdown"), h("span", { class: "tx" }, "What are you waiting for?"), h("span", { class: "ft" }, "Add a date")); e.onclick = () => A.dateSheet({}); return; } e.className = "plate tile a-" + (dl.kind === "app" ? "career" : "money"); fill(e, h("span", { class: "k" }, icon(dl.kind === "app" ? "bag" : "flag"), dl.kind === "app" ? "Deadline" : "Countdown"), h("b", {}, dl.n === 0 ? "Today" : String(dl.n), dl.n ? h("small", {}, dl.n === 1 ? "day" : "days") : null), h("span", { class: "ft" }, dl.t)); e.onclick = () => dl.kind === "app" ? A.go("do", "apply") : dl.x.goal ? A.go("progress") : countSheet(); });
  }

  /* ================= the top bar, on every screen ================= */
  A.drawTop = () => {
    const pl = C.place(), ty = C.typeOf(G.typeNow()), st = G.streak(), lv = G.level(), wx = weather();
    memo($("#dayPill"), [ty.id, pl.name, wx && wx.t], b => { fill(b, icon(ty.icon), h("span", {}, pl.name), wx ? h("span", { class: "dim" }, `${wx.t}°`) : null); b.setAttribute("aria-label", `${ty.name} day in ${pl.name}. Change the kind of day`); });
    memo($("#runPill"), [st.run, st.shields], b => { fill(b, icon("streak"), h("span", { class: "n" }, String(st.run)), h("span", { class: "sh" }, Array.from({ length: st.shields }, () => icon("shield")))); b.setAttribute("aria-label", `${st.run} day streak, ${plural(st.shields, "shield")}`); });
    memo($("#lvl"), [lv.n, Math.round(lv.frac * 200)], b => { const c = 2 * Math.PI * 19; if (!b._s) { b._s = svg("svg", { viewBox: "0 0 42 42", "aria-hidden": "true" }, svg("circle", { class: "t", cx: 21, cy: 21, r: 19 }), svg("circle", { class: "p", cx: 21, cy: 21, r: 19 })); b.append(b._s, h("span")); } b._s.lastChild.style.strokeDasharray = `${(lv.frac * c).toFixed(1)} ${c.toFixed(1)}`; b.lastChild.textContent = lv.n; b.setAttribute("aria-label", `Level ${lv.n}, ${C.fmtN(lv.left)} XP to the next. You and settings`); });
  };
  const weather = () => S.weather && Date.now() - (S.weather.at || 0) < 9 * 36e5 ? S.weather : null;

  function render() {
    if (G.holding()) return; const list = G.ideas(); drawNext(list); drawRing(); drawOrbs(); drawTiles(); const x = $("#now"), tall = !wide() && innerHeight < 590; x.classList.toggle("tall", tall);
  }
  function init() {
    const el = plate(); throwable(el, th => { const f = cur && cur.f; if (!f) return; if (f.quest) G.clearQuest(f.quest, el, th); else if (cur.x.kind === "side") G.doSide(el, th); else { th.ghost.remove(); f.main[1]({ currentTarget: el }); } });
    let x0 = null, y0 = 0; el.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; }); el.addEventListener("pointerup", e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dy) < 40 && !el.classList.contains("lift") && !$(".ghost")) { el._dir = dx < 0 ? 1 : -1; next(); } });
    addEventListener("resize", () => { if (A.tab === "now") shape(); }); let at = 0; A.today = () => { if (Date.now() - at < 600) return; at = Date.now(); todaySheet(); }; $("#core").onclick = A.today; $("#dayPill").onclick = () => daySheet(); $("#runPill").onclick = () => streakSheet(); $("#lvl").onclick = () => A.go("you");
  }
  A.screens.now = { render, init, shape };

  /* ================= sheets behind the taps ================= */
  function listSheet() {
    const list = G.ideas(), row = x => { const f = face(x); return f && !f.long ? U.li({ area: f.area, icon: x.kind === "habit" || x.kind === "tiny" ? G.habit(x.id).icon : { must: "quests", app: "bag", prep: "pencil", side: "compass", cards: "cards", sleep: "moon", call: "phone", recap: "play", checkin: "star", water: "water" }[x.kind], t: f.t, d: x.why, clip: true, on: () => { s.close(); pin(x.k); } }) : null; }, s = sheet("Everything for today", [h("p", { class: "dim" }, "Best first, for this time of day. Tap one to put it on the front."), h("div", { class: "plate tight" }, list.map(row))]);
  }
  let pinned = null; const pin = k => { pinned = k; A.dirty(); }; const ideas0 = G.ideas; G.ideas = () => { const l = ideas0(); if (!pinned) return l; const i = l.findIndex(x => x.k === pinned); if (i < 0) { pinned = null; return l; } return [l[i], ...l.slice(0, i), ...l.slice(i + 1)]; }; const skip0 = G.skip; G.skip = k => { if (k === pinned) pinned = null; skip0(k); };

  function todaySheet() {
    const d = day(), es = C.entries(d).sort((a, b) => b.t - a.t), x = G.dx(), need = G.bar(), w = G.wins().slice(0, 4), q = G.quote(), ms = G.musts().items.map(z => G.model(z, true)), bk = G.back(), when = d.plan && ms.find(m => m.key === d.plan.key), first = ms.find(m => !m.done);
    const s = sheet("Today", [
      h("p", { class: "dim" }, bk ? `Easing back in, day ${bk.day} of 3. Today needs ${need} XP, not ${C.barFor(G.typeNow())}.` : x >= need ? `Lit at ${need} XP. Anything more goes to your level.` : `${need - x} XP lights the day${G.typeNow() === "travel" ? ". Travel days need less, on purpose" : ""}.`),
      h("div", { class: "hdline" }, h("h3", { class: "hd3" }, "Nearly there"), h("button", { class: "more", onclick: () => A.scienceSheet() }, "Why this works")), h("div", { class: "plate stack" }, w.map(y => h("div", { style: "display:grid;gap:7px" }, h("div", { class: "hdline" }, h("b", { style: "font-weight:580" }, y.label), h("span", { class: "dim", style: "font-size:14px" }, y.left)), U.track(y.f)))),
      h("div", { class: "hdline" }, h("h3", { class: "hd3" }, ms.length === 1 ? "Today's one" : "Today's three"), h("button", { class: "more", onclick: () => mustSheet() }, "Change")),
      ms.length ? h("div", { class: "plate tight" }, ms.map(m => A.questCard(m, { list: true, sheet: true }))) : U.empty("quests", "Nothing on your list", "Add one thing you'd be glad to have done tonight.", "Add a quest", () => A.questSheet({})),
      first ? h("button", { class: "btn wide", onclick: () => planSheet(first) }, icon("clock"), when && !when.done ? `${hm(d.plan.min)}${d.plan.where ? ", " + d.plan.where : ""}: ${when.main.slice(0, 30)}` : "Decide when you'll do the first one") : null,
      h("h3", { class: "hd3" }, es.length ? "What fell in today" : "Nothing has fallen in yet"), es.length ? h("div", { class: "plate tight" }, es.slice(0, 14).map(e => h("div", { class: "li" }, h("b", { style: "font-size:15px" }, e.n), h("small", {}, `${new Date(e.t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}${e.x === "sling" ? ", slingshot x2" : e.x === "burst" ? ", gamma-ray burst x3" : ""}${e.c > 1 ? `, chain of ${e.c}` : ""}`), h("span", { class: "v n", style: "color:var(--ink);font-weight:620" }, "+" + e.v)))) : null,
      h("figure", { class: "quote" }, h("blockquote", {}, `"${q[0]}"`), h("figcaption", {}, h("b", {}, q[1]), h("br"), q[2]))
    ], { tall: true });
  }
  /* "if it is 6 o'clock and I'm in the café, I'll start": deciding when makes it far likelier */
  function planSheet(o) {
    const d = day(), p = d.plan && d.plan.key === o.key ? d.plan : null, t = U.inp("pl-t", p ? hm(p.min) : hm(Math.ceil((C.minutes() + 30) / 30) * 30), { type: "time" }), w = U.inp("pl-w", p ? p.where : "", { placeholder: "The café downstairs" });
    sheet("Decide when", [h("p", { class: "dim" }, o.main), h("div", { class: "two" }, U.field("Time", t), U.field("Place", w)), h("p", { class: "faint", style: "font-size:14px" }, "It moves to the front of Now when it's time.")], { focus: "#pl-w", label: "That's the plan", save: () => { const [a, b] = (t.value || "0:0").split(":").map(Number); let m = a * 60 + b; if (m < 240) m += 1440; const ms = G.musts(); put("days", T(), { plan: { key: o.key, min: m, where: w.value.trim() }, ...(ms.stored ? {} : { top3: ms.items, picked: true }) }); Say.say(`${hm(m)}${w.value.trim() ? ", " + w.value.trim() : ""}. Done deal`, "clock", 2600); } });
  }
  A.planSheet = planSheet;
  function mustSheet() {
    let sel = G.musts().items.map(x => ({ ...x })).slice(0, 3); const all = S.tasks.filter(t => !t.done), list = h("div", { class: "stack", style: "gap:8px" }), own = U.inp("m-own", "", { placeholder: "Or type your own and press return" }), out = h("p", { class: "dim" });
    const same = (a, b) => a.taskId ? a.taskId === b.taskId : a.text === b.text; const draw = () => {
      out.textContent = `${sel.length} of 3 picked`; const rows = [...sel.filter(s => !s.taskId || !all.some(t => t.id === s.taskId)).map(s => [s, G.model(s, true)]), ...all.map(t => G.model(t)).sort((a, b) => C.TIERS.indexOf(a.tier) - C.TIERS.indexOf(b.tier) || a.stuck - b.stuck).map(o => [{ text: o.text, taskId: o.task.id, done: false, venture: o.vid || "" }, o])];
      fill(list, ...rows.map(([s, o]) => { const on = sel.some(x => same(x, s)); return h("button", { class: `q pick3 t-${o.tier} a-${o.area}`, "aria-pressed": String(on), onclick: () => { haptic(); if (on) sel = sel.filter(x => !same(x, s)); else { if (sel.length >= 3) sel = sel.slice(1); sel.push(s); } draw(); } }, h("span", { class: "bh", "aria-hidden": "true" }, h("b", {}, o.tier)), h("span", {}, h("span", { class: "t" }, o.main), h("span", { class: "m" }, o.stuck > 6 ? `${o.venture}, on the list ${o.stuck} days` : o.venture)), h("span", { class: "x" }, on ? icon("check") : "")); }));
    }; own.onkeydown = e => { if (e.key === "Enter" && own.value.trim()) { e.preventDefault(); if (sel.length >= 3) sel = sel.slice(1); sel.push({ text: own.value.trim(), taskId: null, done: false, venture: "" }); own.value = ""; draw(); } }; draw();
    sheet("Today's three", [out, own, list], { tall: true, label: "Set today's three", save: () => { if (own.value.trim() && sel.length < 3) sel.push({ text: own.value.trim(), taskId: null, done: false, venture: "" }); G.setMusts(sel); Say.say("Today is set", "check"); } });
  }
  A.mustSheet = mustSheet;
  function daySheet() {
    const pl = C.place(), home = G.profile().home, p = G.profile(), t = (o = {}) => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...o }), box = h("div", { class: "stack" }), wx = weather();
    const draw = () => { const ty = C.typeOf(G.typeNow()), hs = G.habits(); fill(box, U.newSeg(C.TYPES.filter(x => p.types.includes(x.id) || x.id === ty.id).map(x => [x.id, x.name]), ty.id, id => { G.setType(id); draw(); }), h("p", { class: "dim", style: "font-size:15px" }, `${ty.name} days light up at ${C.barFor(ty.id, G.back())} XP. Habits: ${hs.map(x => x.short.toLowerCase()).join(", ")}.`)); }; draw();
    sheet(nice(T(), { weekday: "long", day: "numeric", month: "long" }), [box, h("div", { class: "plate tight" }, U.li({ icon: "pin", t: pl.name, d: `${t()} here${pl.away && home && home.tz ? `, ${t({ timeZone: home.tz })} in ${home.name}` : ""}`, v: "Change", on: () => A.citySheet() }), wx ? U.li({ icon: C.WX(wx.code)[1], t: `${wx.t}°, ${C.WX(wx.code)[0].toLowerCase()}`, d: `${wx.lo}° to ${wx.hi}°, ${wx.rain}% chance of rain`, v: "", on: () => { } }) : null, U.li({ icon: "bolt", t: "Habits for this kind of day", d: "Pick up to five", v: "Edit", on: () => A.habitsSheet(G.typeNow()) })), A.sky ? A.sky(pl) : null], { tall: true });
  }
  function streakSheet() {
    const st = G.streak(), by = G.byDay(), t = T(), n = 28, from = C.addDays(C.monday(t), -21), cells = Array.from({ length: n }, (_, i) => C.addDays(from, i));
    sheet(st.run ? `${plural(st.run, "day")} in a row` : "Start a run today", [
      h("p", { class: "dim" }, `A day counts when it's lit. Miss one and a shield covers it: you hold ${st.shields} of 3, and every seventh day earns one. Best run so far: ${plural(st.best, "day")}.`),
      h("div", { class: "plate" }, h("div", { class: "week7" }, ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(x => h("span", { style: "min-height:20px" }, x)), cells.map(iso => { const d = by[iso], v = C.dayXP(d), f = C.clamp(v / C.barOf(d || {}), 0, 1), s = st.saved.includes(iso), fut = iso > t; return h("span", { style: "min-height:40px", role: "img", "aria-label": `${nice(iso)}: ${fut ? "to come" : s ? "covered by a shield" : v + " XP"}` }, h("div", { style: `width:32px;height:32px;position:relative;opacity:${fut ? .3 : 1};display:grid;place-items:center` }, U.moon(fut ? 0 : f), s ? h("div", { style: "position:absolute;color:var(--mind)" }, icon("shield")) : null)); }))),
      h("p", { class: "dim", style: "font-size:15px" }, "One missed day made no real difference to habits in the best-known study of them. What matters is the next one."), h("button", { class: "more", style: "margin:0;justify-self:start", onclick: () => A.scienceSheet() }, "Where that comes from")
    ]);
  }
  function sideSheet() {
    const s = G.side(), w = sheet("Side quest", [h("div", { class: "kind a-mind" }, h("span", { class: "lead" }, icon("compass")), h("div", {}, h("h3", { class: "hd3", style: "font-size:20px" }, s.t), h("p", { class: "dim", style: "margin-top:3px" }, s.d))), h("p", { class: "faint", style: "font-size:14px" }, "One small thing to do where you are. A new one every day."), h("div", { class: "foot" }, s.done ? h("button", { class: "btn wide", onclick: () => { G.doSide(); w.close(); } }, "Put it back") : h("button", { class: "btn main wide", onclick: () => { w.close(); G.doSide(); } }, `Done, +${C.XP.side} XP`), s.done ? null : h("button", { class: "btn wide", onclick: () => { G.swapSide(); w.close(); setTimeout(sideSheet, 60); } }, icon("swap"), "Give me another"))]);
  }
  A.sideSheet = sideSheet;
  function waterSheet() {
    const w = G.water(); let need = w.need; const n = U.stepper(w.have, { min: 0, max: 30, sub: () => `of ${need} glasses today`, label: "Glasses today" }), goal = U.stepper(w.need, { min: 1, max: 20, sub: "a day is the goal", label: "Daily goal", on: v => { need = v; n.set(n.val()); } });
    sheet("Water", [n, h("hr", { style: "border:0;border-top:1px solid var(--line);margin:4px 0" }), goal, h("p", { class: "faint", style: "font-size:14px" }, "UK hospital trusts suggest six to eight cups or glasses a day, and more in the heat or when you exercise.")], { save: () => { if (goal.val() !== w.need) G.setProfile({ water: { goal: goal.val() } }); const v = n.val(), have = G.water().have; if (v !== have) { if (v > have) G.drink(v - have); else { put("days", T(), { water: v, ...(v < goal.val() ? { xp: { water: null } } : {}) }); } } } });
  }
  A.waterSheet = waterSheet;
  function sleepSheet() {
    const d = day().sleep || {}, n = U.stepper(d.h || 7.5, { min: 0, max: 14, step: .5, fmt: v => String(v), sub: "hours", label: "Hours of sleep" }); let q = d.q || 3; sheet("How did you sleep?", [n, h("div", { class: "field" }, "How did it feel?", U.newSeg([["1", "Bad"], ["2", "Meh"], ["3", "OK"], ["4", "Good"], ["5", "Great"]], String(q), v => q = +v))], { label: d.h ? "Update" : `Save, +${C.XP.sleep} XP`, save: () => G.saveSleep(n.val(), q) });
  }
  A.sleepSheet = sleepSheet;
  function countSheet() { const l = G.countdowns(); const s = sheet("Countdowns", [h("div", { class: "plate tight" }, l.map(x => { const n = C.diff(T(), x.date); return U.li({ t: x.label, d: nice(x.date, { day: "numeric", month: "long", year: "numeric" }), v: h("span", { class: "n", style: "color:var(--ink);font-size:17px;font-weight:650" }, n === 0 ? "today" : plural(n, "day")), on: () => x.goal ? (s.close(), A.go("you")) : A.dateSheet(x) }); })), h("button", { class: "btn wide", onclick: () => A.dateSheet({}) }, icon("plus"), "Add a countdown")]); }
  A.countSheet = countSheet;
  A.dateSheet = x => { const l = U.inp("d-label", x.label || "", { placeholder: "Flight home" }), d = U.inp("d-date", x.date || "", { type: "date", min: T() }); sheet(x.id ? "Edit countdown" : "New countdown", [U.field("Counting down to", l), U.field("Date", d)], { focus: x.label ? "#d-date" : "#d-label", save: () => { if (!l.value.trim() || !d.value) { (l.value.trim() ? d : l).focus(); return false; } put("dates", x.id || U.uid("d"), { label: l.value.trim(), date: d.value }); Say.say(`${plural(C.diff(T(), d.value), "day")} to go`, "flag"); }, del: x.id ? () => G.removeRow("dates", x.id, "Countdown deleted") : null }); };
  A.habitSheet = x => {
    const n = 28, t = T(), from = C.addDays(C.monday(t), -21), by = G.byDay(), all = S.days.filter(d => (d.habits || {})[x.id]).length, f = FLOW[x.id], w = sheet(x.label, [h("p", { class: "dim" }, x.d || ""), h("div", { class: `plate a-${x.area}` }, h("div", { class: "hdline" }, h("h3", {}, plural(all, "time") + " so far"), h("span", { class: "dim", style: "font-size:14px" }, all < 66 ? `${66 - all} to 66` : "Past 66")), h("div", { style: "margin:10px 0 12px" }, U.track(all / 66)), h("div", { class: "week7" }, Array.from({ length: n }, (_, i) => { const iso = C.addDays(from, i), on = !!((by[iso] || {}).habits || {})[x.id]; return h("span", { class: (on ? "on" : "") + (iso === t ? " is" : ""), style: `min-height:32px;opacity:${iso > t ? .35 : 1}`, role: "img", "aria-label": `${nice(iso)}: ${on ? "done" : "not done"}` }, h("i", {}, on ? icon("check") : null)); }))), h("p", { class: "faint", style: "font-size:14px" }, `Habits took about 66 days on average to feel automatic in one study, and anywhere from 18 to 254. On a bad day, the tiny version counts: ${x.tiny.toLowerCase()}.`), h("div", { class: "foot" }, f ? h("button", { class: "btn main wide", onclick: () => { w.close(); setTimeout(f[1], 60); } }, f[0]) : null, h("button", { class: "btn wide" + (f ? "" : " main"), onclick: () => { w.close(); G.toggleHabit(x); } }, x.done ? "Undo for today" : `Done, +${C.XP.daily} XP`))]);
  };
})();

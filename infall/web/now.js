/* now.js: the bar along the top, and the sheets behind the taps on Today. The screen itself is in today.js. */
(function () {
  "use strict";
  const A = window.App, G = window.G, U = window.UI, P = window.Packs, C = window.Core, { S, T, day, put } = G, { $, $$, h, svg, fill, icon, memo, plural, nice, Say, sheet, hm } = U, { Stage, Fx, Sound, haptic, count, calm, wide, throwable, store } = window.FX;

  /* ================= habits that lead somewhere ================= */
  const FLOW = {                                   // habits that lead somewhere: [button, what it opens]
    move: ["Start 15 minutes", () => A.M.workouts()], stretch: ["Start 8 minutes", () => A.M.workout("stretch")], learn: ["Start 20 minutes", () => A.study()], career: ["Open this week's step", () => A.prepSheet()], explore: ["See the side quest", () => sideSheet()], reflect: ["Add today", () => A.journalSheet()],
    calm: ["Start 5 minutes", () => A.M.breathe()], people: ["Who's next?", () => A.peopleSheet()], outreach: ["Log messages", () => A.go("do", "clients")], deep: ["Start 45 minutes", () => A.M.focusSheet({ label: "Deep work", area: "money", mins: 45, tick: "deep" })], read: ["Start 20 minutes", () => A.M.focusSheet({ label: "Reading", area: "mind", mins: 20, tick: "read" })]
  };
  A.flow = FLOW;

  /* tap does it, hold opens it */
  function hold(el, tap, long) { let t = 0, done = false, x = 0, y = 0; el.addEventListener("pointerdown", e => { done = false; x = e.clientX; y = e.clientY; t = setTimeout(() => { done = true; haptic(); long(); }, 480); }); const stop = () => clearTimeout(t); el.addEventListener("pointermove", e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); }); ["pointerup", "pointercancel", "pointerleave"].forEach(n => el.addEventListener(n, stop)); el.addEventListener("click", e => { stop(); if (done) { done = false; e.preventDefault(); return; } tap(e); }); el.addEventListener("contextmenu", e => e.preventDefault()); }
  A.hold = hold;
  /* ================= the top bar, on every screen ================= */
  A.drawTop = () => {
    const pl = C.place(), ty = C.typeOf(G.typeNow()), st = G.streak(), lv = G.level(), wx = weather();
    memo($("#dayPill"), [ty.id, pl.name, wx && wx.t], b => { fill(b, icon(ty.icon), h("span", {}, pl.name), wx ? h("span", { class: "dim" }, `${wx.t}°`) : null); b.setAttribute("aria-label", `${ty.name} day in ${pl.name}. Change the kind of day`); });
    memo($("#runPill"), [st.run, st.shields], b => { fill(b, icon("streak"), h("span", { class: "n" }, String(st.run)), h("span", { class: "sh" }, Array.from({ length: st.shields }, () => icon("shield")))); b.setAttribute("aria-label", `${st.run} day streak, ${plural(st.shields, "shield")}`); });
    memo($("#lvl"), [lv.n, Math.round(lv.frac * 200)], b => { const c = 2 * Math.PI * 19; if (!b._s) { b._s = svg("svg", { viewBox: "0 0 42 42", "aria-hidden": "true" }, svg("circle", { class: "t", cx: 21, cy: 21, r: 19 }), svg("circle", { class: "p", cx: 21, cy: 21, r: 19 })); b.append(b._s, h("span")); } b._s.lastChild.style.strokeDasharray = `${(lv.frac * c).toFixed(1)} ${c.toFixed(1)}`; b.lastChild.textContent = lv.n; b.setAttribute("aria-label", `Level ${lv.n}, ${C.fmtN(lv.left)} XP to the next. You and settings`); });
  };
  const weather = () => S.weather && Date.now() - (S.weather.at || 0) < 9 * 36e5 ? S.weather : null;

  A.topbar = () => { let at = 0; A.today = () => { if (Date.now() - at < 600) return; at = Date.now(); todaySheet(); }; $("#dayPill").onclick = () => daySheet(); $("#runPill").onclick = () => streakSheet(); $("#lvl").onclick = () => A.go("you"); };

  /* ================= sheets behind the taps ================= */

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
    sheet("Decide when", [h("p", { class: "dim" }, o.main), h("div", { class: "two" }, U.field("Time", t), U.field("Place", w)), h("p", { class: "faint", style: "font-size:14px" }, "It shows when it's time.")], { focus: "#pl-w", label: "That's the plan", save: () => { const [a, b] = (t.value || "0:0").split(":").map(Number); let m = a * 60 + b; if (m < 240) m += 1440; const ms = G.musts(); put("days", T(), { plan: { key: o.key, min: m, where: w.value.trim() }, ...(ms.stored ? {} : { top3: ms.items, picked: true }) }); Say.say(`${hm(m)}${w.value.trim() ? ", " + w.value.trim() : ""}. Done deal`, "clock", 2600); } });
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

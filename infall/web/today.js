/* today.js: the Today screen. A numbered line-up you follow from top to bottom: the count, one large card for the stop you're on, then the rest.
   The day's line-up is one row (lineup/<date>) that holds only the order and what you added. What's done is read from the real thing, so ticking
   a habit, a quest or an application anywhere ticks its stop too. */
(function () {
  "use strict";
  const A = window.App, G = window.G, U = window.UI, C = window.Core, { S, T, day, put } = G, { $, h, svg, fill, icon, memo, plural, nice, Say, sheet, safe } = U, { Sound, haptic, calm, wide, store } = window.FX;
  const PARTS = ["Morning", "Afternoon", "Evening"], partOf = m => m < 720 ? 0 : m < 1080 ? 1 : 2, STEP = ["Read the advert", "Fit your CV to it", "Write the answers", "Send it"], STEPD = ["Write down the three things they ask for most.", "Move your closest match to each one to the top.", "One real example per question.", "Check the name, the role and the file, then send."];
  const span = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + m % 60 + " min" : ""}` : `${m} min`, MINS = { wake: 5, move: 15, learn: 25, career: 20, explore: 30, reflect: 3, read: 20, outreach: 20, deep: 90, stretch: 8, calm: 5, people: 10, eat: 30, tidy: 10 };
  const row = id => S.hub.find(x => x.id === id) || {}, isLong = iso => G.has("study") && !!(row("revise").days || {})[iso];

  /* ================= building the day ================= */
  /* o: minutes after midnight, only used for the order. till: when it's too late in the day for it */
  function build() {
    const l = [], add = (id, k, o, m, x) => l.push({ id, k, o, m, ...x }), mode = G.typeNow(), long = isLong(T()), bk = G.back(), hs = G.habits(), study = G.has("study"), rest = mode === "off";
    const apps = G.has("career") && !bk ? G.apps().filter(b => b.live && !b.sent) : [], step = b => Math.max(0, b.hits.findIndex(x => !x)), app = (b, n, o) => b && n < 4 && !b.hits[n] && add(`app_${b.id}_${n}`, "app", o, [20, 45, 60, 20][n], { ref: b.id, n });
    for (const y of hs) {
      if (y.id === "career" && apps.length || long && !["wake", "move", "reflect", "sleep", "noscroll"].includes(y.id)) continue; const late = y.at[0] >= 1080, pick = y.id === "learn" && study && !bk ? C.pickTopic(G.topics(), T()) : null;      // the application or the revision blocks are that habit today
      add("h_" + y.id, "habit", y.id === "read" ? 1200 : y.id === "learn" ? 850 : long && y.id === "move" ? 760 : Math.min(1430, Math.max(y.at[0], late ? 1100 : 0)), bk ? 2 : MINS[y.id] || 0, { ref: y.id, till: y.at[1], ...(pick ? { topic: pick.id } : {}) });
    }
    G.musts().items.slice(0, long ? 1 : 3).forEach((x, n) => add("must_" + n, "must", long ? 770 : [570, 780, 960][n], 30, { n }));      // a long day is the blocks and very little else
    if (apps[0]) { app(apps[0], step(apps[0]), long ? 1095 : 600); if (!long) { if (mode === "build" || mode === "travel") app(apps[0], step(apps[0]) + 1, 620); if (!rest) app(apps[1], step(apps[1]), 800); } }
    if (study && !rest && !bk && G.deck().list.length) add("cards", "cards", long ? 1260 : 640, 5);
    if (!bk && !long) add("side", "side", mode === "travel" || rest ? 900 : 1100, 15);
    if (long) {
      const top = []; while (top.length < 3) { const t = C.pickTopic(G.topics().filter(x => !top.some(o => o.id === x.id)), T()); if (!t) break; top.push(t); }
      [["New ground", 0, 450], ["Questions on it", 0, 555], ["New ground", 1, 660], ["Questions on it", 1, 795], ["New ground", 2, 900], ["Questions on it", 2, 1005], ["Timed past paper", -1, 1140], ["Mark it, fix every mistake", -1, 1245]].forEach(([w, n, o], i) => { const t = n < 0 ? null : top[n % Math.max(1, top.length)]; add("block_" + i, "block", o, 90, { n: i, t: t ? `${w}: ${t.name}` : w, ...(t ? { topic: t.id } : {}), at: `${String(Math.floor(o / 60)).padStart(2, "0")}:${String(o % 60).padStart(2, "0")}` }); });
    }
    add("close", "close", 1285, 2); return l;
  }
  /* sort: by time, and no two share a place */
  const line = () => S.lineup.find(x => x.id === T()) || null, sign = () => [G.typeNow(), isLong(T()) ? "long" : "", G.back() ? "back" : "", ...G.habits().map(x => x.id)].join("|"), sort = l => { let was = -1; return [...l].sort((a, b) => a.o - b.o).map(x => { const o = x.o > was ? x.o : was + .01; was = o; return o === x.o ? x : { ...x, o }; }); }; let tried = "", at = 0;
  /* building again keeps what's done, what you added, what you took off and what you moved */
  function rebuild(all) {
    const L = line() || { items: [] }, gone = all ? {} : L.gone || {}, was = new Map(L.items.map(x => [x.id, x])), ok = new Set(state().items.filter(x => x.ok).map(x => x.id)), fresh = build().filter(x => !gone[x.id]).map(x => !all && (was.get(x.id) || {}).moved ? { ...x, o: was.get(x.id).o, moved: true } : x), ids = new Set(fresh.map(x => x.id)), keep = L.items.filter(x => !ids.has(x.id) && (x.k === "own" || ok.has(x.id) && x.k !== "habit"));
    put("lineup", T(), { items: sort([...fresh, ...keep]), sig: sign(), gone: all ? Object.fromEntries(Object.keys(L.gone || {}).map(k => [k, false])) : gone });
  }
  function ensure() { if (!A.ready || G.fresh()) return; const L = line(), k = T() + sign(); if (L && L.sig === sign() || tried === k && Date.now() - at < 1500) return; tried = k; at = Date.now(); rebuild(); }

  /* ================= one stop, as it stands right now ================= */
  const appBy = id => G.apps().find(b => b.id === id), topicBy = id => id && G.topics().find(t => t.id === id);
  function read(x, L) {
    const got = !!(L.done || {})[x.id], y = o => ({ ...x, p: partOf(x.o), d: "", a: "mind", ok: got, ...o });
    if (x.k === "habit") { const z = G.habits().find(z => z.id === x.ref), t = topicBy(x.topic); return z && y({ a: z.area, t: G.back() ? z.tiny : t ? `Study: ${t.name}` : z.label, d: G.back() ? `That counts as ${z.short.toLowerCase()} today.` : t ? "One sitting, one topic, then rate how it feels." : z.d, ok: z.done, z }); }
    if (x.k === "must") { const q = G.musts().items[x.n], o = q && G.model(q, true); return o && y({ a: o.area, t: o.main, d: o.detail, ok: o.done, q: o }); }
    if (x.k === "app") { const b = appBy(x.ref); return b && y({ a: "career", t: `${b.o.employer || b.o.title}: ${STEP[x.n][0].toLowerCase() + STEP[x.n].slice(1)}`, d: STEPD[x.n], ok: b.sent || !!b.hits[x.n], b }); }
    if (x.k === "cards") return y({ t: "One round of flashcards", d: "About two minutes. The hard ones come back sooner.", ok: got || (day().cards || 0) >= 5 }); if (x.k === "side") { const s = G.side(); return y({ t: s.t, d: s.d, ok: !!s.done }); }
    if (x.k === "close") return y({ a: "all", t: "Close the day", d: "Drag one star to say how it went. Tomorrow's line-up builds itself.", ok: !!day().mood }); if (x.k === "block") return y({ t: x.t, d: `Block ${x.n + 1} of 8. ${x.n === 6 ? "No notes, clock running." : x.n === 7 ? "The marking is where the marks come from." : "Then a proper break, away from the desk."}` });
    return x.t ? y({ a: "all", t: x.t }) : null;
  }
  function state() {
    const L = line(); if (!L) return { items: [], done: 0, all: 0, cur: null, open: [], left: 0 }; const items = L.items.map(x => read(x, L)).filter(Boolean).map((x, i) => ({ ...x, i })), open = items.filter(x => !x.ok), now = C.minutes();
    return { items, open, done: items.length - open.length, all: items.length, cur: open.find(x => !(x.till && now > x.till)) || open[0] || null, left: open.reduce((s, x) => s + (x.m || 0), 0) };      // a stop whose time has passed waits, it doesn't block the line
  }
  const mark = (x, v) => put("lineup", T(), { done: { [x.id]: v ? Date.now() : false } }), xp = (x, v, tick) => G.award({ items: [{ k: "l_" + x.id, a: C.AREA[x.a] ? x.a : "mind", v, n: x.t, chain: false }], tick: tick || [], say: x.t.slice(0, 40) });
  function finish(x) {
    if (x.ok) return; if (x.k === "close") { A.checkinSheet(); return; } const s = state(), last = s.done + 1 === s.all; haptic();
    if (x.k === "habit") G.toggleHabit(x.z); else if (x.k === "must") G.clearQuest(x.q); else if (x.k === "app") G.hit(x.b, x.n); else if (x.k === "side") G.doSide(); else { mark(x, true); xp(x, x.k === "block" ? 40 : 10, x.k === "block" ? ["learn"] : []); }
    if (last) setTimeout(() => { Sound.level(); Say.say(`${s.all} of ${s.all}. That's the whole line-up`, "trophy", 4000); }, 1600); A.dirty();
  }
  function reopen(x) { haptic(); if (x.k === "habit") G.toggleHabit(x.z); else if (x.k === "must") G.undoQuest(x.q); else if (x.k === "app") { if (x.b.hits[x.n]) G.hit(x.b, x.n); } else if (x.k === "side") G.doSide(); else if (x.k === "close") A.checkinSheet(); else { mark(x, false); G.unbank("l_" + x.id); Say.say("Open again", "check"); } A.dirty(); }
  function later(x) { const L = line(); if (!L) return; haptic(); const end = Math.max(...L.items.filter(y => y.id !== x.id && y.k !== "close").map(y => y.o), 1200) + .01; put("lineup", T(), { items: sort(L.items.map(y => { const { till, ...z } = y; return y.id === x.id ? { ...z, o: end, moved: true } : y.k === "close" ? { ...y, o: Math.max(y.o, end + .01), moved: true } : y; })) }); Say.say("Moved to the end of today", "swap"); }
  function drop(x) { const L = line(), was = L.items; put("lineup", T(), { items: was.filter(y => y.id !== x.id), gone: { [x.id]: true } }); Say.undo("Taken off today", () => put("lineup", T(), { items: was, gone: { [x.id]: false } })); }
  function addStop(t, m) { const L = line(); t = String(t || "").trim().slice(0, 160); if (!L || !t) return null; const c = state().cur, nx = c && L.items.find(y => y.o > c.o), x = { id: U.uid("own"), k: "own", o: !c ? 1200 : nx ? (c.o + nx.o) / 2 : c.o + 1, m: m || 15, t }; put("lineup", T(), { items: sort([...L.items, x]) }); return x; }

  /* what the button on a stop does, before you tick it off */
  function action(x) {
    const focus = (mins, more) => ({ t: `Start ${mins} minutes`, on: () => { Sound.ctx(); U.closeSheet(true); A.M.focus({ at: Date.now(), mins, label: x.t, area: C.AREA[x.a] ? x.a : "mind", ...more }); } });
    if (x.k === "habit") { if (G.back()) return null; if (x.topic) return focus(25, { tick: "learn", topic: x.topic }); const f = A.flow[x.ref]; return f && !(x.ref === "outreach" && !G.has("clients")) ? { t: f[0], on: f[1] } : null; }
    if (x.k === "block") return focus(90, { tick: "learn", ...(x.topic ? { topic: x.topic } : {}) }); if (x.k === "must" || x.k === "own") return focus(x.m || 30); if (x.k === "cards") return { t: "Start the cards", on: () => A.cards() }; if (x.k === "side") return { t: "Give me another", on: () => G.swapSide() };
    if (x.k === "app") { const u = safe(x.b.o.url); return u ? { t: "Open the advert", href: u } : { t: "See the details", on: () => A.oppSheet(x.b.o) }; } return null;
  }
  const btn = (a, cls) => a.href ? h("a", { class: "btn " + cls, href: a.href, target: "_blank", rel: "noopener" }, a.t) : h("button", { class: "btn " + cls, onclick: a.on }, a.t);
  function extra(x) { const l = []; if (x.at) l.push(`Around ${x.at}`); if (x.m) l.push(span(x.m)); if (x.k === "app" && x.b.n != null) l.push(x.b.n <= 0 ? "Closes today" : `Closes in ${plural(x.b.n, "day")}`); return l; }

  /* ================= the line-up on screen ================= */
  function drawScore(s) {
    memo($("#hScore"), [T(), s.done, s.all, s.left, s.items.map(x => [x.id, x.ok, x.a]), s.cur && s.cur.id, isLong(T())], b => fill(b,
      h("div", { class: "hscore" }, h("h1", { "aria-label": `${s.done} of ${s.all} done today` }, h("b", {}, String(s.done)), h("span", {}, "/" + s.all)), h("div", {}, h("button", { class: "date", "aria-label": "See everything about today", onclick: () => A.today() }, nice(T(), { weekday: "long", day: "numeric", month: "long" })), h("p", {}, !s.all ? "Setting out your day" : s.cur ? `${isLong(T()) ? "Long revision day. " : ""}About ${span(s.left || 1)} left` : "Everything on the line is done"))),
      h("div", { class: "segs", "aria-hidden": "true" }, s.items.map(x => h("i", { class: `a-${x.a}${x.ok ? " on" : s.cur && x.id === s.cur.id ? " is" : ""}` })))));
  }
  function drawHero(s) {
    const x = s.cur, b = $("#hHero"); if (!x) { memo(b, ["end", T(), s.all], e => { const q = G.quote(); e._id = null; e.className = "hero a-all"; fill(e, h("p", { class: "hk" }, s.all ? "End of the line" : "One moment"), h("h2", {}, s.all ? "You're finished for today" : "Setting out your day"), s.all ? h("p", { class: "hd" }, `“${q[0]}” ${q[1]}`) : null); }); return; }
    const a = action(x), ex = extra(x); memo(b, [x.id, x.t, x.d, ex, s.done, s.all, x.i, a && a.t], e => { const was = e._id; e._id = x.id; e.className = "hero a-" + x.a; fill(e, h("p", { class: "hk" }, `Stop ${x.i + 1} of ${s.all}`, ex.map(t => h("span", {}, t))), h("h2", {}, x.t), x.d ? h("p", { class: "hd" }, x.d) : null, a ? h("div", { class: "row" }, btn(a, "sub")) : null, h("div", { class: "hgo" }, h("button", { class: "btn done", onclick: () => finish(x) }, icon("check"), x.k === "close" ? "Log the day" : "Done"), h("button", { class: "btn sub", onclick: () => later(x) }, "Later"))); if (was && was !== x.id && e.animate && !calm.matches) e.animate([{ transform: "translateY(22px)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" }); });
  }
  let all = store.get("allstops", false);
  function drawLine(s) {
    const full = all || wide(), cur = s.cur, shown = full ? s.items : s.open.filter(x => !cur || x.id !== cur.id).slice(0, 4), t = $("#hLineH");
    memo(t, [full, wide(), s.all], e => fill(e, h("h2", {}, full ? "Today's line-up" : "Next up"), h("div", { class: "row" }, wide() ? null : h("button", { class: "more", onclick: () => { all = !all; store.set("allstops", all); A.dirty(); } }, full ? "Show less" : `All ${s.all}`), h("button", { class: "more", onclick: dayMenu }, "Change"))));
    const box = $("#hLine"), list = []; let p = -1; for (const x of shown) { if (full && x.p !== p) { p = x.p; list.push({ head: PARTS[p], id: "p" + p + "_" + x.i }); } list.push(x); }
    U.sync(box, list, x => x.id, (x, old) => {
      if (x.head) return old || h("p", { class: "part" }, x.head); const is = !!cur && cur.id === x.id, k = JSON.stringify([x.t, x.ok, x.at, x.m, x.i, x.a, is]); if (old && old._s === k) { old._x = x; return old; }
      const e = h("div", { class: `stop a-${x.a}${x.ok ? " ok" : ""}${is ? " is" : ""}` }, h("button", { class: "tick", "aria-pressed": String(x.ok), "aria-label": `${x.ok ? "Undo" : "Done"}: ${x.t}`, onclick: () => e._x.ok ? reopen(e._x) : finish(e._x) }, h("span", {}, x.ok ? icon("check") : String(x.i + 1))), h("button", { class: "name", onclick: () => stopSheet(e._x) }, h("b", {}, x.t), h("small", {}, x.at || (x.m ? span(x.m) : "")))); e._s = k; e._x = x; return e;
    });
  }
  function stopSheet(x) {
    const a = action(x), s = sheet(x.t, [h("p", { class: "dim" }, [x.d, extra(x).join(", ")].filter(Boolean).join(" ")), a || x.k === "must" || x.z ? h("div", { class: "stack" }, a ? btn(a, "wide") : null, x.k === "must" && !x.ok ? h("button", { class: "btn wide", onclick: () => A.planSheet(x.q) }, "Decide when") : null, x.z ? h("button", { class: "btn wide", onclick: () => A.habitSheet(x.z) }, "About this habit") : null) : null, h("div", { class: "foot" }, h("button", { class: "btn main wide", onclick: () => { s.close(); x.ok ? reopen(x) : finish(x); } }, x.k === "close" ? "Log the day" : x.ok ? "Open it again" : "Done"), x.ok ? null : h("button", { class: "btn wide", onclick: () => { s.close(); later(x); } }, "Later today"), h("button", { class: "btn wide", onclick: () => { s.close(); drop(x); } }, "Take it off today"))]);
  }
  function dayMenu() {
    const n = U.inp("st-t", "", { placeholder: "Something else to do today", maxlength: 160 }), add = () => { if (!addStop(n.value)) { n.focus(); return; } s.close(); Say.say("Added after the stop you're on", "check"); }; n.onkeydown = e => { if (e.key === "Enter") add(); };
    const s = sheet("Change today", [U.field("Add a stop", n), h("button", { class: "btn main wide", onclick: add }, "Add it"), h("div", { class: "field" }, "What kind of day is it?", U.newSeg(C.TYPES.filter(t => G.profile().types.includes(t.id)).map(t => [t.id, t.name]), G.typeNow(), v => { G.setType(v); A.dirty(); })), h("p", { class: "faint", style: "font-size:14px" }, "Changing it rebuilds the stops you haven't done."), h("button", { class: "btn wide", onclick: () => { s.close(); A.mustSheet(); } }, "Pick today's three"), h("button", { class: "btn wide", onclick: () => { s.close(); rebuild(true); Say.say("Line-up rebuilt", "check"); } }, "Rebuild the line-up")]);
  }

  /* ================= three numbers, then the boxes ================= */
  function drawStrip() {
    const b = $("#hStrip"), w = G.water(), dl = G.deadline()[0], x = G.dx(), need = G.bar(); if (!b._l) { const mk = id => h("button", { id }, h("b", { class: "n" }), h("small", {})); b._l = [mk("sXP"), mk("sWater"), mk("sDate")]; b.append(...b._l); b._l[0].onclick = () => A.today(); A.hold(b._l[1], () => G.drink(1), () => A.waterSheet()); b._l[2].onclick = () => { const d = G.deadline()[0]; !d ? A.dateSheet({}) : d.kind === "app" ? A.go("do", "apply") : A.countSheet(); }; }
    const set = (e, v, l, aria) => memo(e, [v, l, aria], q => { q.firstChild.textContent = v; q.lastChild.textContent = l; q.setAttribute("aria-label", aria); });
    set(b._l[0], C.fmtN(x), x >= need ? "XP, day lit" : `of ${need} XP`, `${x} XP today${x >= need ? ", the day is lit" : `, ${need} lights the day`}. Open today`); set(b._l[1], `${w.have}/${w.need}`, "water, tap to add", `Water, ${w.have} of ${w.need} glasses. Tap to add one, hold to change it`); set(b._l[2], !dl ? "+" : dl.n === 0 ? "Today" : plural(dl.n, "day"), !dl ? "Add a countdown" : dl.t, dl ? `${dl.t}, ${dl.n ? plural(dl.n, "day") : "today"}` : "Add a countdown");
  }
  /* the last seven days against what lights a day */
  function drawWeek() {
    const by = G.byDay(), l = Array.from({ length: 7 }, (_, i) => { const iso = C.addDays(T(), i - 6), d = by[iso] || {}, v = C.dayXP(d); return { iso, v, lit: v >= (iso === T() ? G.bar() : C.barOf ? C.barOf(d) : C.LIT) && v > 0 }; }), top = Math.max(G.bar(), ...l.map(x => x.v)), n = l.filter(x => x.lit).length;
    memo($("#hWeek"), [l, G.bar()], e => fill(e, h("div", { class: "th" }, h("h2", {}, "Last seven days"), h("button", { class: "more", onclick: () => A.go("progress", "week") }, "See the week")), h("p", { class: "note" }, `${plural(n, "day")} lit. ${C.fmtN(l.reduce((s, x) => s + x.v, 0))} XP in all.`),
      h("div", { class: "wbars", role: "img", "aria-label": l.map(x => `${nice(x.iso, { weekday: "long" })} ${x.v} XP${x.lit ? ", lit" : ""}`).join(". ") }, l.map(x => h("div", { class: x.lit ? "lit" : "" }, h("small", {}, x.v ? C.fmtN(x.v) : "0"), h("span", {}, h("i", { style: `height:${(x.v / top * 100).toFixed(1)}%` })), h("small", {}, x.iso === T() ? "Today" : nice(x.iso, { weekday: "short" }))))))); 
  }
  function drawApply() {
    const box = $("#hApply"); box.hidden = !G.has("career"); if (box.hidden) return; const every = G.apps(), l = every.filter(b => b.live && !b.sent), sent = every.filter(b => b.sent).length, pr = G.prep(); memo(box, [T(), l.map(b => [b.id, b.n, b.hits, b.o.employer, b.o.title]), sent, pr.id, pr.done], e => fill(e, h("div", { class: "th" }, h("h2", {}, "Applications"), h("button", { class: "more", onclick: () => A.go("do", "apply") }, "See all")), h("p", { class: "note" }, l.length ? `${l.length} open, ${sent} sent. Nearest deadline first.` : `Nothing open right now. This week: ${pr.t.charAt(0).toLowerCase() + pr.t.slice(1)}${pr.done ? ", done" : ""}.`),
      l.length ? h("div", { class: "apps" }, l.slice(0, 5).map(b => h("button", { class: b.n != null && b.n < 15 ? "soon" : "", onclick: () => A.oppSheet(b.o) }, h("span", { class: "n dl" }, b.n == null ? "–" : String(b.n), h("small", {}, b.n == null ? "no date" : b.n === 1 ? "day" : "days")), h("span", {}, h("b", {}, b.o.employer || b.o.title), b.o.employer ? h("small", {}, b.o.title) : null, h("span", { class: "pips", role: "img", "aria-label": `${b.hits.filter(Boolean).length} of 4 steps done` }, b.hits.map(x => h("i", { class: x ? "on" : "" }))))))) : h("button", { class: "btn wide", onclick: () => l.length || pr.done ? A.oppSheet({}) : A.prepSheet() }, pr.done ? "Add an application" : "Open this week's step")));
  }
  function drawRevise() {
    const box = $("#hRevise"); box.hidden = !G.has("study"); if (box.hidden) return; const p = G.profile().exam || {}, sp = C.studyPlan(G.topics(), T(), p.date), n = C.isIso(p.date) ? Math.max(0, C.diff(T(), p.date)) : null, k = G.deck().list.length, next = Array.from({ length: 7 }, (_, i) => C.addDays(T(), i));
    memo(box, [T(), sp.solid, sp.all, n, k, p.name, next.map(isLong)], e => fill(e, h("div", { class: "th" }, h("h2", {}, p.name || "Revision"), h("button", { class: "more", onclick: () => A.go("do", "study") }, "Topics")), h("div", { class: "rv" }, h("div", {}, h("b", { class: "n" }, n == null ? "–" : String(n)), h("small", {}, "days to go")), h("div", {}, h("b", { class: "n" }, String(sp.solid)), h("small", {}, `of ${sp.all} topics`)), h("div", {}, h("b", { class: "n" }, String(k)), h("small", {}, "cards due"))),
      h("div", { class: "wk", role: "group", "aria-label": "Long revision days this week" }, next.map(d => h("button", { "aria-pressed": String(isLong(d)), "aria-label": `${nice(d)}, ${isLong(d) ? "long revision day" : "normal day"}`, onclick: () => { haptic(); put("hub", "revise", { days: { [d]: !isLong(d) } }); A.dirty(); } }, h("small", {}, d === T() ? "Today" : nice(d, { weekday: "short" })), h("b", {}, isLong(d) ? "Long" : "–")))), h("p", { class: "note" }, "Tap a day to make it a long one: eight 90-minute blocks with breaks.")));
  }

  function render() { if (G.holding()) return; ensure(); const s = state(); drawScore(s); drawHero(s); drawLine(s); drawStrip(); drawWeek(); drawApply(); drawRevise(); }
  function init(el) {
    A.topbar(); const t = (id, l) => h("section", { id, class: "box", "aria-label": l });
    fill(el, h("div", { class: "hub" }, h("div", { class: "lane" }, h("header", { id: "hScore" }), h("section", { id: "hHero", class: "hero", "aria-label": "Do this now", "aria-live": "polite" }), h("section", { class: "ln", "aria-label": "Today's line-up" }, h("div", { id: "hLineH", class: "th" }), h("div", { id: "hLine" }))), h("div", { class: "side" }, h("div", { id: "hStrip" }), h("div", { class: "two2" }, h("div", { class: "col" }, t("hWeek", "Last seven days"), t("hRevise", "Revision")), h("div", { class: "col" }, t("hApply", "Applications"))))));
  }
  A.screens.now = { render, init, shape: () => { } }; A.lineup = { state, build, rebuild, finish, reopen, later, drop, addStop, isLong };
})();

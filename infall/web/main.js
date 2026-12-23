/* main.js: moving between screens, the plus menu, links from the widgets, and starting up. */
(function () {
  "use strict";
  const A = window.App, G = window.G, U = window.UI, C = window.Core, P = window.Packs, K = window.Store, { S, T, day, put } = G, { $, $$, h, fill, icon, plural, Say, sheetOpen } = U, { Stage, Fx, Sound, haptic, calm, wide, store, grabbable } = window.FX, APP = window.APP || {};
  const TABS = ["now", "do", "travel", "progress"], ALL = [...TABS, "you"], OLD = { quests: "do", rank: "progress", log: ["progress", "body"], life: "travel", ...((window.APP || {}).old || {}) }; let menu = null, raf = 0;
  const lens = { x: 0, v: 0, raf: 0 };
  A.name = APP.name || "HQ";

  /* ================= drawing ================= */
  A.dirty = () => { G.clear(); if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
  function render() {
    if (!A.ready || G.holding()) return; G.clear(); const p = G.profile(); C.city = (S.player && S.player.city) || null; C.home = p.home && Number.isFinite(p.home.lat) ? p.home : null; A.look(); A.drawTop(); const travel = $("#dock [data-tab=travel] span"); travel.textContent = G.has("travel") ? "Travel" : "Life"; A.screens[A.tab].render(); U.light(); onscroll(); clearTimeout(sumT); sumT = setTimeout(summary, 3000);
  }
  A.look = () => { if (Stage.force) return; const l = G.level().rank, sk = S.player && S.player.skin; Stage.look = sk != null && sk <= l ? sk : l; };
  A.render = render;
  function onscroll() { const e = $("#edge"), left = document.documentElement.scrollHeight - innerHeight - scrollY; e.classList.toggle("on", scrollY > 10); e.classList.toggle("below", left > 14); }

  /* ================= between screens: the camera flies, what's on it falls in ================= */
  function moveLens(now) {
    const b = $(`#dock [data-tab=${A.tab}]`), el = $("#lens"); el.style.opacity = b ? 1 : 0; if (!b) return; const tx = b.offsetLeft, tw = b.offsetWidth; el.style.width = tw + "px"; if (now || calm.matches || Stage.slow) { lens.x = tx; el.style.transform = `translateX(${tx}px)`; return; } cancelAnimationFrame(lens.raf); let last = 0;
    const f = t => { const dt = Math.min(.034, last ? (t - last) / 1000 : .016); last = t; lens.v += (310 * (tx - lens.x) - 24 * lens.v) * dt; lens.x += lens.v * dt; const s = Math.min(.5, Math.abs(lens.v) / 1700); el.style.transform = `translateX(${lens.x.toFixed(2)}px) scale(${(1 + s).toFixed(3)},${(1 - s * .3).toFixed(3)})`; if (Math.abs(lens.v) > 2 || Math.abs(tx - lens.x) > .3) lens.raf = requestAnimationFrame(f); else { lens.x = tx; el.style.transform = `translateX(${tx}px)`; } }; lens.raf = requestAnimationFrame(f);
  }
  A.pane = {};                                      // the open part of each screen: {do: "quests", ...}
  A.go = (to, pane, silent) => {
    if (Array.isArray(to)) [to, pane] = to; if (OLD[to]) return A.go(OLD[to], null, silent); if (!ALL.includes(to)) return; if (pane) { A.pane[to] = pane; const x = A.screens[to]; if (x.show) x.show(pane); }
    U.closeSheet(); if (to === A.tab) { scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); render(); return; } const old = $("#" + A.tab), nw = $("#" + to), from = A.tab; A.tab = to; $$("#dock [role=tab]").forEach(b => { const on = b.dataset.tab === to; b.setAttribute("aria-selected", String(on)); b.tabIndex = on || (to === "you" && b.dataset.tab === "now") ? 0 : -1; b.classList.toggle("pop", on); }); moveLens(silent); if (!silent) { haptic(); Sound.tick(); }
    const swap = () => { old.hidden = true; nw.hidden = false; old.style.cssText = ""; scrollTo(0, 0); render(); onscroll(); Stage.go(to); U.light(); if (A.screens[from] && A.screens[from].leave) A.screens[from].leave(); if (A.screens[to].enter) A.screens[to].enter(); if (!silent) U.arrive(pieces(nw)); };
    if (silent || calm.matches || Stage.slow || !old.animate) swap(); else { const H = Stage.hole(), r = old.getBoundingClientRect(); old.style.transformOrigin = `${H.x - r.left}px ${H.y - r.top}px`; old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.72)" }], { duration: 190, easing: "cubic-bezier(.5,0,.9,.5)", fill: "forwards" }).onfinish = e => { swap(); e.target.cancel(); }; }
  };
  const pieces = v => $$(":scope>*,:scope>.flow>*,:scope .pane:not([hidden])>*", v).filter(e => !e.matches(".flow,.pane") && e.offsetParent && e.getBoundingClientRect().top < innerHeight).slice(0, 12);

  function dock() {
    const t = $("#dock"); let drag = null; const tabAt = x => $$("[role=tab]", t).find(b => { const r = b.getBoundingClientRect(); return x >= r.left && x < r.right; });
    t.addEventListener("pointerdown", e => { const b = e.target.closest("[role=tab]"); if (b) drag = { x: e.clientX, moved: false, over: b.dataset.tab }; });
    t.addEventListener("pointermove", e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) > 10 && !drag.moved) { drag.moved = true; t.setPointerCapture(e.pointerId); } if (!drag.moved) return; const b = tabAt(e.clientX); if (b && b.dataset.tab !== drag.over) { drag.over = b.dataset.tab; haptic(); const keep = A.tab; A.tab = drag.over; moveLens(); A.tab = keep; } });
    const end = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { if (d.over !== A.tab) A.go(d.over); else moveLens(); t._sup = true; setTimeout(() => t._sup = false, 50); } }; t.addEventListener("pointerup", end); t.addEventListener("pointercancel", end);
    t.addEventListener("click", e => { const b = e.target.closest("[role=tab]"); if (b && !t._sup) A.go(b.dataset.tab); }); t.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const n = TABS[(Math.max(0, TABS.indexOf(A.tab)) + d + 4) % 4]; A.go(n); $(`[data-tab=${n}]`, t).focus(); } });
    $("#plus").onclick = () => menu ? menu() : openMenu(); addEventListener("resize", () => moveLens(true)); moveLens(true);
  }
  function openMenu() {
    haptic(); Sound.tick(); const items = [["quests", "Quest", () => A.questSheet({}), "money"], ["camera", "Photo", () => A.journalSheet(), "mind"], ["water", "Water", () => G.drink(1), "career"], ["clock", "Focus", () => A.M.focusSheet({}), "mind"], ["wallet", "Spend", () => A.spendSheet(), "money"], ["note", "Thought", () => A.captureSheet(), "mind"], G.has("career") ? ["bag", "Application", () => A.oppSheet({}), "career"] : ["flag", "Countdown", () => A.dateSheet({}), "career"], ["wind", "Breathe", () => A.M.breathe(), "body"], G.has("clients") ? ["send", "Messages sent", () => A.go("do", "clients"), "money"] : null, A.canAsk && A.canAsk() ? ["ask", "Ask Claude", () => A.ask(), "all"] : null].filter(Boolean);
    const veil = h("div", { id: "menuveil", onclick: () => close() }), m = h("div", { id: "menu", role: "menu" }, items.map(([i, l, f, a]) => h("button", { role: "menuitem", class: "a-" + a, onclick: () => { close(); f(); } }, h("span", {}, icon(i)), l)));
    const key = e => { if (e.key === "Escape") close(); }, close = () => { if (!menu) return; menu = null; $("#plus").setAttribute("aria-expanded", "false"); document.removeEventListener("keydown", key); m.classList.add("out"); veil.remove(); setTimeout(() => m.remove(), 190); }; menu = close; $("#plus").setAttribute("aria-expanded", "true"); document.addEventListener("keydown", key); document.body.append(veil, m);
    if (!calm.matches && m.animate) { const r = $("#plus").getBoundingClientRect(); [...m.children].forEach((b, i) => { const q = b.getBoundingClientRect(), x = r.left + r.width / 2 - q.left - q.width / 2, y = r.top + r.height / 2 - q.top - 28; b.animate([{ opacity: 0, transform: `translate(${x}px,${y}px) scale(.2)` }, { opacity: 1, transform: "none" }], { duration: 460, delay: i * 18, easing: "cubic-bezier(.2,1.25,.4,1)", fill: "backwards" }); }); } $("button", m).focus({ preventScroll: true });
  }
  A.busy = () => sheetOpen() || !!menu || document.body.classList.contains("away") || !!$(".cine"); A.whenFree = f => A.busy() || G.holding() ? setTimeout(() => A.whenFree(f), 700) : f();   // big moments wait their turn, never over typing

  /* ================= links from the widgets ================= */
  function link() {
    const raw = location.hash, x = C.readHand(raw); if (!x) {
      const [t, p] = raw.slice(1).split("-"); if (!t) return; if (OLD[t]) A.go(OLD[t], null, true); else if (ALL.includes(t)) A.go(t, p || null, true); else { const f = { add: () => A.questSheet({}), focus: () => A.M.focusSheet({}), water: () => G.drink(1), breathe: () => A.M.breathe(), photo: () => A.journalSheet(), workout: () => A.M.workouts(), cards: () => A.cards(), log: () => A.checkinSheet(), today: () => A.today(), side: () => A.sideSheet() }[t]; if (f) { try { history.replaceState(null, "", "#now"); } catch (e) { } setTimeout(f, A.up ? 90 : 700); } } return;
    }
    try { history.replaceState(null, "", "#now"); } catch (e) { } if (x.wx) { S.weather = { ...x.wx, at: Date.now(), place: C.place().name }; K.set("weather/latest", S.weather); }
    const today = x.iso === C.isoIn(new Date(), C.zone()) || x.iso === T(); if (!today) { A.dirty(); return; } const hs = G.habits().filter(y => x.d.includes(y.id) && !y.done).map(y => y.id), ms = G.musts(), qs = [...new Set(x.t)].map(id => ms.items.find(y => y.taskId === id) || S.tasks.find(t => t.id === id)).filter(Boolean).map(t => G.model(t, ms.items.includes(t))).filter(o => !o.done), w = G.water(), add = Math.max(0, x.water - w.have), side = x.d.includes("side") && !G.side().done, n = hs.length + qs.length + (add ? 1 : 0) + (side ? 1 : 0); if (!n) { A.dirty(); return; }
    setTimeout(() => { if (add) G.drink(add); if (side) G.doSide(); if (hs.length || qs.length) G.award({ items: qs.map(o => ({ k: o.key, a: o.area, v: o.xp, n: o.main, chain: false })), tick: hs, patch: qs.some(o => ms.items.some(y => y.taskId && o.task && y.taskId === o.task.id)) ? { top3: ms.items.map(y => qs.some(o => o.task && o.task.id === y.taskId) ? { ...y, done: true } : { ...y }), picked: true } : null, also: () => qs.forEach(o => o.task && put("tasks", o.task.id, { done: true, doneAt: T() })), say: `${plural(n, "tick")} from your widget` }); }, 1300);
  }
  /* a few numbers for the widgets, which can't see this page */
  let sumT = 0;
  function summary() {
    if (!A.ready || !K.kind || K.kind === "none" || document.body.classList.contains("away")) return; const l = G.level(), sk = S.player && S.player.skin, st = G.streak(), dl = G.deadline().slice(0, 4).map(x => ({ t: String(x.t).slice(0, 60), n: x.n, date: C.addDays(T(), x.n) })), nx = G.ideas()[0], ln = A.lineup.state();
    const o = { level: l.n, rank: l.rank, look: sk != null && sk <= l.rank ? sk : l.rank, name: l.name + " " + C.DIV[l.div], into: l.into, need: l.need, streak: st.run, shields: st.shields, day: T(), xp: G.dx(), bar: G.bar(), type: G.typeNow(), dailies: G.habits().slice(0, 6).map(d => ({ id: d.id, label: d.short, icon: d.icon, done: d.done })), quests: G.musts().items.map(x => G.model(x, true)).filter(x => x.task).map(x => ({ id: x.task.id, text: x.main.slice(0, 90), done: x.done })), side: { text: G.side().t, done: G.side().done }, water: G.water(), dates: dl, next: nx ? { kind: nx.kind, id: String(nx.id) } : null, line: { done: ln.done, all: ln.all, text: ln.cur ? ln.cur.t.slice(0, 90) : "", habit: ln.cur && ln.cur.k === "habit" ? ln.cur.ref : "" }, place: (({ name, lat, lon }) => ({ name, lat, lon }))(C.place()) }, k = JSON.stringify(o); if (store.get("sum", "") === k) return; store.set("sum", k); K.set("player/widget", { ...o, at: new Date().toISOString() });
  }

  /* ================= starting up ================= */
  const FACTS = ["That arch is the back of the disc, bent over the top", "The bright side is coming at you at half light speed", "The thin ring is light that went right round it", "Time runs slower the closer you get", "Past the ring, nothing gets back out", "Drag it to look around"];
  A.tapHole = () => { const H = Stage.hole(); haptic(); Sound.land(1); Stage.boom(.7); Fx.burst(H.x, H.y, 30, "#fff", 380); A.fact = (A.fact ?? Math.floor(Math.random() * 6)) + 1; Say.say(FACTS[A.fact % FACTS.length], "now", 3200); };
  function start(hot) {
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ tab: A.tab, pane: { ...A.pane } })); Object.assign(A.pane, (hot && hot.pane) || {});
    U.moonDefs(); Fx.init(); Stage.init(); dock(); for (const k of ALL) { const x = A.screens[k]; if (x.init) x.init($("#" + k)); } $$(".hole").forEach(e => grabbable(e, () => e.querySelector(".core") ? A.today() : A.tapHole())); Stage.measure(); Stage.warp = calm.matches ? 0 : 1; Stage.onframe = n => { const x = A.screens[A.tab]; if (x && x.frame && A.ready) x.frame(n); };
    addEventListener("scroll", onscroll, { passive: true }); addEventListener("hashchange", link); addEventListener("resize", () => A.dirty()); setInterval(() => { if (!document.hidden) A.dirty(); }, 30000); document.addEventListener("visibilitychange", () => { if (!document.hidden) A.dirty(); });
    document.addEventListener("keydown", e => { if (e.metaKey || e.ctrlKey || e.altKey || A.busy() || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; const n = +e.key; if (n >= 1 && n <= 4) A.go(TABS[n - 1]); else { const f = { n: () => A.questSheet({}), c: () => A.captureSheet(), f: () => A.M.focusSheet({}), "/": () => A.canAsk() && A.ask() }[e.key]; if (f) { e.preventDefault(); f(); } } });
    addEventListener("claude:export", e => { try { e.detail.setRows("#do", S.tasks.map(t => { const o = G.model(t); return { Quest: o.text, Size: o.tier, Part: o.venture, Done: t.done ? "yes" : "no" }; })); } catch (x) { } });
    connect(hot || {});
  }
  async function connect(hot) {
    const ok = await K.open({ changed: () => { if (A.ready) A.dirty(); }, failed: e => Say.say(G.errText(e), "x", 3200) }).catch(() => false); if (!ok) { offline(); return; }
    A.ready = true; setTimeout(() => A.up = true, 1500); G.clear(); document.body.classList.remove("boot"); A.connected(); if (G.fresh()) { A.go("now", null, true); render(); A.M.setup(); return; }
    if (S.player && !S.player.created) G.putPlayer({ v: 2, created: T() }); if (ALL.includes(hot.tab) && hot.tab !== "now") A.go(hot.tab, null, true); render(); Stage.measure(); moveLens(true); requestAnimationFrame(() => { Stage.measure(); A.screens.now.shape(); U.light(); if (!hot.tab) U.arrive(pieces($("#" + A.tab)), 34, 60); });
    const f = store.get("focus", null); if (f && Date.now() - f.at < f.mins * 6e4 + 36e5) A.M.focus(f); else { link(); setTimeout(() => { if (A.checkPlates) A.checkPlates(); A.whenFree(() => A.M.welcome()); }, 1800); }
  }
  function offline() { document.body.classList.remove("boot"); $("#dock").hidden = $("#top").hidden = true; Stage.look = 8; fill($("#now"), h("div", { class: "offline" }, h("h1", { class: "dis", style: "font-size:34px" }, A.name), h("p", { style: "margin-top:12px" }, APP.local ? "This device isn't letting the app save anything. Close any private browsing window, or free up some space, then open it again." : "Open this in the Claude app, signed in, and everything you've saved loads here."))); }
  window.HQ = { A, G, S, C, render };
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();

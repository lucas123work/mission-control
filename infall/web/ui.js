/* ui.js: the pieces every screen is built from. Text from outside only ever goes in as text, never as markup. */
(function () {
  "use strict";
  const C = window.Core, F = window.FX, { Stage, Fx, Sound, haptic, store, calm, wide } = F;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg", ML = "http://www.w3.org/1998/Math/MathML";
  function build(e, p, kids) {
    for (const k in p) { const v = p[k]; if (v == null || v === false) continue; if (k === "class") e.setAttribute("class", v); else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "value" && "value" in e) e.value = v; else e.setAttribute(k, v === true ? "" : v); }
    e.append(...kids.flat(4).filter(x => x != null && x !== false && x !== "")); return e;
  }
  const h = (t, p = {}, ...kids) => build(document.createElement(t), p, kids);
  const svg = (t, p = {}, ...kids) => build(document.createElementNS(NS, t), p, kids);
  const fill = (el, ...kids) => { el.replaceChildren(...kids.flat(4).filter(x => x != null && x !== false && x !== "")); return el; };
  const icon = (id, c) => { const s = svg("svg", { class: "ic" + (c ? " " + c : ""), viewBox: "0 0 24 24", "aria-hidden": "true" }), u = svg("use"); u.setAttribute("href", "#i-" + ($("#i-" + id) ? id : "star")); s.append(u); return s; };
  /* draw again only when what it shows has changed */
  const memo = (el, key, draw) => { if (!el) return; const k = typeof key === "string" ? key : JSON.stringify(key); if (el._k === k) return; el._k = k; draw(el); };
  const plural = (n, w, many) => `${typeof n === "number" ? C.fmtN(n) : n} ${n === 1 ? w : many || w + "s"}`;
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const nice = (iso, o) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", ...(o || { weekday: "short", day: "numeric", month: "short" }) });
  const near = (iso, t) => { const n = C.diff(t, iso); return n === 0 ? "today" : n === -1 ? "yesterday" : n === 1 ? "tomorrow" : n < 0 && n > -7 ? `${-n} days ago` : nice(iso, { day: "numeric", month: "short" }); };
  const safe = u => /^https:\/\//i.test(u || "") ? u : null;
  const say1 = s => s ? s[0].toUpperCase() + s.slice(1) : "";
  const money = (v, cur, o = {}) => { try { return new Intl.NumberFormat("en-GB", { style: "currency", currency: cur || "GBP", currencyDisplay: "narrowSymbol", maximumFractionDigits: Math.abs(v) >= 100 || Number.isInteger(+v.toFixed(2)) ? 0 : 2, ...o }).format(v); } catch (e) { return C.fmtN(v) + " " + (cur || ""); } };
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const clock = s => { s = Math.max(0, Math.round(s)); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  /* ================= moons: how lit they are is how far you got ================= */
  function moonD(f, r) { f = C.clamp(f, 0, 1); if (f <= .004) return ""; if (f >= .996) return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`; const b = Math.abs(1 - 2 * f) * r; return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${b.toFixed(2)} ${r} 0 0 ${f < .5 ? 0 : 1} 0 ${-r}Z`; }
  function moon(f, o = {}) {                       // o: {area, r}. Dark, rough and rimmed until it is lit
    const r = o.r || 24, a = o.area || "all", g = svg("svg", { viewBox: "-30 -30 60 60" });
    g.append(svg("circle", { r, fill: "url(#dark-moon)", stroke: `var(--c,var(--acc))`, "stroke-opacity": f >= .996 ? 0 : .5, "stroke-width": 1.4 }));
    if (f > .004) g.prepend(svg("circle", { r: 29.5, fill: `url(#glow-${a})`, opacity: (.25 + f * .5).toFixed(2) }));
    g.append(svg("path", { d: moonD(f, r), fill: `url(#lit-${a})` }), svg("g", { fill: "#000", opacity: f >= .996 ? .1 : .16 }, svg("circle", { cx: -r * .38, cy: -r * .3, r: r * .2 }), svg("circle", { cx: r * .3, cy: r * .36, r: r * .27 }), svg("circle", { cx: r * .42, cy: -r * .42, r: r * .12 }), svg("circle", { cx: -r * .34, cy: r * .46, r: r * .12 }))); return g;
  }
  function moonDefs() {
    const mk = (id, a, b, c) => svg("radialGradient", { id, cx: .36, cy: .32, r: .82 }, svg("stop", { offset: 0, "stop-color": a }), svg("stop", { offset: .5, "stop-color": b }), svg("stop", { offset: 1, "stop-color": c })), gl = (id, c) => svg("radialGradient", { id }, svg("stop", { offset: .55, "stop-color": c, "stop-opacity": .75 }), svg("stop", { offset: 1, "stop-color": c, "stop-opacity": 0 }));
    const d = svg("defs", {}, mk("dark-moon", "#262a3d", "#131625", "#090b14"), mk("lit-money", "#fff3cf", "#ffc861", "#a2690f"), mk("lit-body", "#ffe0dc", "#ff8094", "#a02b43"), mk("lit-career", "#eaf2ff", "#82b2ff", "#2c59b8"), mk("lit-mind", "#e6fff6", "#52dfba", "#0f7d64"), svg("radialGradient", { id: "lit-all", cx: .36, cy: .32, r: .82 }, svg("stop", { offset: 0, "stop-color": "#fff" }), svg("stop", { offset: .55, "stop-color": "var(--acc)" }), svg("stop", { offset: 1, "stop-color": "var(--deep)" })),
      gl("glow-money", "#ffc861"), gl("glow-body", "#ff8094"), gl("glow-career", "#82b2ff"), gl("glow-mind", "#52dfba"), gl("glow-all", "var(--acc)"), svg("linearGradient", { id: "ringg", x1: 0, y1: 0, x2: 1, y2: 1 }, svg("stop", { offset: 0, "stop-color": "#fff" }), svg("stop", { offset: 1, "stop-color": "var(--acc)" })), svg("linearGradient", { id: "edgeg", x1: 0, y1: 0, x2: 0, y2: 1 }, svg("stop", { offset: 0, "stop-color": "color-mix(in srgb,var(--acc) 70%,#fff)" }), svg("stop", { offset: .34, "stop-color": "color-mix(in srgb,var(--acc) 40%,#1c2033)" }), svg("stop", { offset: 1, "stop-color": "#1b1e2e" })), svg("linearGradient", { id: "wetg", x1: 0, y1: 0, x2: 0, y2: 1 }, svg("stop", { offset: 0, "stop-color": "#4aa8ff", "stop-opacity": .62 }), svg("stop", { offset: 1, "stop-color": "#1b4fd0", "stop-opacity": .3 })));
    document.body.append(svg("svg", { width: 0, height: 0, style: "position:absolute", "aria-hidden": "true" }, d));
  }

  /* ================= plates: every box knows where the light is, and its edge can fill up ================= */
  function light() {                                // --lx and --ly: the hole, seen from each plate
    const H = Stage.anchor || { x: innerWidth / 2, y: innerHeight * .25 }, off = scrollY, list = $$(".view:not([hidden]) .plate"), pos = [];
    for (const el of list) { const r = el.getBoundingClientRect(); pos.push([el, H.x - r.left, H.y - (r.top + off)]); }
    for (const [el, x, y] of pos) { const k = Math.round(x) + "," + Math.round(y); if (el._l === k) continue; el._l = k; el.style.setProperty("--lx", Math.round(x) + "px"); el.style.setProperty("--ly", Math.round(Math.max(-460, y)) + "px"); }
  }
  /* the outline of a rounded box, starting in the middle of the top edge. bite is a round cut that follows the ring above */
  function outline(w, H, r, bite) {
    r = Math.min(r, w / 2, H / 2); const f = v => +v.toFixed(2);
    if (!bite) return `M${f(w / 2)} 0H${f(w - r)}A${r} ${r} 0 0 1 ${f(w)} ${r}V${f(H - r)}A${r} ${r} 0 0 1 ${f(w - r)} ${f(H)}H${r}A${r} ${r} 0 0 1 0 ${f(H - r)}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
    const { d, R } = bite, k = 11, cy = d - R, x = Math.sqrt(Math.max(0, (R + k) * (R + k) - (k - cy) * (k - cy))), tx = x * R / (R + k), ty = cy + (k - cy) * R / (R + k), m = w / 2;   // d: how deep, R: the ring's radius, k: how soft the lips are
    return `M${f(m)} ${f(d)}A${f(R)} ${f(R)} 0 0 0 ${f(m + tx)} ${f(ty)}A${k} ${k} 0 0 1 ${f(m + x)} 0H${f(w - r)}A${r} ${r} 0 0 1 ${f(w)} ${r}V${f(H - r)}A${r} ${r} 0 0 1 ${f(w - r)} ${f(H)}H${r}A${r} ${r} 0 0 1 0 ${f(H - r)}V${r}A${r} ${r} 0 0 1 ${r} 0H${f(m - x)}A${k} ${k} 0 0 1 ${f(m - tx)} ${f(ty)}A${f(R)} ${f(R)} 0 0 0 ${f(m)} ${f(d)}Z`;
  }
  const watch = "ResizeObserver" in window ? new ResizeObserver(l => { for (const e of l) if (e.target._rim) e.target._rim(); }) : null;
  function rim(el, frac, o = {}) {                  // frac 0 to 1, drawn on the edge itself
    let s = el._svg; if (!s) { s = el._svg = svg("svg", { class: "rim", "aria-hidden": "true" }, svg("path", { class: "r2", pathLength: 100 }), svg("path", { class: "r1", pathLength: 100 })); el.append(s); if (watch) watch.observe(el); }
    el._rim = () => { const w = el.offsetWidth, H = el.offsetHeight; if (!w || !H) return; const rr = o.r || parseFloat(getComputedStyle(el).borderTopLeftRadius) || 24, p = outline(w, H, rr, o.bite && o.bite()); s.setAttribute("viewBox", `0 0 ${w} ${H}`); for (const x of s.querySelectorAll(".r1,.r2")) x.setAttribute("d", p); if (o.onpath) o.onpath(p, w, H); };
    el._rim(); const v = C.clamp(frac, 0, 1) * 100; for (const x of s.querySelectorAll(".r1,.r2")) x.style.strokeDasharray = `${v.toFixed(2)} 200`; s.classList.toggle("off", v < .4); return el;
  }
  /* the edge closes, then the box is gone */
  const shut = el => { if (!el._svg || calm.matches || Stage.slow) return Promise.resolve(); el.classList.add("shut"); el._svg.classList.remove("off"); for (const x of el._svg.querySelectorAll(".r1,.r2")) x.style.strokeDasharray = "100 200"; return new Promise(ok => setTimeout(ok, 230)); };

  /* ================= messages ================= */
  const Say = {
    t: 0, q: [], say(text, ic, ms = 2200) { this.q.push({ text, ic: ic || "star", ms }); if (!this.on) this.next(); },
    undo(text, fn) { this.act(text, "Undo", fn, "check"); },
    act(text, act, fn, ic) { this.q.unshift({ text, ic: ic || "star", ms: 7000, act, fn }); clearTimeout(this.t); this.next(); },
    next() {
      const el = $("#toast"), m = this.cur = this.q.shift(); clearTimeout(this.t); if (!m) { this.on = false; el.classList.remove("on"); return; } this.on = true;
      const show = () => { fill(el, icon(m.ic), h("span", {}, m.text), m.act ? h("button", { onclick: () => { m.fn(); this.next(); } }, m.act) : null); el.classList.add("on"); }; if (el.classList.contains("on") && !calm.matches) { el.classList.remove("on"); setTimeout(show, 200); } else show();
      const live = $("#live"); live.textContent = ""; setTimeout(() => live.textContent = m.text, 60); this.t = setTimeout(() => this.next(), this.q.length && !m.act ? Math.min(m.ms, 1500) : m.ms);
    }, clear() { this.q = []; this.next(); }
  };

  /* ================= sheets ================= */
  const drafts = {}, draft = (k, v) => v === undefined ? drafts[k] : v === null ? (delete drafts[k], null) : (drafts[k] = v); let up = null;
  function sheet(title, nodes, o = {}) {
    closeSheet(true); const back = document.activeElement, veil = h("div", { class: "veil", onclick: () => close() }), grab = h("div", { class: "grab" }), body = h("div", { class: "in" }, nodes);
    const el = h("section", { class: "sheet" + (o.tall ? " tall" : ""), role: "dialog", "aria-modal": "true", "aria-label": title }, grab, h("div", { class: "hd0" }, h("h2", {}, title), h("button", { class: "x-btn", "aria-label": "Close", onclick: () => close() }, icon("x"))), body);
    if (o.save) body.append(h("div", { class: "foot" }, h("button", { class: "btn main wide", onclick: async e => { const b = e.currentTarget; if (b._busy) return; b._busy = true; try { if (await o.save() !== false) close(); } finally { b._busy = false; } } }, o.label || "Save"), o.del ? h("button", { class: "btn wide bad", onclick: e => { const b = e.currentTarget; if (b._arm) { o.del(); close(); } else { b._arm = 1; b.textContent = "Tap again to delete"; haptic(); } } }, o.delLabel || "Delete") : null));
    let y0 = null, dy = 0, t0 = 0; grab.addEventListener("pointerdown", e => { y0 = e.clientY; t0 = e.timeStamp; dy = 0; grab.setPointerCapture(e.pointerId); el.style.transition = "none"; el.style.animation = "none"; });
    grab.addEventListener("pointermove", e => { if (y0 == null) return; dy = Math.max(-14, e.clientY - y0); el.style.transform = `translate(-50%,calc(${wide() ? "50% + " : ""}${dy}px))`; veil.style.opacity = 1 - Math.max(0, dy) / 600; });
    const drop = e => { if (y0 == null) return; const v = dy / Math.max(1, e.timeStamp - t0); y0 = null; el.style.transition = "transform .4s var(--soft)"; if (dy > 130 || v > .55) close(); else { el.style.transform = ""; veil.style.opacity = ""; } }; grab.addEventListener("pointerup", drop); grab.addEventListener("pointercancel", drop);
    const vv = window.visualViewport, fit = () => { if (wide() || !vv) return; const k = Math.max(0, innerHeight - vv.height - vv.offsetTop); el.style.bottom = k + "px"; el.style.maxHeight = `calc(${vv.height}px - var(--st) - 12px)`; }; if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
    const key = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } if (e.key === "Tab") { const f = $$("button,input,select,textarea,a[href]", el).filter(x => !x.disabled && x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } } }; document.addEventListener("keydown", key, true);
    const close = now => { if (up !== close) return; up = null; document.removeEventListener("keydown", key, true); if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); } if (o.closed) o.closed(); el.classList.add("out"); veil.style.opacity = 0; setTimeout(() => { el.remove(); veil.remove(); }, now ? 0 : 330); if (back && back.isConnected) back.focus({ preventScroll: true }); }; up = close;
    document.body.append(veil, el); fit(); const f = o.focus && $(o.focus, el); if (f) setTimeout(() => f.focus({ preventScroll: true }), wide() ? 60 : 320); else $(".x-btn", el).focus({ preventScroll: true }); return { el, body, close };
  }
  const closeSheet = now => { if (up) up(now); }, sheetOpen = () => !!up;
  const field = (l, ...i) => h("label", { class: "field" }, l, i);
  const inp = (id, v = "", a = {}) => { const e = h("input", { id, autocomplete: "off", ...a }); e.value = v ?? ""; return e; };
  const area = (id, v = "", a = {}) => { const e = h("textarea", { id, ...a }); e.value = v ?? ""; return e; };
  const pick = (id, opts, v) => { const e = h("select", { id }, opts.map(([k, l]) => h("option", { value: k }, l))); e.value = v ?? opts[0][0]; return e; };
  const chips = (opts, val, on, many) => { const box = h("div", { class: "picks", role: "group" }); const draw = v => fill(box, ...opts.map(([k, l, ic]) => { const is = many ? v.includes(k) : k === v; return h("button", { type: "button", class: "chip", "aria-pressed": String(is), onclick: () => { haptic(); const n = many ? is ? v.filter(x => x !== k) : [...v, k] : k; const r = on(n); if (r !== false) draw(n); } }, ic ? icon(ic) : null, l); })); draw(val); return box; };
  /* a value kept while a sheet is closed by mistake */
  const kept = (el, key) => { if (draft(key) != null) el.value = draft(key); el.addEventListener("input", () => draft(key, el.value)); return el; };
  function seg(box, opts, val, on, label) {
    if (!box.querySelector(".thumb")) { box.prepend(h("i", { class: "thumb" })); box._t = true; if (label) box.setAttribute("aria-label", label); box.setAttribute("role", "group"); }
    const k = JSON.stringify(opts); if (box._o !== k) { box._o = k; $$("button", box).forEach(b => b.remove()); opts.forEach(([id, l]) => box.append(h("button", { type: "button", "data-k": id, onclick: () => { if (box._v !== id) { haptic(); Sound.tick(); box._on(id); } } }, l))); }
    box._on = on; box._v = val; const put = () => { const b = $$("button", box).find(x => x.dataset.k === String(val)), t = box.querySelector(".thumb"); $$("button", box).forEach(x => x.setAttribute("aria-pressed", String(x === b))); if (!b || !b.offsetWidth) return; t.style.width = b.offsetWidth + "px"; t.style.transform = `translateX(${b.offsetLeft}px)`; };
    put(); requestAnimationFrame(put); return box;
  }
  const newSeg = (opts, val, on, cls) => { const b = h("div", { class: "seg" + (cls ? " " + cls : "") }), self = v => { seg(b, opts, v, x => { self(x); on(x); }); }; self(val); return b; };
  function stepper(val, o = {}) {                    // o: {min, max, step, fmt, sub, on, label}
    const st = o.step || 1, b = h("b", {}), sub = h("span", {}), box = h("div", { class: "step", role: "group", "aria-label": o.label || "" }); let v = val;
    const show = () => { b.textContent = o.fmt ? o.fmt(v) : C.fmtN(v); sub.textContent = typeof o.sub === "function" ? o.sub(v) : o.sub || ""; }, set = n => { n = C.clamp(Math.round(n / st) * st, o.min ?? 0, o.max ?? 1e9); if (n === v) return; v = n; haptic(); show(); if (o.on) o.on(v); };
    const mk = (d, l, ic) => { let t; const go = () => set(v + d * st), stop = () => { clearTimeout(t); clearInterval(t); }; const e = h("button", { type: "button", "aria-label": l, onclick: go }, icon(ic)); e.addEventListener("pointerdown", () => { stop(); t = setTimeout(() => t = setInterval(go, 90), 420); }); ["pointerup", "pointerleave", "pointercancel"].forEach(n => e.addEventListener(n, stop)); return e; };
    box.append(mk(-1, "Less", "minus"), h("div", { "aria-live": "polite" }, b, sub), mk(1, "More", "plus")); box.val = () => v; box.set = n => { v = n; show(); }; show(); return box;
  }
  const sw = (label, sub, on, set) => h("button", { class: "li", role: "switch", type: "button", "aria-checked": String(on), onclick: e => { const v = e.currentTarget.getAttribute("aria-checked") !== "true"; e.currentTarget.setAttribute("aria-checked", String(v)); haptic(); set(v); } }, h("b", {}, label), sub ? h("small", {}, sub) : null, h("span", { class: "v" }, h("i", { class: "sw" })));
  const li = (o) => h(o.href ? "a" : "button", { class: "li" + (o.icon ? " ico" : "") + (o.done ? " done" : "") + (o.area ? " a-" + o.area : ""), ...(o.href ? { href: o.href, target: "_blank", rel: "noopener" } : { type: "button" }), "aria-pressed": o.pressed == null ? null : String(o.pressed), onclick: o.on, "aria-label": o.label }, o.icon ? h("span", { class: "lead" }, typeof o.icon === "string" ? icon(o.icon) : o.icon) : null, h("b", {}, o.t), o.d ? h("small", { class: o.clip ? "clip2" : "" }, o.d) : null, h("span", { class: "v" }, o.v === undefined ? icon("chevron") : o.v));
  /* an empty place says what to do next */
  const empty = (ic, t, d, act, on, a) => h("div", { class: "empty" + (a ? " a-" + a : "") }, icon(ic), h("b", {}, t), d ? h("p", {}, d) : null, act ? h("button", { class: "btn main", onclick: on }, act) : null);
  const sec = (t, d, act, on) => h("div", { class: "sec" }, h("div", {}, h("h2", {}, t), d ? h("p", {}, d) : null), act ? h("button", { class: "more", onclick: on }, act) : null);
  const track = (f, a) => h("span", { class: "track" + (a ? " a-" + a : "") }, h("i", { style: `transform:scaleX(${C.clamp(f, .012, 1).toFixed(3)})` }));

  /* ================= lists that move: rows slide to their new place, new ones land, old ones leave ================= */
  function sync(box, items, key, make, update) {
    const old = new Map([...box.children].filter(e => e._k2).map(e => [e._k2, e])), pos = new Map(), move = !calm.matches && box.offsetParent; if (move) old.forEach(e => pos.set(e, e.getBoundingClientRect().top)); let prev = null;
    for (const it of items) { const k = key(it); let e = old.get(k); if (e) { old.delete(k); e._out = false; const n = make(it, e); if (n && n !== e) { n._k2 = k; pos.set(n, pos.get(e)); e.replaceWith(n); e = n; } } else { e = make(it, null); e._k2 = k; e._new = true; } if (prev ? prev.nextSibling !== e : box.firstChild !== e) box.insertBefore(e, prev ? prev.nextSibling : box.firstChild); prev = e; }
    old.forEach(e => { if (e._free) e._free(); e.remove(); });
    if (move) for (const e of box.children) { if (e._new) { e._new = false; if (box._ran && e.animate) e.animate([{ opacity: 0, transform: "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 440, easing: "cubic-bezier(.22,1,.36,1)" }); continue; } const y = pos.get(e); if (y == null) continue; const d = y - e.getBoundingClientRect().top; if (Math.abs(d) > 2 && e.animate) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.3,1.2,.4,1)" }); }
    box._ran = true;
  }
  /* children arrive one after the other */
  function arrive(els, from = 26, gap = 45) { if (calm.matches || Stage.slow) return; els.forEach((e, i) => e.animate && e.animate([{ opacity: 0, transform: `translateY(${from}px) scale(.965)` }, { opacity: 1, transform: "none" }], { duration: 640, delay: 40 + i * gap, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })); }

  /* ================= maths, drawn as maths ================= */
  function math(text) {                              // "Solve $x^2=9$": what is between $ signs becomes MathML
    const m = (t, ...k) => { const e = document.createElementNS(ML, t); e.append(...k); return e; }, out = document.createElement("span");
    const SYM = { "\\times": "×", "\\pi": "π", "\\theta": "θ", "\\le": "≤", "\\ge": "≥" };
    function parse(s) {
      let i = 0; const group = () => { if (s[i] === "{") { i++; const r = row("}"); i++; return r; } return atom(); };
      function row(end) { const l = []; while (i < s.length && s[i] !== end) { let a = atom(); if (!a) continue; for (; ;) { if (s[i] === "^" || s[i] === "_") { const first = s[i++], x = group(); if ((s[i] === "^" || s[i] === "_") && s[i] !== first) { i++; const y = group(); a = first === "_" ? m("msubsup", a, x, y) : m("msubsup", a, y, x); } else a = m(first === "^" ? "msup" : "msub", a, x); } else break; } l.push(a); } return m("mrow", ...l); }
      function atom() {
        const c = s[i]; if (c === " ") { i++; return null; }
        if (c === "\\") { const w = /^\\([a-zA-Z]+|.)/.exec(s.slice(i))[0]; i += w.length; if (w === "\\frac") { const a = group(), b = group(); return m("mfrac", a, b); } if (w === "\\binom") { const a = group(), b = group(), f = m("mfrac", a, b); f.setAttribute("linethickness", "0"); return m("mrow", m("mo", "("), f, m("mo", ")")); } if (w === "\\sqrt") return m("msqrt", group()); if (w === "\\overrightarrow") { const o = m("mover", group(), m("mo", "→")); o.setAttribute("accent", "true"); return o; } if (w === "\\;" || w === "\\,") { const sp = m("mspace"); sp.setAttribute("width", ".35em"); return sp; } return m("mi", SYM[w] || w.slice(1)); }
        if (c === "{") return group(); if (/[0-9.]/.test(c)) { const n = /^[0-9]+(?:\.[0-9]+)?|^\./.exec(s.slice(i))[0]; i += n.length; return m("mn", n); }
        const f = /^(arcsin|arccos|arctan|cosec|sin|cos|tan|sec|cot|log|ln|lim|Var|Binomial|and|or|if|max|min)(?![a-z])/.exec(s.slice(i)); if (f) { i += f[0].length; const e = m("mi", f[0]); e.setAttribute("mathvariant", "normal"); const g = m("mrow", e); if (/^(and|or|if)$/.test(f[0])) { e.style.padding = "0 .3em"; } return g; }
        i += 1; if (/[A-Za-zα-ωΑ-Ω∞]/.test(c)) return m("mi", c); return m("mo", c === "-" ? "−" : c === "*" ? "×" : c);
      }
      return row();
    }
    String(text).split("$").forEach((p, k) => { if (k % 2 === 0) out.append(p); else { try { const e = m("math", parse(p)); out.append(e); } catch (e) { out.append(p); } } }); return out;
  }

  /* ================= small charts ================= */
  let tipEl = null; function tip(x, y, text) { if (!tipEl) { tipEl = h("div", { class: "tip", role: "status" }); document.body.append(tipEl); } if (text == null) { tipEl.style.opacity = 0; return; } fill(tipEl, text); tipEl.style.opacity = 1; const w = tipEl.offsetWidth, H = tipEl.offsetHeight; tipEl.style.left = C.clamp(x - w / 2, 8, innerWidth - w - 8) + "px"; tipEl.style.top = Math.max(8, y - H - 14) + "px"; clearTimeout(tip.t); tip.t = setTimeout(() => tipEl.style.opacity = 0, 2600); }
  /* a line over days. o: {pts: [{x: iso, y, t}], lo, hi, unit, ticks: [[y, label]], color, band: [lo, hi], label, h} */
  function line(o) {
    const W = 340, H = o.h || 132, L = 30, R = 8, T = 10, B = 22, n = o.days.length, X = i => L + (n < 2 ? .5 : i / (n - 1)) * (W - L - R), Y = v => T + (1 - (v - o.lo) / (o.hi - o.lo)) * (H - T - B), pts = o.days.map((d, i) => ({ i, d, v: o.get(d) })).filter(p => p.v != null);
    const s = svg("svg", { class: "chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label, tabindex: 0 });
    if (o.band) s.append(svg("rect", { x: L, width: W - L - R, y: Y(o.band[1]), height: Y(o.band[0]) - Y(o.band[1]), fill: o.color, opacity: .1, rx: 3 }));
    for (const [v, l] of o.ticks) s.append(svg("path", { d: `M${L} ${Y(v).toFixed(1)}H${W - R}`, stroke: "rgba(255,255,255,.1)", "stroke-width": 1 }), svg("text", { x: L - 7, y: Y(v) + 4, "text-anchor": "end" }, l));
    [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).forEach((i, k, a) => s.append(svg("text", { x: X(i), y: H - 4, "text-anchor": k === 0 && a.length > 1 ? "start" : k === a.length - 1 && a.length > 1 ? "end" : "middle" }, nice(o.days[i], { day: "numeric", month: "short" }))));
    let d = "", last = null; for (const p of pts) { d += (last != null && p.i - last <= 3 ? "L" : "M") + X(p.i).toFixed(1) + " " + Y(p.v).toFixed(1); last = p.i; }
    if (d) s.append(svg("path", { d, fill: "none", stroke: o.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const lone = pts.length <= 21; pts.forEach((p, i) => { if (lone || i === pts.length - 1) s.append(svg("circle", { cx: X(p.i), cy: Y(p.v), r: i === pts.length - 1 ? 4.5 : 3, fill: o.color, stroke: "#0d0f19", "stroke-width": 2 })); });
    const cur = svg("path", { stroke: "rgba(255,255,255,.5)", "stroke-width": 1, opacity: 0 }); s.append(cur);
    const show = e => { if (!pts.length) return; const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, p = pts.reduce((a, b) => Math.abs(X(b.i) - x) < Math.abs(X(a.i) - x) ? b : a); cur.setAttribute("d", `M${X(p.i)} ${T}V${H - B}`); cur.setAttribute("opacity", 1); tip(r.left + X(p.i) / W * r.width, r.top + Y(p.v) / H * r.height, `${nice(p.d)}: ${o.say(p.v, p.d)}`); };
    s.addEventListener("pointermove", show); s.addEventListener("pointerdown", show); s.addEventListener("pointerleave", () => { cur.setAttribute("opacity", 0); tip(); }); return s;
  }

  window.UI = { $, $$, h, svg, fill, icon, memo, plural, uid, nice, near, safe, say1, money, hm, clock, moonD, moon, moonDefs, light, outline, rim, shut, Say, draft, kept, sheet, closeSheet, sheetOpen, field, inp, area, pick, chips, seg, newSeg, stepper, sw, li, empty, sec, track, sync, arrive, math, tip, line };
})();

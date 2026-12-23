/* fx.js: everything that moves. Drives the scene, throws things into the hole, sound, touch feedback. */
(function () {
  "use strict";
  const C = window.Core, $ = s => document.querySelector(s);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = () => innerWidth >= 980;
  const store = { get(k, d) { try { const v = localStorage.getItem("hq." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("hq." + k, JSON.stringify(v)); } catch (e) { } } };

  /* ================= the stage: camera, light, time ================= */
  const VIEW = {                                    // how the camera sits on each tab
    now: { inc: 74, roll: -12, k: 1 }, do: { inc: 71, roll: 17, k: 1 }, travel: { inc: 34, roll: -8, k: 1 }, progress: { inc: 82.5, roll: -9, k: 1 }, you: { inc: 64, roll: 22, k: 1 }
  };
  const LEVELS = [{ q: .5, d: 1, s: 60 }, { q: .8, d: 1.5, s: 80 }, { q: 1.15, d: 2, s: 100 }, { q: 1.6, d: 2, s: 112 }];
  const Stage = {
    scene: null, slow: false, level: 2, tab: "now", look: 0, preview: null, force: null, t: 40 + Math.random() * 60, last: 0, busy: 0,
    cur: { cx: innerWidth / 2, cy: innerHeight * .3, R: 6, inc: 1.4, roll: -.2, look: 0, dim: .3, exp: 0, az: 0 }, vel: {}, warp: 0, flare: 0, rips: [], grab: { x: 0, y: 0 }, anchor: null,
    init() {
      this.cv = $("#sky");
      try { this.scene = window.Hole.createScene(this.cv, {}); } catch (e) { this.scene = null; }
      if (!this.scene) { this.flat(); addEventListener("resize", () => { this.measure(); this.flat(); }); return; }
      const want = store.get("quality", "auto"); this.setQuality(want);
      addEventListener("resize", () => { this.fit(); this.measure(); this.kick(700); });
      addEventListener("scroll", () => { this.kick(350); this.used = performance.now(); if (this.slow) this.slide(); }, { passive: true });
      addEventListener("pointerdown", () => this.used = performance.now(), { passive: true });
      document.addEventListener("visibilitychange", () => { this.last = 0; if (!document.hidden) this.kick(400); });
      requestAnimationFrame(x => this.loop(x));
    },
    fit() { const l = LEVELS[this.level]; this.scene.q = l.q; this.scene.size(innerWidth, innerHeight, Math.min(l.d, Math.max(1, devicePixelRatio || 1))); },
    setQuality(w) {
      store.set("quality", w); this.slow = false; this.want = w; this.avg = 0; this.seen = 0; this.rest = 480;
      this.level = w === "full" ? 3 : w === "light" ? 0 : 2; this.fit();
      if (w !== "full") {                          // time one real frame on this device: pick the level from it, and know from the start if even the lightest is too much
        const px = new Uint8Array(4), gl = this.scene.gl, run = () => { const a = performance.now(); this.paint(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
        this.cur.R = 46; run(); const ms = Math.min(run(), run());
        if (w === "auto") this.level = ms > 34 ? 0 : ms > 15 ? 1 : ms < 6 && devicePixelRatio >= 2 ? 3 : 2; this.slow = ms > 110; if (this.slow) this.rest = C.clamp(ms * 5, 480, 12000); const was = this.scene.q; this.fit(); this.ms = this.scene.q === was ? ms : Math.min(ms, (run(), run())); this.cur.R = 6;
      }
      this.kick(500);
    },
    measure() {
      const v = document.querySelector(".cine .hole") || [...document.querySelectorAll(".view:not([hidden]) .hole")].find(e => e.offsetParent); if (!v) return;
      const r = v.getBoundingClientRect(); this.anchor = { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY, R: r.width / 2 };
      document.documentElement.style.setProperty("--sx", Math.round(this.anchor.x) + "px");
    },
    goal() {
      if (this.force) return { dim: 0, exp: 1, az: 0, ...this.force };
      const a = this.anchor || { x: innerWidth / 2, y: innerHeight * .28, R: 46 }, v = VIEW[this.tab], w = wide(), s = Math.max(0, scrollY), pull = Math.max(0, -scrollY), g = this.grab;   // pull the page down and you fall closer
      return { cx: a.x, cy: a.y - s * (w ? .9 : .5) + pull * .55, R: a.R * v.k * (1 - Math.min(.25, s / 2600)) * (1 + Math.min(1.1, pull / 190)), inc: C.clamp(v.inc * Math.PI / 180 + g.y, .12, 1.56), roll: v.roll * Math.PI / 180 + g.x * .55, az: g.x * 1.5, look: this.preview ?? this.look, dim: Math.min(w ? .8 : .7, Math.max(0, (s - 50) / 460)), exp: 1 };
    },
    /* the hole is only drawn where it's seen: Progress, clients, and the full screen moments */
    see() { const on = this.tab === "progress" || (this.tab === "do" && ((window.App || {}).pane || {}).do === "clients") || !!document.querySelector(".cine"); if (on === this.on) return; this.on = on; document.body.classList.toggle("sky", on); if (on) { this.last = 0; if (this.scene) this.measure(); this.busy = Math.max(this.busy, performance.now() + 600); } },
    /* a slow device draws rarely, so between two pictures the last one slides and fades with the page */
    slide() { const g = this.goal(), c = this.shown; if (!c || !this.on) return; this.cv.style.transform = `translateY(${(g.cy - c.cy).toFixed(1)}px)`; this.cv.style.opacity = C.clamp((1 - g.dim) / Math.max(.05, 1 - c.dim), 0, 1).toFixed(3); },
    kick(ms = 300) { if (!this.scene) { this.see(); return; } this.busy = Math.max(this.busy, performance.now() + ms); },
    go(tab) { this.tab = tab; this.preview = null; this.measure(); if (!this.scene) { this.see(); this.flat(); if (this.onframe) this.onframe(0); return; } if (!calm.matches) { this.warp = Math.max(this.warp, .85); } if (this.slow) this.last = 0; this.kick(1600); },
    snap() { Object.assign(this.cur, this.goal()); this.vel = {}; if (this.slow) this.last = 0; this.kick(200); },
    step(dt) {
      const g = this.goal(), c = this.cur;
      for (const k in g) {
        const st = k === "look" ? 26 : k === "R" ? 34 : k === "exp" ? 9 : 40, dm = 2 * Math.sqrt(st) * (k === "dim" || k === "exp" ? 1 : .86);
        if (k === "cy" && !this.force && this.flying < .05) { c[k] += (g[k] - c[k]) * Math.min(1, dt * 16); this.vel[k] = 0; continue; }   // follow the finger while scrolling
        let v = this.vel[k] || 0; v += (st * (g[k] - c[k]) - dm * v) * dt; c[k] += v * dt; this.vel[k] = v;
        if (Math.abs(v) > (k === "cx" || k === "cy" || k === "R" ? 3 : .01)) this.kick(60);
      }
      this.warp *= Math.exp(-dt * 2.6); if (this.warp < .004) this.warp = 0; this.flying = Math.max(0, (this.flying || 0) - dt);
      this.flare *= Math.exp(-dt * 2.1); if (this.flare < .004) this.flare = 0;
      this.rips = this.rips.filter(r => (r.r += dt * 620, r.a = r.a0 * Math.max(0, 1 - r.r / 900)) > .1);
      if (this.warp || this.flare || this.rips.length) this.kick(60);
      this.t += dt * (this.dilate || 1);
    },
    paint() {
      const c = this.cur, a = { cx: c.cx, cy: c.cy, R: Math.max(.6, c.R), inc: c.inc, roll: c.roll, az: .4 + this.t * .012 + (c.az || 0) };
      this.scene.draw(a, window.Hole.blend(C.clamp(c.look, 0, 8)), this.t, { warp: calm.matches ? 0 : this.warp, flare: this.flare, dim: c.dim, exp: 1.02 * c.exp, steps: LEVELS[this.level].s, rip: this.rips, still: calm.matches, bri: this.bri ?? 1 });
      this.cam = a; this.shown = { cy: c.cy, dim: c.dim }; this.cv.style.transform = this.cv.style.opacity = "";
    },
    /* keep timing real frames: a phone that gets hot or busy later drops a level, and at the bottom the hole only moves now and then, so taps always get through */
    pace(gap) {
      if (this.want === "full" || gap > 5000) return; this.avg = this.seen++ ? this.avg * .85 + Math.min(gap, 1200) * .15 : Math.min(gap, 1200); this.bad = gap > 150 ? (this.bad || 0) + 1 : 0;
      const stuck = this.bad >= (gap > 700 ? 2 : 4), low = this.level === 0; if (!stuck && !(this.seen >= 12 && this.avg > 55 && !low)) return;     // one hiccup is not enough
      if (stuck) { this.level = 0; this.slow = true; this.rest = C.clamp(gap * 5, 480, 12000); if (!low) this.fit(); } else { this.level--; this.fit(); } this.seen = this.bad = 0;
    },
    /* with nobody touching it, drawing takes at most a quarter of the time, so it never runs a phone hot or flat */
    idle(now) { return Math.max(now - (this.used || 0) > 45000 ? 66 : 31, Math.min(1500, (this.ms || 0) * 4)); },
    loop(now) {
      requestAnimationFrame(x => this.loop(x)); if (document.hidden) return; this.see(); if (!this.on) { if (this.onframe && this.tab === "travel") this.onframe(now); return; }
      const live = now < this.busy, gap = this.slow ? this.rest : calm.matches && !live ? 4000 : live ? 0 : this.idle(now);
      if (this.last && now - this.last < gap) { this.ran = false; return; }
      if (this.last && this.ran && !this.slow) this.pace(now - this.last); this.ran = true;      // two pictures with no spare moment between them
      let dt = Math.min(.05, this.last ? (now - this.last) / 1000 : .016); this.last = now;
      if (this.slow || calm.matches) { Object.assign(this.cur, this.goal()); this.warp = 0; this.flare *= .4; this.rips = []; if (!calm.matches) this.t += .3; } else { let n = Math.ceil(dt / .017); while (n--) this.step(dt / Math.ceil(dt / .017)); }
      this.paint(); this.tint(); if (this.onframe) this.onframe(now);
    },
    /* the accent colour of the whole app follows the disc */
    tint() {
      const l = this.cur.look; if (this.tinted != null && Math.abs(l - this.tinted) < .025) return; this.tinted = l;
      const b = window.Hole.blend(C.clamp(l, 0, 8)), hex = v => "#" + v.map(x => Math.round(Math.pow(C.clamp(x, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, "0")).join(""), s = document.documentElement.style;
      s.setProperty("--acc", hex(b.mid)); s.setProperty("--hot", hex(b.hot)); s.setProperty("--deep", hex(b.cool));
    },
    hole() { const n = !this.on && document.querySelector(".hscore h1"); if (n && n.offsetParent) { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, R: 40 }; } const c = this.cur; return { x: c.cx, y: c.cy, R: c.R }; },
    boom(p = 1) { if (calm.matches) return; this.flare = Math.min(2.2, this.flare + p); const h = this.hole(); this.rips.unshift({ x: h.x, y: h.y, r: h.R, a: 0, a0: 15 * p }); this.rips.length = Math.min(3, this.rips.length); this.kick(1500); },
    /* no WebGL: one good still, drawn once */
    flat() {
      const cv = this.cv, w = cv.width = innerWidth, h = cv.height = innerHeight, g = cv.getContext("2d"); if (!g) return; this.measure();
      const a = this.anchor || { x: w / 2, y: h * .28, R: 46 }, R = a.R; g.fillStyle = "#020207"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(220,228,255,${Math.random() * .7 + .1})`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() < .1 ? 2 : 1, 1); }
      g.save(); g.translate(a.x, a.y); g.rotate(-.2);
      const ring = (sy, from, to) => { g.save(); g.scale(1, sy); const k = g.createRadialGradient(0, 0, R * 1.1, 0, 0, R * 3.4); k.addColorStop(0, "#fff"); k.addColorStop(.25, "#c9d2ff"); k.addColorStop(.6, "rgba(120,135,255,.5)"); k.addColorStop(1, "rgba(60,50,200,0)"); g.fillStyle = k; g.beginPath(); g.arc(0, 0, R * 3.4, from, to); g.arc(0, 0, R * 1.12, to, from, true); g.fill(); g.restore(); };
      ring(.86, Math.PI, 0); ring(.22, 0, Math.PI * 2); g.fillStyle = "#000"; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke(); ring(.22, 0, Math.PI); g.restore();
      this.cur = { cx: a.x, cy: a.y, R };
    }
  };

  /* ================= particles ================= */
  const Fx = {
    ps: [], on: false,
    init() { this.cv = $("#fx"); this.g = this.cv.getContext("2d"); this.fit(); addEventListener("resize", () => this.fit()); },
    fit() { const d = Math.min(2, devicePixelRatio || 1); this.d = d; this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; },
    add(x, y, vx, vy, c, w = 1.6, life = 1.5) { if (this.ps.length < 420) this.ps.push({ x, y, px: x, py: y, vx, vy, c, w, life, age: 0 }); if (!this.on) { this.on = true; this.last = 0; requestAnimationFrame(t => this.run(t)); } },
    burst(x, y, n, c, sp = 260) { if (calm.matches || Stage.slow) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (.25 + Math.random()); this.add(x, y, Math.cos(a) * s, Math.sin(a) * s, c, 1 + Math.random() * 1.8, .7 + Math.random() * .9); } },
    run(t) {
      const dt = Math.min(.034, this.last ? (t - this.last) / 1000 : .016); this.last = t; const g = this.g, d = this.d, h = Stage.hole();
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      this.ps = this.ps.filter(p => {
        p.age += dt; const dx = h.x - p.x, dy = h.y - p.y, r = Math.hypot(dx, dy) || 1; if (r < h.R * .86 || p.age > p.life) return false;
        const pull = Math.min(5200, 5.2e6 / Math.max(r, 40) / Math.max(r, 40) * 14 + 260); p.vx += (dx / r * pull - dy / r * pull * .34) * dt; p.vy += (dy / r * pull + dx / r * pull * .34) * dt; p.vx *= 1 - dt * .9; p.vy *= 1 - dt * .9;
        p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = Math.min(1, (p.life - p.age) * 2.4) * Math.min(1, p.age * 9 + .3); g.strokeStyle = p.c; g.lineWidth = p.w * (.5 + Math.min(1, r / 260)); g.beginPath(); g.moveTo(p.px - p.vx * .016, p.py - p.vy * .016); g.lineTo(p.x, p.y); g.stroke(); return true;
      });
      g.globalAlpha = 1; if (this.ps.length) requestAnimationFrame(x => this.run(x)); else { this.on = false; g.clearRect(0, 0, innerWidth, innerHeight); }
    },

    /* spaghettify an element: it is squeezed sideways, stretched towards the hole and gone */
    swallow(el, o = {}) {
      const H = Stage.hole(), r = o.rect || el.getBoundingClientRect(), g = o.ghost || el.cloneNode(true);
      if (calm.matches || Stage.slow || !el.animate) { if (o.ghost) o.ghost.remove(); return Promise.resolve(); }
      if (!o.ghost) { g.classList.add("ghost"); g.removeAttribute("id"); Object.assign(g.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" }); document.body.append(g); }
      const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, tx = H.x - x0, ty = H.y - y0, dist = Math.hypot(tx, ty), ms = C.clamp(620 + dist * .55, 760, 1150);
      const vx = o.vx || (x0 > H.x ? 90 : -90), vy = o.vy || 0, cx = vx * .22 - ty * .16, cy = vy * .22 + tx * .16;
      const ang = Math.atan2(ty, tx) + Math.PI / 2, turn = ang > Math.PI / 2 ? ang - Math.PI : ang < -Math.PI / 2 ? ang + Math.PI : ang, N = 30, kf = [];
      const at = t => { const e = Math.pow(t, 2.3), a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e; return { x: b * (cx + tx * .1) + c * tx, y: b * (cy + ty * .1) + c * ty, e }; };
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = at(t), e = p.e, near = Math.pow(e, .8), sx = Math.max(.012, 1 - near * 1.02), sy = (1 + 1.5 * Math.sin(Math.min(1, near * 1.25) * Math.PI * .5) * near) * Math.max(.05, 1 - Math.pow(e, 3.2));
        kf.push({ offset: t, opacity: t > .93 ? 0 : 1, transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${(turn * Math.min(1, near * 1.6)).toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`, filter: `brightness(${(1 + e * 1.8).toFixed(2)})` });
      }
      const an = g.animate(kf, { duration: ms, easing: "linear", fill: "both" }), col = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || "#fff", t0 = performance.now();
      const spill = () => { const t = (performance.now() - t0) / ms; if (t > .9) return; if (t > .12) { const p = at(t), w = r.width * Math.max(.05, 1 - p.e) * .5; for (let i = 0; i < 3; i++) this.add(x0 + p.x + (Math.random() - .5) * 2 * w, y0 + p.y + (Math.random() - .5) * r.height * .7, (Math.random() - .5) * 120, (Math.random() - .5) * 120, Math.random() < .35 ? "#fff" : col, 1 + Math.random() * 1.6, 1.5); } requestAnimationFrame(spill); };
      spill(); Sound.fall(ms / 1000);
      return new Promise(ok => setTimeout(() => { an.cancel(); g.remove(); ok(); }, ms * .93));
    },
    /* the shock runs through the cards, nearest first */
    wave(p = 1) {
      if (calm.matches || Stage.slow) return; const H = Stage.hole();
      for (const el of document.querySelectorAll(".view:not([hidden]) .plate:not(.view .plate .plate),.view:not([hidden]) .orb,#dock,#top")) {
        const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !el.animate) continue; const d = Math.hypot(r.left + r.width / 2 - H.x, r.top + r.height / 2 - H.y);
        el.animate([{ scale: 1, translate: "0 0" }, { scale: 1 - .016 * p, translate: "0 " + -3 * p + "px" }, { scale: 1 + .011 * p, translate: "0 " + 3 * p + "px" }, { scale: 1 - .004 * p, translate: "0 -1px" }, { scale: 1, translate: "0 0" }], { duration: 620, delay: d / 1.35, easing: "ease-in-out" });
      }
    },
    gain(text, x, y) { const e = document.createElement("div"); e.className = "gain"; e.textContent = text; document.body.append(e); const w = e.offsetWidth; e.style.left = C.clamp(x - w / 2, 12, innerWidth - w - 12) + "px"; e.style.top = y + "px"; const a = e.animate ? e.animate([{ opacity: 0, transform: "translateY(18px) scale(.5)" }, { opacity: 1, transform: "translateY(-10px) scale(1.12)", offset: .22 }, { opacity: 1, transform: "translateY(-22px) scale(1)", offset: .7 }, { opacity: 0, transform: "translateY(-64px) scale(.94)" }], { duration: calm.matches ? 900 : 1500, easing: "cubic-bezier(.2,.9,.3,1)" }) : null; if (a) a.onfinish = () => e.remove(); else setTimeout(() => e.remove(), 1200); }
  };

  /* ================= hold a card and throw it ================= */
  function throwable(el, feed) {
    let id = null, timer = 0, g = null, r, d0 = 1, sx, sy, x, y, lx, ly, lt, vx = 0, vy = 0, raf = 0;
    const stop = () => { clearTimeout(timer); timer = 0; };
    const lift = () => {
      if (el.classList.contains("done")) return; r = el.getBoundingClientRect(); g = el.cloneNode(true); g.classList.add("ghost"); Object.assign(g.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", boxShadow: "0 0 0 1.5px var(--acc),0 0 50px -6px var(--acc)" }); document.body.append(g); el.classList.add("lift"); haptic(); Sound.tick(); x = sx; y = sy; vx = vy = 0; { const H = Stage.hole(); d0 = Math.hypot(H.x - r.left - r.width / 2, H.y - r.top - r.height / 2) || 1; }
      const draw = () => { if (!g) return; const H = Stage.hole(), dx = x - sx, dy = y - sy, px = r.left + r.width / 2 + dx, py = r.top + r.height / 2 + dy, d = Math.hypot(H.x - px, H.y - py), near = C.clamp(1 - d / 330, 0, 1); Stage.flare = Math.max(Stage.flare, near * .55); if (near) Stage.kick(80); g.style.transform = `translate(${dx + (H.x - px) * near * .24}px,${dy + (H.y - py) * near * .24}px) scale(${(1.03 - near * .42).toFixed(3)},${(1.03 + near * .3).toFixed(3)}) rotate(${C.clamp(vx * .012, -7, 7)}deg)`; raf = requestAnimationFrame(draw); }; draw();
    };
    const drop = () => {
      stop(); if (!g) return; cancelAnimationFrame(raf); const H = Stage.hole(), rr = g.getBoundingClientRect(), px = rr.left + rr.width / 2, py = rr.top + rr.height / 2, d = Math.hypot(H.x - px, H.y - py) || 1, to = (vx * (H.x - px) + vy * (H.y - py)) / d, gh = g; g = null;
      if (d < 170 || d < d0 * .58 || to > 380) { gh.style.transform = "none"; const box = { left: px - r.width / 2, top: py - r.height / 2, width: r.width, height: r.height }; Object.assign(gh.style, { left: box.left + "px", top: box.top + "px" }); el.classList.remove("lift"); feed({ ghost: gh, rect: box, vx: C.clamp(vx, -900, 900), vy: C.clamp(vy, -900, 900) }); }
      else { const b = gh.animate ? gh.animate([{ transform: gh.style.transform }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" }) : null; const end = () => { gh.remove(); el.classList.remove("lift"); }; if (b) b.onfinish = end; else end(); }
    };
    el.addEventListener("pointerdown", e => { if (e.button || id != null || calm.matches || Stage.slow || e.target.closest("button,a,input,.acts")) return; id = e.pointerId; sx = lx = e.clientX; sy = ly = e.clientY; lt = e.timeStamp; if (e.pointerType !== "mouse") timer = setTimeout(lift, 210); });
    const move = e => { if (e.pointerId !== id) return; if (!g) { const m = Math.hypot(e.clientX - sx, e.clientY - sy); if (e.pointerType === "mouse" ? m > 7 : false) lift(); else if (m > 9) { stop(); id = null; } return; } const dt = Math.max(1, e.timeStamp - lt); vx = vx * .55 + (e.clientX - lx) / dt * 1000 * .45; vy = vy * .55 + (e.clientY - ly) / dt * 1000 * .45; lx = x = e.clientX; ly = y = e.clientY; lt = e.timeStamp; el._moved = true; };
    const up = e => { if (e.pointerId !== id) return; id = null; if (e.timeStamp - lt > 130) vx = vy = 0; drop(); setTimeout(() => el._moved = false, 60); };
    addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    el.addEventListener("touchmove", e => { if (g) e.preventDefault(); }, { passive: false }); el.addEventListener("contextmenu", e => { if (timer || g) e.preventDefault(); }); el.addEventListener("dragstart", e => e.preventDefault());
    el._free = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }

  /* ================= grab the hole and look around it ================= */
  function grabbable(el, tap) {
    let id = null, x0, y0, far;
    el.addEventListener("pointerdown", e => { if (e.button || calm.matches) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; far = 0; try { el.setPointerCapture(id); } catch (x) { } });
    el.addEventListener("pointermove", e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; far = Math.max(far, Math.hypot(dx, dy)); if (far > 5) { Stage.grab = { x: C.clamp(dx / 170, -1.4, 1.4), y: C.clamp(-dy / 150, -1.1, 1.1) }; Stage.kick(400); } });
    const up = e => { if (e.pointerId !== id) return; id = null; Stage.grab = { x: 0, y: 0 }; Stage.kick(1500); if (far < 6 && e.type === "pointerup") tap(); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }

  /* ================= touch feedback: iOS gives a tick when a switch flips ================= */
  let sw = null; function haptic() {
    if (!store.get("haptic", true)) return; if (navigator.vibrate) { try { navigator.vibrate(9); } catch (e) { } return; }
    if (!sw) { sw = document.createElement("label"); sw.setAttribute("aria-hidden", "true"); sw.style.cssText = "position:fixed;left:-99px;top:0;opacity:0;pointer-events:none"; const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1; sw.append(i); document.body.append(sw); } sw.click();
  }

  /* ================= sound, all in B flat: the note NASA found coming from the Perseus black hole ================= */
  const Sound = {
    ac: null, on: () => store.get("sound", true),
    ctx() { if (!this.on()) return null; if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { this.ac = new A(); } catch (e) { return null; } this.out = this.ac.createGain(); this.out.gain.value = .5; const c = this.ac.createDynamicsCompressor(); this.out.connect(c); c.connect(this.ac.destination); } if (this.ac.state === "suspended") this.ac.resume().catch(() => { }); return this.ac; },
    tone(f, at, len, vol, type = "sine", to) { const a = this.ac, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + .03); },
    tick() { if (this.ctx()) this.tone(1864, 0, .035, .05, "triangle"); },
    fall(s) { if (!this.ctx()) return; this.tone(233, 0, s, .16, "sine", 41); this.tone(466, .02, s * .9, .05, "triangle", 58); },
    land(step = 0) { if (!this.ctx()) return; const S = [466.16, 523.25, 587.33, 698.46, 783.99, 932.33, 1046.5, 1174.7], n = S[Math.min(step, 7)]; this.tone(58.27, 0, .7, .34, "sine", 36); this.tone(n, .02, .5, .13); this.tone(n * 1.5, .09, .6, .08); this.tone(n * 2, .16, .7, .05); },
    moon() { if (!this.ctx()) return; this.tone(932.33, 0, .5, .08); this.tone(1396.9, .07, .6, .05); },
    level() { if (!this.ctx()) return; [233.08, 293.66, 349.23, 440, 466.16, 587.33, 698.46, 932.33].forEach((f, i) => this.tone(f, i * .085, 1.5, .1, i % 2 ? "sine" : "triangle")); this.tone(29.1, 0, 2.2, .4, "sine", 58.27); },
    drone(on) {
      if (!on) { if (this.dr) { const d = this.dr; this.dr = null; d.g.gain.linearRampToValueAtTime(.0001, this.ac.currentTime + 1.4); setTimeout(() => d.os.forEach(o => { try { o.stop(); } catch (e) { } }), 1600); } return; }
      if (this.dr || !this.ctx()) return; const a = this.ac, g = a.createGain(), f = a.createBiquadFilter(), os = []; f.type = "lowpass"; f.frequency.value = 260; g.gain.value = .0001; g.gain.linearRampToValueAtTime(.2, a.currentTime + 3);
      for (const [h, d, v] of [[58.27, -5, .5], [58.27, 6, .5], [116.54, 3, .3], [174.61, -4, .16], [233.08, 5, .08]]) { const o = a.createOscillator(), k = a.createGain(); o.type = "sawtooth"; o.frequency.value = h; o.detune.value = d; k.gain.value = v; o.connect(k); k.connect(f); o.start(); os.push(o); }
      const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = .07; lg.gain.value = 120; l.connect(lg); lg.connect(f.frequency); l.start(); os.push(l); f.connect(g); g.connect(this.out); this.dr = { g, os };
    }
  };

  function count(el, from, to, fmt, ms = 1100) {
    cancelAnimationFrame(el._c); if (calm.matches || from === to) { el.textContent = fmt(to); return; } const t0 = performance.now(), lg = from > 0 && to / from > 20;
    const f = n => { const t = Math.min(1, (n - t0) / ms), e = 1 - Math.pow(1 - t, 3.4); el.textContent = fmt(t >= 1 ? to : lg ? Math.exp(Math.log(from) + (Math.log(to) - Math.log(from)) * e) : from + (to - from) * e); if (t < 1) el._c = requestAnimationFrame(f); }; el._c = requestAnimationFrame(f);
  }
  window.FX = { Stage, Fx, Sound, haptic, throwable, grabbable, count, store, calm, wide };
})();

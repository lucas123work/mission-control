/* native.js: what only the app can do. Reminders, weather if you turn it on, saving files, touch feedback and the widgets.
   On an iPhone it talks to Capacitor. In a browser it does what a browser allows, and says so. */
(function () {
  "use strict";
  const A = window.App, G = window.G, U = window.UI, C = window.Core, K = window.Store, { S, T } = G, { h, sw, plural, nice, Say } = U, { store } = window.FX;
  const cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.nativePromise), call = (plugin, method, o) => cap.nativePromise(plugin, method, o || {});
  const quiet = p => p.catch(() => null), two = n => String(n).padStart(2, "0");

  /* ================= reminders ================= */
  const DEF = { on: false, morning: "08:30", evening: "20:30", water: false, dates: true, week: true }, cfg = () => ({ ...DEF, ...store.get("remind", {}) });
  const at = (iso, hm) => { const [y, m, d] = iso.split("-").map(Number), [a, b] = hm.split(":").map(Number); return new Date(y, m - 1, d, a, b); };
  /* The coming week, soonest first. iOS keeps 64 at most, so the plan is made again each time the app is used. */
  function plan(now = new Date()) {
    const c = cfg(), out = [], t = T(), add = (iso, hm, title, body, go) => { const w = at(iso, hm); if (w > now) out.push({ at: w, title, body, go }); };
    if (!c.on || !A.ready) return out; const left = Math.max(0, G.bar() - G.dx()), open = G.habits().filter(x => !x.done), wt = G.water(), all = G.habits();
    for (let i = 0; i < 7; i++) {
      const iso = C.addDays(t, i), today = !i;
      if (c.morning && !(today && !open.length)) add(iso, c.morning, "One thing first", today ? (A.lineup.state().cur || {}).t || open[0].label : (all[i % Math.max(1, all.length)] || { label: "Open up and pick your next step" }).label, "now");
      if (c.water) ["11:00", "14:00", "17:00"].forEach(x => { if (!today || wt.have < wt.need) add(iso, x, "Glass of water?", today ? `${wt.have} of ${wt.need} so far` : "One tap adds it", "water"); });
      if (c.evening && !(today && !left)) add(iso, c.evening, today ? `${left} XP lights today` : "Light today before bed", "One photo and one line is enough to start", "photo");
      if (c.week && C.weekday(iso) === 6) add(iso, "18:00", "Your week is in", "See what moved, and pick one thing for the next", "progress-week");
    }
    if (c.dates) for (const d of G.deadline().slice(0, 6)) for (const n of [14, 7, 3, 1, 0]) if (d.n >= n && d.n - n < 30) add(C.addDays(t, d.n - n), "10:00", String(d.t).slice(0, 60), n ? `${plural(n, "day")} left` : "It's today", "do-apply");
    return out.sort((a, b) => a.at - b.at).slice(0, 60);
  }
  let last = "", timers = [];
  async function sync(force) {
    if (!A.ready) return; const l = plan(), k = JSON.stringify(l); if (k === last && !force) return; last = k;
    if (native) {
      const was = await quiet(call("LocalNotifications", "getPending")); if (was && was.notifications && was.notifications.length) await quiet(call("LocalNotifications", "cancel", { notifications: was.notifications.map(n => ({ id: n.id })) }));
      if (l.length) await quiet(call("LocalNotifications", "schedule", { notifications: l.map((n, i) => ({ id: i + 1, title: n.title, body: n.body, schedule: { at: n.at.toISOString() }, extra: { go: n.go } })) })); return;
    }
    timers.forEach(clearTimeout); timers = l.filter(n => n.at - Date.now() < 864e5).map(n => setTimeout(() => show(n), n.at - Date.now()));
  }
  async function show(n) {
    if (!("Notification" in window) || Notification.permission !== "granted") return; const o = { body: n.body, icon: "icons/icon-192.png", data: { go: n.go }, tag: n.go };
    const r = "serviceWorker" in navigator ? await quiet(navigator.serviceWorker.getRegistration()) : null; try { if (r) await r.showNotification(n.title, o); else new Notification(n.title, o); } catch (e) { }
  }
  async function allow() {
    if (native) { const r = await quiet(call("LocalNotifications", "requestPermissions")); return !!r && r.display === "granted"; }
    if (!("Notification" in window)) return false; return (await Notification.requestPermission()) === "granted";
  }
  const set = v => { store.set("remind", { ...cfg(), ...v }); A.dirty(); sync(); };
  const time = (id, label, key) => { const i = h("input", { type: "time", id, value: cfg()[key] || "", "aria-label": label, onchange: e => set({ [key]: /^\d\d:\d\d$/.test(e.target.value) ? e.target.value : "" }) }); return h("label", { class: "li when", for: id }, h("b", {}, label), h("span", { class: "v" }, i)); };
  A.remind = {
    key: () => JSON.stringify(cfg()), plan, sync,
    sub: () => !cfg().on ? "Off" : native ? "They arrive even when the app is closed" : "In a browser, they only arrive while this is open",
    off: () => { store.set("remind", DEF); last = "x"; sync(true); },
    box: () => { const c = cfg(); return h("div", { class: "plate tight" },
      sw("Remind me", "At the times you pick. Nothing else, no nagging", c.on, async v => { if (v && !await allow()) { set({ on: false }); Say.say(native ? "Turn on notifications for this app in Settings first" : "This browser is blocking them. On a phone, add the app to your Home Screen first", "bell", 4200); return; } set({ on: v }); if (v) Say.say("Reminders on", "bell"); }),
      c.on ? [time("rm-m", "First step", "morning"), time("rm-e", "Evening", "evening"), sw("Water", "At 11, 2 and 5, until you're done", c.water, v => set({ water: v })), sw("Deadlines", "14, 7, 3 and 1 days before, and on the day", c.dates, v => set({ dates: v })), sw("Weekly recap", "Sundays at 6", c.week, v => set({ week: v }))] : null); }
  };

  /* ================= weather: off until it's switched on. The position is rounded to about 10 km before it leaves. ================= */
  async function weather() {
    if (!store.get("wx", false) || !A.ready || !navigator.onLine) return; const p = C.place(), w = S.weather; if (w && w.place === p.name && Date.now() - (w.at || 0) < 45 * 6e4) return;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${(+p.lat).toFixed(1)}&longitude=${(+p.lon).toFixed(1)}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto`, { referrerPolicy: "no-referrer", credentials: "omit" });
      if (!r.ok) return; const j = await r.json(), c = j.current, d = j.daily, n = (x, y) => Math.round(Number.isFinite(x) ? x : y); if (!c || !Number.isFinite(c.temperature_2m)) return;
      S.weather = { t: n(c.temperature_2m, 0), code: n(c.weather_code, 3), hi: n(d && d.temperature_2m_max[0], c.temperature_2m), lo: n(d && d.temperature_2m_min[0], c.temperature_2m), rain: n(d && d.precipitation_probability_max[0], 0), at: Date.now(), place: p.name }; K.set("weather/latest", S.weather); A.dirty();
    } catch (e) { }
  }
  A.weather = { row: () => sw("Weather", "From Open-Meteo.com. Sends your town's rough position", store.get("wx", false), v => { store.set("wx", v); if (v) weather(); else { S.weather = null; quiet(Promise.resolve(K.remove("weather/latest"))); A.dirty(); } }), get: weather };

  /* ================= files, touch and widgets on the iPhone ================= */
  if (native) {
    const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });
    A.file = async (name, data) => { try { const f = await call("Filesystem", "writeFile", { path: name, data: await b64(A.blobOf(data)), directory: "CACHE" }); await call("Share", "share", { title: name, files: [f.uri] }); return true; } catch (e) { if (!/cancel/i.test(String(e && e.message))) Say.say("That didn't save. Try again", "x", 3000); return false; } };
    try { navigator.vibrate = () => { quiet(call("Haptics", "impact", { style: "LIGHT" })); return true; }; } catch (e) { }
    if (cap.addListener) cap.addListener("LocalNotifications", "localNotificationActionPerformed", e => { const go = e && e.notification && e.notification.extra && e.notification.extra.go; if (go) location.hash = "#" + go; });
    const put = K.set; K.set = (p, v) => { if (p === "player/widget") quiet(call("HQWidget", "write", { json: JSON.stringify(v) })); return put(p, v); };
  }
  /* ticks made on a widget come back the same way as a widget link */
  async function ticks() { if (!native || !A.ready) return; const r = await quiet(call("HQWidget", "take")); if (r && r.day && ((r.done && r.done.length) || r.water)) location.hash = `#w-${r.day}-0${(r.done || []).map(x => "~d." + x).join("")}${r.water ? "~g." + r.water : ""}`; }

  const wake = () => { ticks(); weather(); sync(); };
  const wait = setInterval(() => { if (!A.ready) return; clearInterval(wait); setTimeout(wake, 2600); }, 300);
  setInterval(() => { if (!document.hidden) { sync(); weather(); } }, 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) sync(); else wake(); });
  if (!native && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)) addEventListener("load", () => { quiet(navigator.serviceWorker.register("sw.js")); navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.go) location.hash = "#" + e.data.go; }); });
})();

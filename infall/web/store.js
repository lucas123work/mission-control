/* store.js: where everything is kept. The same few calls sit on Claude's database here, or on this device in the standalone app.
   Writes go out one at a time per document, quick taps are joined into one write, and a slow save never makes the screen jump back. */
(function () {
  "use strict";
  const APP = window.APP || {}, COLS = ["ventures", "leads", "tasks", "dates", "captures", "roadmap", "opps", "reviews", "days", "bosses", "journal", "places", "spend", "people", "prep", "stories", "built", "study", "rewards", "challenges", "lineup", "hub"];
  const ONES = { metrics: APP.clients || "metrics/clients", player: "player/main", weather: "weather/latest" };
  const S = { metrics: null, player: null, weather: null }; COLS.forEach(c => S[c] = []);
  const isObj = x => x && typeof x === "object" && !Array.isArray(x);
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const bare = o => { const c = { ...o }; delete c.id; return c; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let db = null, kind = "none", changed = () => { }, failed = () => { }, live = false; const offs = [];

  /* ---------- the outbox ---------- */
  const box = {};                                    // path: {going, next, wait}, where a job is {patch, get, fresh}
  const pending = path => { const q = box[path]; return q ? [q.going, q.next].filter(Boolean) : []; };
  const overlay = (path, data) => pending(path).reduce((d, j) => merge(d || {}, j.patch), data);
  function push(path, patch, whole, fresh) {
    if (!db) { failed({ code: "none" }); return Promise.resolve(false); }
    const q = box[path] || (box[path] = { next: null, going: null, wait: [] });
    q.next = q.next ? { patch: merge(q.next.patch, patch), get: whole, fresh: q.next.fresh || fresh } : { patch, get: whole, fresh };
    const p = new Promise(ok => q.wait.push(ok)); if (!q.going) pump(path); return p;
  }
  async function pump(path) {
    const q = box[path]; while (q.next) {
      const j = q.going = q.next, done = q.wait; q.next = null; q.wait = []; let ok = false;
      for (let i = 0; i < 4 && !ok; i++) {
        try { const ref = db.doc(path); if (j.fresh) await ref.set(j.get()); else try { await ref.update(j.patch); } catch (e) { if (e && e.code === "invalid_argument") await ref.set(j.get()); else throw e; } ok = true; }
        catch (e) { const c = e && e.code; if (i < 3 && (c === "unavailable" || c === "resource_exhausted" || !c)) await wait(500 * Math.pow(2.4, i) + Math.random() * 400); else { failed(e); break; } }
      }
      q.going = null; done.forEach(f => f(ok));
    }
    delete box[path];
  }

  /* ---------- changing things: the screen first, then the save ---------- */
  function put(col, id, patch) {
    const row = S[col].find(x => x.id === id), next = merge(row || { id }, patch); S[col] = row ? S[col].map(x => x === row ? next : x) : [...S[col], next]; changed(col);
    return push(col + "/" + id, patch, () => bare(S[col].find(x => x.id === id) || next), !row);
  }
  function one(key, patch) { const was = S[key]; S[key] = merge(was || {}, patch); changed(key); return push(ONES[key], patch, () => ({ ...S[key] }), !was); }
  function set(path, data) { if (!db) return Promise.resolve(false); return push(path, data, () => data, true); }
  async function remove(col, id) { const path = col + "/" + id; if (S[col]) S[col] = S[col].filter(x => x.id !== id); gone.add(path); changed(col); if (!db) return; for (let i = 0; i < 40 && box[path]; i++) await wait(80); try { await db.doc(path).delete(); } catch (e) { failed(e); } setTimeout(() => gone.delete(path), 4000); }
  const gone = new Set();
  async function get(path) { if (!db) return null; const s = await db.doc(path).get(); return s && s.exists ? s.data() : null; }

  /* ---------- opening ---------- */
  async function open(o) {
    changed = o.changed; failed = o.failed; const cl = window.claude;
    if (cl && cl.use) { db = await cl.use("db").catch(() => null); kind = db ? "claude" : "none"; } else if (window.LocalDB) { db = await window.LocalDB.open(); kind = "local"; }
    api.kind = kind; if (!db) return false;
    const need = new Set([...COLS, ...Object.keys(ONES)]); need.delete("weather");
    await new Promise(ready => {
      const t = setTimeout(() => { if (!live) { live = true; ready(); } }, 9000), got = k => { need.delete(k); if (!live && !need.size) { live = true; clearTimeout(t); ready(); } else if (live) changed(k); };
      const bad = k => e => { if (e && e.code === "revoked") failed(e); got(k); };
      for (const c of COLS) offs.push(db.collection(c).onSnapshot(s => { const seen = new Set(), rows = s.docs.filter(d => !gone.has(c + "/" + d.id)).map(d => { seen.add(d.id); return { id: d.id, ...overlay(c + "/" + d.id, d.data()) }; }); for (const x of S[c]) if (!seen.has(x.id) && pending(c + "/" + x.id).length) rows.push(x); S[c] = rows; got(c); }, bad(c)));
      for (const k in ONES) offs.push(db.doc(ONES[k]).onSnapshot(s => { const v = s.exists ? overlay(ONES[k], s.data()) : pending(ONES[k]).length ? S[k] : null; if (k !== "weather" || v) S[k] = v; got(k); }, bad(k)));
    });
    return true;
  }

  /* ---------- your data: take it out, put it back, delete it ---------- */
  const paths = () => [...COLS.flatMap(c => S[c].map(x => [c + "/" + x.id, bare(x)])), ...Object.keys(ONES).filter(k => S[k]).map(k => [ONES[k], S[k]])];
  const photoIds = () => [...new Set(S.journal.map(j => j.photo).filter(Boolean))];
  async function each(list, n, fn) { let i = 0, bad = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const x = list[i++]; for (let t = 0; ; t++) { try { await fn(x); break; } catch (e) { if (t < 3 && (!e || !e.code || e.code === "unavailable" || e.code === "resource_exhausted")) await wait(700 * (t + 1)); else { bad++; break; } } } } })); return bad; }
  async function exportAll(withPhotos, tick) {
    const o = { app: "hq-backup", version: 2, saved: new Date().toISOString(), docs: Object.fromEntries(paths()) }, ids = withPhotos ? photoIds() : []; let n = 0;
    await each(ids, 3, async id => { const d = await get("photos/" + id); if (d) o.docs["photos/" + id] = d; if (tick) tick(++n, ids.length); }); return o;
  }
  const known = p => { const [c, id, more] = String(p).split("/"); return !more && !!id && (COLS.includes(c) || c === "photos" || Object.values(ONES).includes(p) || p === "player/widget") && /^[\w\-.~:@+]+$/.test(id); };
  function readBackup(text) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error("That file isn't a backup"); }
    if (!o || o.app !== "hq-backup" || !isObj(o.docs)) throw new Error("That file isn't a backup from this app");
    const l = Object.entries(o.docs).filter(([p, d]) => known(p) && isObj(d) && JSON.stringify(d).length < 256000); if (!l.length) throw new Error("That backup is empty"); return { saved: o.saved, list: l, skipped: Object.keys(o.docs).length - l.length };
  }
  const restore = (b, tick) => { let n = 0; return each(b.list, 5, async ([p, d]) => { await db.doc(p).set(d); if (tick) tick(++n, b.list.length); }); };
  async function wipe(tick) {
    const l = [...paths().map(p => p[0]), ...photoIds().map(i => "photos/" + i), "player/widget"]; let n = 0;
    const bad = await each(l, 5, async p => { await db.doc(p).delete(); if (tick) tick(++n, l.length); });
    if (!bad) { COLS.forEach(c => S[c] = []); S.metrics = S.player = S.weather = null; try { Object.keys(localStorage).filter(k => k.startsWith("hq.")).forEach(k => localStorage.removeItem(k)); } catch (e) { } } return bad;
  }
  const api = window.Store = { S, COLS, open, put, one, set, get, remove, exportAll, readBackup, restore, wipe, merge, kind, size: () => paths().reduce((s, p) => s + JSON.stringify(p[1]).length, 0), count: () => paths().length, busy: () => Object.keys(box).length };
})();

/* store.js: where everything is kept: Claude's database here, or this device if that is not available.
   Writes go out one at a time per document, quick taps are joined into one write, and a slow save never makes the screen jump back. */
(function () {
  "use strict";
  const APP = window.APP || {}, COLS = ["projects", "files", "sessions", "agents", "queue"];
  const ONES = { me: "me/main" };
  const S = { me: null }; COLS.forEach(c => S[c] = []);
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
  function one(key, patch) { S[key] = merge(S[key] || {}, patch); changed(key); return push(ONES[key], patch, () => ({ ...S[key] }), false); }
  async function remove(col, id) { const path = col + "/" + id; if (S[col]) S[col] = S[col].filter(x => x.id !== id); gone.add(path); changed(col); if (!db) return; for (let i = 0; i < 40 && box[path]; i++) await wait(80); try { await db.doc(path).delete(); } catch (e) { failed(e); } setTimeout(() => gone.delete(path), 4000); }
  const gone = new Set();

  /* ---------- opening ---------- */
  async function open(o) {
    changed = o.changed; failed = o.failed; const cl = window.claude;
    if (cl && cl.use) { db = await Promise.race([cl.use("db").catch(() => null), wait(15000).then(() => null)]); kind = "claude"; } if (!db) { db = local(); kind = "local"; }
    api.kind = kind; if (!db) return false;
    const need = new Set([...COLS, ...Object.keys(ONES)]); 
    await new Promise(ready => {
      const t = setTimeout(() => { if (!live) { live = true; ready(); } }, 9000), got = k => { need.delete(k); if (!live && !need.size) { live = true; clearTimeout(t); ready(); } else if (live) changed(k); };
      const bad = k => e => { if (e && e.code === "revoked") failed(e); got(k); };
      for (const c of COLS) offs.push(db.collection(c).onSnapshot(s => { const seen = new Set(), rows = s.docs.filter(d => !gone.has(c + "/" + d.id)).map(d => { seen.add(d.id); return { id: d.id, ...overlay(c + "/" + d.id, d.data()) }; }); for (const x of S[c]) if (!seen.has(x.id) && pending(c + "/" + x.id).length) rows.push(x); S[c] = rows; got(c); }, bad(c)));
      for (const k in ONES) offs.push(db.doc(ONES[k]).onSnapshot(s => { const v = s.exists ? overlay(ONES[k], s.data()) : pending(ONES[k]).length ? S[k] : null; S[k] = v; got(k); }, bad(k)));
    });
    return true;
  }

  /* ---------- your data: take it out, put it back ---------- */
  const paths = () => [...COLS.flatMap(c => S[c].map(x => [c + "/" + x.id, bare(x)])), ...Object.keys(ONES).filter(k => S[k]).map(k => [ONES[k], S[k]])];
  const exportAll = () => ({ app: "studio-backup", version: 1, saved: new Date().toISOString(), docs: Object.fromEntries(paths()) });
  const known = p => { const [c, id, more] = String(p).split("/"); return !more && !!id && (COLS.includes(c) || p === "me/main") && /^[\w\-.~]+$/.test(id); };
  function readBackup(text) { let o; try { o = JSON.parse(text); } catch (e) { throw new Error("That file isn't a backup"); } if (!o || o.app !== "studio-backup" || !isObj(o.docs)) throw new Error("That file isn't a backup from this page"); return Object.entries(o.docs).filter(([p, d]) => known(p) && isObj(d)); }
  async function restore(list) { let bad = 0; for (const [p, d] of list) { try { await db.doc(p).set(d); } catch (e) { bad++; } } return bad; }
  /* the same calls on this device only */
  function local() {
    let D = {}; try { D = JSON.parse(localStorage.getItem("studio.db") || "{}"); } catch (e) { } const subs = new Set(), save = () => { try { localStorage.setItem("studio.db", JSON.stringify(D)); } catch (e) { } subs.forEach(f => f()); }, snap = p => ({ id: p.split("/")[1], exists: p in D, data: () => D[p] });
    return { doc: p => ({ get: async () => snap(p), set: async v => { D[p] = JSON.parse(JSON.stringify(v)); save(); }, update: async v => { if (!(p in D)) throw { code: "invalid_argument" }; D[p] = merge(D[p], JSON.parse(JSON.stringify(v))); save(); }, delete: async () => { delete D[p]; save(); }, onSnapshot(f) { const g = () => f(snap(p)); subs.add(g); setTimeout(g); return () => subs.delete(g); } }), collection: c => ({ onSnapshot(f) { const g = () => f({ docs: Object.keys(D).filter(p => p.startsWith(c + "/")).map(snap) }); subs.add(g); setTimeout(g); return () => subs.delete(g); } }) };
  }
  const api = window.Store = { S, open, put, one, remove, exportAll, readBackup, restore, kind, busy: () => Object.keys(box).length };
})();

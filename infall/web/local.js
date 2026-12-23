/* local.js: the database for the standalone app. Everything stays on this device, in IndexedDB, behind the same calls as Claude's database. */
(function () {
  "use strict";
  const NAME = "hq", BIG = p => p.startsWith("photos/");       // photos are read when needed, the rest lives in memory
  const isObj = x => x && typeof x === "object" && !Array.isArray(x), clone = x => JSON.parse(JSON.stringify(x));
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const oops = (code, message) => Object.assign(new Error(message || code), { code });
  function idb() { return new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore("docs"); r.onsuccess = () => ok(r.result); r.onerror = () => no(oops("unavailable", "Storage is off on this device")); }); }
  async function open() {
    const d = await idb(), mem = new Map(), subs = new Set(), chan = "BroadcastChannel" in window ? new BroadcastChannel(NAME) : null;
    const tx = (mode, f) => new Promise((ok, no) => { const t = d.transaction("docs", mode), r = f(t.objectStore("docs")); if (mode === "readwrite" && t.commit) t.commit(); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(oops(t.error && t.error.name === "QuotaExceededError" ? "quota_exceeded" : "unavailable")); });
    await new Promise((ok, no) => { const r = d.transaction("docs").objectStore("docs").openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); if (!BIG(c.key)) mem.set(c.key, c.value); c.continue(); }; r.onerror = () => no(oops("unavailable")); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    const snap = p => ({ id: p.split("/").pop(), exists: mem.has(p), data: () => mem.has(p) ? clone(mem.get(p)) : undefined, metadata: { fromCache: false, hasPendingWrites: false } });
    const list = c => { const docs = [...mem.keys()].filter(p => p.startsWith(c + "/") && p.split("/").length === 2).sort().map(snap); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {} }; };
    const tell = p => { const c = p.split("/")[0]; for (const s of subs) if (s.doc === p || s.col === c) queueMicrotask(() => subs.has(s) && s.fn(s.doc ? snap(p) : list(c))); };
    const check = x => { if (!isObj(x)) throw oops("invalid_argument"); if (JSON.stringify(x).length > 262144) throw oops("invalid_argument", "Too big"); };
    async function write(p, v) { if (v === undefined) { mem.delete(p); await tx("readwrite", s => s.delete(p)); } else { if (!BIG(p)) mem.set(p, v); await tx("readwrite", s => s.put(v, p)); } tell(p); if (chan) chan.postMessage(p); }
    if (chan) chan.onmessage = async e => { const p = String(e.data); if (BIG(p)) return; const v = await tx("readonly", s => s.get(p)); if (v === undefined) mem.delete(p); else mem.set(p, v); tell(p); };
    const sub = s => { subs.add(s); queueMicrotask(() => subs.has(s) && s.fn(s.doc ? snap(s.doc) : list(s.col))); return () => subs.delete(s); };
    return {
      doc: p => ({ id: p.split("/").pop(), path: p, get: async () => { if (!BIG(p)) return snap(p); const v = await tx("readonly", s => s.get(p)); return { id: p.split("/").pop(), exists: v !== undefined, data: () => v }; }, set: async x => { check(x); await write(p, clone(x)); }, update: async x => { const was = BIG(p) ? await tx("readonly", s => s.get(p)) : mem.get(p); if (!was) throw oops("invalid_argument", "No such document"); const n = merge(was, clone(x)); check(n); await write(p, n); }, delete: () => write(p, undefined), onSnapshot: fn => sub({ doc: p, fn }) }),
      collection: c => ({ path: c, onSnapshot: fn => sub({ col: c, fn }), get: async () => list(c), doc: id => null })
    };
  }
  window.LocalDB = { open };
})();

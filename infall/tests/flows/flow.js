/* A page with a few hands: tap, fill, save, and look at what was stored. */
const { boot, demo, PROFILE } = require("../rig.js"), path = require("path"), assert = require("node:assert/strict");
const DIR = process.env.APP_DIR ? path.resolve(process.env.APP_DIR) : path.join(__dirname, "..", "..", "www"), TODAY = "2026-12-22";
async function open(o = {}) {
  const r = await boot({ dir: DIR, seed: demo(), wait: 1700, ...o }), p = r.page; await p.waitForFunction(() => window.HQ && HQ.A.ready, null, { timeout: 40000 });
  const x = {
    ...r, p, js: (f, a) => p.evaluate(f, a),
    doc: path => p.evaluate(k => window.__D[k] ?? null, path),
    docs: c => p.evaluate(k => Object.fromEntries(Object.entries(window.__D).filter(([p]) => p.startsWith(k + "/"))), c),
    until: async (f, what, a, ms = 30000) => { const t = Date.now(); let last; while (Date.now() - t < ms) { last = await p.evaluate(f, a).catch(e => String(e)); if (last && !(typeof last === "string" && last.startsWith("Error"))) return last; await p.waitForTimeout(80); } assert.fail(`Never happened: ${what}. Last: ${JSON.stringify(last)}`); },
    day: () => x.doc("days/" + TODAY), xp: () => p.evaluate(() => HQ.G.dx()),
    clear: async () => { for (let i = 0; i < 6; i++) { const on = await p.evaluate(() => { const c = document.querySelector(".cine"); if (!c) return false; const b = [...c.querySelectorAll("button")].find(b => /keep going|close|skip|back to it|show me/i.test(b.textContent)); if (b) b.click(); return true; }); if (!on) return; await p.waitForTimeout(500); } },
    tap: async (name, o = {}) => { const l = (o.in ? p.locator(o.in) : p).getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }); await l.nth(o.n || 0).click({ timeout: 25000 }); await p.waitForTimeout(o.wait ?? 120); },
    click: async (sel, o = {}) => { await p.locator(sel).filter({ visible: true }).nth(o.n || 0).click({ timeout: 25000 }); await p.waitForTimeout(o.wait ?? 120); },
    fill: (id, v) => p.fill("#" + id, String(v)),
    save: async () => { await p.locator(".sheet .foot .btn.main").last().click({ timeout: 25000 }); await p.waitForTimeout(420); },
    shut: async () => { await p.evaluate(() => UI.closeSheet(true)); await p.waitForTimeout(60); },
    go: async (t, k) => { await x.clear(); await p.evaluate(([t, k]) => HQ.A.go(t, k, true), [t, k]); await p.waitForTimeout(350); },
    // quiet means no celebration on screen or on its way, twice in a row
    calm: async () => { for (let i = 0, still = 0; i < 40 && still < 2; i++) { await p.waitForTimeout(i ? 500 : 900); still = await p.evaluate(() => !HQ.G.holding() && !document.querySelector(".cine")) ? still + 1 : 0; if (!still) await x.clear(); } }
  };
  return x;
}
module.exports = { open, demo, PROFILE, TODAY, assert, DIR };

/* Where live prices come from. Both feeds answer the same questions:
   bars(s, tf, since) -> [[openTimeMs, open, high, low, close], ...] oldest first, the last one still forming. tf is '5m', '15m', '1h' or '4h'
   ticks(list) -> the latest price for each market number in the list
   quotes(coins) -> [best bid, best ask] for each coin, or null */
const FEED = (() => {
  const { MARKETS, BAR } = TE, of = s => typeof s == 'object' ? s : MARKETS[s], MS = { '1m': BAR / 5, '5m': BAR, '15m': 3 * BAR, '1h': 12 * BAR, '4h': 48 * BAR };
  const pair = (b, a) => b > 0 && a >= b && a / b < 1.02 ? [b, a] : null;
  const binance = {
    name: 'Binance', beat: 2500, batch: 99, near: 'the Binance exchange',
    async get(p) { const r = await fetch('https://data-api.binance.vision/api/v3/' + p, { cache: 'no-store' }); if (!r.ok) throw { code: 'http', message: 'Binance answered ' + r.status, retryable: r.status >= 500 }; return r.json(); },
    /* a thousand candles a call; up to three calls, so ten days of 5-minute candles */
    async bars(s, tf, since) { const u = MS[tf], now = Date.now(); let from = Math.max(since ? since - u : now - 60 * u, now - 2990 * u), out = []; for (let k = 0; k < 3 && from < now; k++) { const l = (await this.get(`klines?symbol=${of(s).bn}&interval=${tf}&limit=1000&startTime=${Math.floor(from)}`)).map(r => [r[0], +r[1], +r[2], +r[3], +r[4]]); out = out.concat(l); if (l.length < 1000) break; from = l.at(-1)[0] + u; } return out; },
    async ticks(list) { const m = new Map((await this.get('ticker/price?symbols=' + encodeURIComponent(JSON.stringify(list.map(s => MARKETS[s].bn))))).map(r => [r.symbol, +r.price])); return list.map(s => m.get(MARKETS[s].bn) || null); },
    /* [bid, ask] for each coin */
    async quotes(list) { const l = list.filter(m => m.bn), m = new Map((await this.get('ticker/bookTicker?symbols=' + encodeURIComponent(JSON.stringify(l.map(x => x.bn))))).map(r => [r.symbol, pair(+r.bidPrice, +r.askPrice)])); return list.map(x => m.get(x.bn) || null); },
  };
  /* Crypto.com's connector, called with the viewer's own claude.ai account */
  const NAME = 'Crypto.com', num = (o, ks) => { for (const k of ks) if (o[k] != null && Number.isFinite(+o[k])) return +o[k]; return null; };
  const rows = (x, ok, d = 0) => { if (d > 6 || x == null) return null; if (typeof x == 'string') { const i = x.search(/[{[]/); if (i < 0) return null; try { return rows(JSON.parse(x.slice(i)), ok, d + 1); } catch { return null; } } if (Array.isArray(x)) { if (x.length && x.some(r => r && typeof r == 'object' && ok(r))) return x.filter(ok); for (const y of x) { const r = rows(y, ok, d + 1); if (r) return r; } return null; } if (typeof x == 'object') { if (ok(x)) return [x]; for (const y of Object.values(x)) if (y && (typeof y == 'object' || typeof y == 'string')) { const r = rows(y, ok, d + 1); if (r) return r; } } return null; };
  const parts = r => [r?.structuredContent, r?.payload, ...(r?.content || []).filter(c => c.type == 'text').map(c => c.text)];
  const find = (r, ok) => { let best = null; for (const p of parts(r)) { const l = rows(p, ok); if (l && (!best || l.length > best.length)) best = l; } return best; };
  const T = ['t', 'timestamp', 'start', 'start_time', 'time', 'open_time'], when = o => { for (const k of T) { const v = o[k]; if (v == null) continue; const n = Number.isFinite(+v) ? +v : Date.parse(v); if (n > 1e9) return n > 1e14 ? n / 1e6 : n > 1e11 ? n : n * 1e3; } return null; };
  function connector(mcp) {
    let tool = null;
    return {
      name: NAME, beat: 6000, batch: 8, near: 'the Crypto.com exchange', mcp,
      async tools() { if (tool) return tool; let l = []; try { l = (await mcp.listTools()).servers.find(s => s.server == NAME)?.tools.map(t => t.name) || []; } catch (e) { if (e.code != 'rate_limited' && e.code != 'server_unavailable') throw e; } const by = w => l.find(n => n.toLowerCase() == w) || w; const m = { bars: by('get_candlestick'), tick: by('get_ticker') }; if (l.length) tool = m; return m; },
      async call(t, a) { return mcp.callTool(NAME, t, a, { cache: false }); },
      /* always the latest 50 candles: four hours of 5m, twelve of 15m, two days of 1h, eight days of 4h */
      async bars(s, tf) {
        const l = find(await this.call((await this.tools()).bars, { instrument_name: of(s).cdc, timeframe: tf }), o => when(o) && num(o, ['c', 'close']) != null && num(o, ['h', 'high']) != null);
        if (!l) throw { code: 'shape', message: `No candles came back for ${of(s).name}` };
        return l.map(o => [Math.floor(when(o) / MS[tf]) * MS[tf], num(o, ['o', 'open']), num(o, ['h', 'high']), num(o, ['l', 'low']), num(o, ['c', 'close'])]).sort((a, b) => a[0] - b[0]);
      },
      async ticks(list) { const t = await this.tools(), last = o => num(o, ['last', 'a', 'last_price', 'price']); return Promise.all(list.map(async s => { const l = find(await this.call(t.tick, { instrument_name: MARKETS[s].cdc }), o => last(o) != null); return l ? last(l[0]) : null; })); },
      async quotes(list) { const t = await this.tools(); return Promise.all(list.map(async m => { const l = find(await this.call(t.tick, { instrument_name: m.cdc }), o => num(o, ['best_bid', 'b']) != null && num(o, ['best_ask', 'k']) != null); return l ? pair(num(l[0], ['best_bid', 'b']), num(l[0], ['best_ask', 'k'])) : null; })); },
    };
  }
  async function open() { if (!window.claude?.use) return binance; const m = await Promise.race([window.claude.use('mcp'), new Promise(r => setTimeout(r, 20000, null))]); if (!m) throw { code: 'no_mcp' }; return connector(m); }
  return { open, binance, connector, NAME };
})();

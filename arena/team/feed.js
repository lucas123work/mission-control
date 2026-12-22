/* Where live prices come from. Both feeds answer the same two questions:
   bars(s, n, since) -> [[openTimeMs, open, high, low, close], ...] oldest first, the last one still forming; ticks() -> [price per coin] */
const FEED = (() => {
  const { COINS, BAR } = TE;
  const binance = {
    name: 'Binance', depth: 1000, beat: 2500, near: 'the Binance exchange',
    async get(p) { const r = await fetch('https://data-api.binance.vision/api/v3/' + p, { cache: 'no-store' }); if (!r.ok) throw { code: 'http', message: 'Binance answered ' + r.status }; return r.json(); },
    async bars(s, n) { return (await this.get(`klines?symbol=${COINS[s]}USDT&interval=5m&limit=${Math.min(1000, n)}`)).map(k => [k[0], +k[1], +k[2], +k[3], +k[4]]); },
    async ticks() { const m = new Map((await this.get('ticker/price?symbols=' + encodeURIComponent(JSON.stringify(COINS.map(c => c + 'USDT'))))).map(r => [r.symbol, +r.price])); return COINS.map(c => m.get(c + 'USDT') || null); },
  };
  /* Crypto.com's connector, called with the viewer's own claude.ai account */
  const NAME = 'Crypto.com', num = (o, ks) => { for (const k of ks) if (o[k] != null && Number.isFinite(+o[k])) return +o[k]; return null; };
  const rows = (x, ok, d = 0) => { if (d > 6 || x == null) return null; if (typeof x == 'string') { const i = x.search(/[{[]/); if (i < 0) return null; try { return rows(JSON.parse(x.slice(i)), ok, d + 1); } catch { return null; } } if (Array.isArray(x)) { if (x.length && x.some(r => r && typeof r == 'object' && ok(r))) return x.filter(ok); for (const y of x) { const r = rows(y, ok, d + 1); if (r) return r; } return null; } if (typeof x == 'object') { if (ok(x)) return [x]; for (const y of Object.values(x)) if (y && (typeof y == 'object' || typeof y == 'string')) { const r = rows(y, ok, d + 1); if (r) return r; } } return null; };
  const parts = r => [r?.structuredContent, r?.payload, ...(r?.content || []).filter(c => c.type == 'text').map(c => c.text)];
  const find = (r, ok) => { let best = null; for (const p of parts(r)) { const l = rows(p, ok); if (l && (!best || l.length > best.length)) best = l; } return best; };
  const T = ['t', 'timestamp', 'start', 'start_time', 'time', 'open_time'], when = o => { for (const k of T) { const v = o[k]; if (v == null) continue; const n = Number.isFinite(+v) ? +v : Date.parse(v); if (n > 1e9) return n > 1e14 ? n / 1e6 : n > 1e11 ? n : n * 1e3; } return null; };
  function connector(mcp) {
    let tool = null; const pair = COINS.map(c => c + '_USD');
    return {
      name: NAME, depth: 50, beat: 6000, near: 'the Crypto.com exchange', mcp,
      async tools() { if (tool) return tool; let l = []; try { l = (await mcp.listTools()).servers.find(s => s.server == NAME)?.tools.map(t => t.name) || []; } catch (e) { if (e.code != 'rate_limited' && e.code != 'server_unavailable') throw e; } const by = w => l.find(n => n.toLowerCase() == w) || w; const m = { bars: by('get_candlestick'), tick: by('get_ticker') }; if (l.length) tool = m; return m; },
      async call(t, a) { return mcp.callTool(NAME, t, a, { cache: false }); },
      /* 50 candles at most per call, so anything older than about four hours comes from longer candles */
      async bars(s, n, since) {
        const t = await this.tools(), get = async tf => {
          const l = find(await this.call(t.bars, { instrument_name: pair[s], timeframe: tf }), o => when(o) && num(o, ['c', 'close']) != null && num(o, ['h', 'high']) != null);
          if (!l) throw { code: 'shape', message: `No candles came back for ${COINS[s]}` };
          return l.map(o => [when(o), num(o, ['o', 'open']), num(o, ['h', 'high']), num(o, ['l', 'low']), num(o, ['c', 'close'])]).sort((a, b) => a[0] - b[0]);
        };
        let l = (await get('5m')).map(r => [Math.floor(r[0] / BAR) * BAR, ...r.slice(1)]);
        for (const [tf, k] of [['15m', 3], ['1h', 12], ['4h', 48]]) if (since && l[0][0] > since) l = TE.split(await get(tf), k).filter(r => r[0] < l[0][0]).concat(l);
        return l;
      },
      async ticks() {
        const t = await this.tools(), last = o => num(o, ['last', 'a', 'last_price', 'price']);
        return Promise.all(pair.map(async p => { const l = find(await this.call(t.tick, { instrument_name: p }), o => last(o) != null); return l ? last(l[0]) : null; }));
      },
    };
  }
  async function open() { if (!window.claude?.use) return binance; const m = await Promise.race([window.claude.use('mcp'), new Promise(r => setTimeout(r, 20000, null))]); if (!m) throw { code: 'no_mcp' }; return connector(m); }
  return { open, binance, connector, NAME };
})();

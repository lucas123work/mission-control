#!/usr/bin/env python3
"""Turns raw readings into the two small documents the hub shows. Reads files, writes files, touches nothing else.
  python3 hub/pulse.py channel OLD.jsonl OUT.json   reads both channels now (videos/channel/stats.py) and adds the reading to the history in OLD
  python3 hub/pulse.py trades LIVE.jsonl OUT.json   sums up the trading page's saved documents
OLD and LIVE are what the db tools save with as_file: one JSON document per line. A missing or empty OLD starts a new history.
A number that could not be read keeps its last value and its last time, never a guess."""
import json, pathlib, subprocess, sys, time

SYMS = ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'LINK', 'LTC', 'SUI', 'DOGE', 'SHIB', 'PEPE', 'BONK', 'FLOKI', 'TRUMP', 'NVDA', 'TSLA', 'AAPL', 'AMD', 'META', 'GOOGL', 'PLTR', 'INTC', 'MSTR', 'QQQ']


def docs(path):
    out = {}
    p = pathlib.Path(path)
    for line in p.read_text().splitlines() if p.exists() else []:
        line = line.strip()
        if line.startswith('{'):
            try:
                d = json.loads(line)
            except ValueError:
                continue
            if isinstance(d.get('data'), dict):
                out[d.get('id') or 'doc'] = d['data']
    return out


def thin(rows, n):
    """At most n rows, always keeping the first and the last."""
    if len(rows) <= n:
        return rows
    k = (len(rows) - 1) / (n - 1)
    return [rows[round(i * k)] for i in range(n)]


def views(p):
    v = [x['v'] for x in (p.get('videos') or {}).values() if isinstance(x.get('v'), int)]
    return sum(v) if v else None


def channel(old, out):
    new = {}
    for i in range(3):                                      # TikTok sometimes leaves the list of videos out, so ask again
        time.sleep(4 * i)
        got = subprocess.run([sys.executable, str(pathlib.Path(__file__).parents[1] / 'videos/channel/stats.py'), '--doc'], capture_output=True, text=True).stdout
        now = json.loads(got)['data'] if got.strip() else {}
        for k, v in now.items():
            new[k] = {**new.get(k, {}), **v}
        if (new.get('tt') or {}).get('videos') and new.get('yt'):
            break
    d = next(iter(docs(old).values()), {})
    was = d.get('h') or []
    res = {'yt': {**d.get('yt', {}), **new.get('yt', {})}, 'tt': {**d.get('tt', {}), **new.get('tt', {})}, 'h': was}
    if new:
        now = int(time.time() * 1000)
        y, t = new.get('yt', {}), new.get('tt', {})
        row = {'t': now, 'ys': y.get('subs'), 'yv': y.get('views'), 'tf': t.get('followers'), 'tv': views(t)}
        row = {k: v for k, v in row.items() if v is not None}
        rows = was + ([row] if len(row) > 1 else [])
        cut = now - 48 * 36e5                               # two days of hourly readings, then one a day
        day = {}
        for r in rows:
            if r['t'] < cut:
                day[int(r['t'] // 864e5)] = r
        res.update(at=now, h=[day[k] for k in sorted(day)][-370:] + [r for r in rows if r['t'] >= cut])
    pathlib.Path(out).write_text(json.dumps(res, ensure_ascii=False))
    print('channel: read', ', '.join(new) or 'nothing', '| readings kept', len(res['h']))


def trades(live, out):
    d = {k: json.loads(v['s']) for k, v in docs(live).items() if k in ('contest', 'solo')}
    c, s = d['contest'], d['solo']
    px = [b[-1][3] for b in json.loads(docs(live)['candles']['s'])['b']] if 'candles' in docs(live) else [None] * 24
    r = lambda x, n=2: round(x, n)
    mine = [{'s': SYMS[p['s']], 'q': p['q'], 'px': p['px'], 'mk': px[p['s']], 't': p['t'], 'got': r(p.get('got') or 0), 'why': p.get('why', '')[:140]} for p in s['hold']]
    book = {}
    for a in c['ag']:
        for p in a['pos']:
            k = (p['s'], p['q'] > 0)
            b = book.setdefault(k, {'s': SYMS[p['s']], 'q': 0, 'cost': 0, 'n': 0, 'mk': px[p['s']], 't': p['t']})
            b['q'] += p['q']; b['cost'] += p['q'] * p['px']; b['n'] += 1; b['t'] = min(b['t'], p['t'])
    team = [{**{k: v for k, v in b.items() if k != 'cost'}, 'px': b['cost'] / b['q']} for b in book.values()]
    team.sort(key=lambda b: -abs(b['q'] * b['px']))
    shut = [{'who': x['nm'], 's': SYMS[x['s']], 'd': x['d'], 'pnl': r(x['pnl']), 't': x['t1'], 'why': x['why'][:80]} for x in c['tape'][-8:]][::-1]
    best = sorted(c['ag'], key=lambda a: -a['eq'])
    res = {
        'at': int(time.time() * 1000),
        'solo': {'start': s['start'], 'last': s['last'], 'eq': r(s['eq']), 'pot': 10000, 'n': s['n'], 'hist': [{'t': t, 'v': r(v, 6)} for t, v in thin(s['hist'], 120)], 'open': mine},
        'team': {'start': c['start'], 'last': c['last'], 'eq': r(sum(a['eq'] for a in c['ag'])), 'pot': 10000 * len(c['ag']), 'n': c['n'],
                 'hist': [{'t': x[0], 'b': r(x[1], 6), 'v': r(x[3], 6)} for x in thin(c['curve'], 160)], 'open': team, 'shut': shut,
                 'best': [{'n': a['name'], 'eq': r(a['eq'])} for a in best[:3]], 'up': sum(a['eq'] > 10000 for a in c['ag']), 'of': len(c['ag'])},
    }
    pathlib.Path(out).write_text(json.dumps(res, ensure_ascii=False))
    print('trades: solo', res['solo']['eq'], 'team', res['team']['eq'], '| open', len(mine), '+', len(team), 'markets')


if __name__ == '__main__':
    {'channel': channel, 'trades': trades}[sys.argv[1]](*sys.argv[2:4])

"""Real market data. Two sources, same exchange, same symbols:

* history - Binance's public bulk archive (hourly bars, free, no key)
* live    - Binance's public market-data API (free, no key, read-only)

Nothing here can place an order. There are no exchange keys anywhere in this
project; every trade the agents make is simulated.
"""
import csv
import io
import os
import re
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import numpy as np
import requests

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
HOUR = 3600

# name shown on the page, exchange symbol, asset class
UNIVERSE = [
    ("BTC", "BTCUSDT", "crypto"), ("ETH", "ETHUSDT", "crypto"),
    ("BNB", "BNBUSDT", "crypto"), ("SOL", "SOLUSDT", "crypto"),
    ("XRP", "XRPUSDT", "crypto"), ("ADA", "ADAUSDT", "crypto"),
    ("DOGE", "DOGEUSDT", "crypto"), ("LINK", "LINKUSDT", "crypto"),
    ("LTC", "LTCUSDT", "crypto"), ("AVAX", "AVAXUSDT", "crypto"),
    ("DOT", "DOTUSDT", "crypto"),
    ("GOLD", "PAXGUSDT", "gold"), ("EUR", "EURUSDT", "fx"),
    # Tokenised shares: 1 token tracks 1 share, trades around the clock.
    ("TSLA", "TSLABUSDT", "stock"), ("NVDA", "NVDABUSDT", "stock"),
    ("AAPL", "AAPLBUSDT", "stock"), ("AMZN", "AMZNBUSDT", "stock"),
    ("GOOGL", "GOOGLBUSDT", "stock"), ("META", "METABUSDT", "stock"),
    ("MSFT", "MSFTBUSDT", "stock"), ("COIN", "COINBUSDT", "stock"),
    ("MSTR", "MSTRBUSDT", "stock"), ("PLTR", "PLTRBUSDT", "stock"),
    ("SPY", "SPYBUSDT", "stock"), ("QQQ", "QQQBUSDT", "stock"),
]
NAMES = [u[0] for u in UNIVERSE]
SYMBOLS = [u[1] for u in UNIVERSE]
CLASSES = [u[2] for u in UNIVERSE]

ARCHIVE = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision"
LIVE_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"]


class Market:
    """Hourly bars on one shared clock. Arrays are [time, asset]."""

    def __init__(self, ts, o, h, l, c, v):
        self.ts, self.o, self.h, self.l, self.c, self.v = ts, o, h, l, c, v

    def __len__(self):
        return len(self.ts)

    def tail(self, n):
        return Market(*(a[-n:] for a in (self.ts, self.o, self.h, self.l, self.c, self.v)))

    def save(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        np.savez_compressed(path, ts=self.ts, o=self.o, h=self.h, l=self.l, c=self.c, v=self.v)

    @classmethod
    def load(cls, path):
        z = np.load(path)
        return cls(*(z[k] for k in ("ts", "o", "h", "l", "c", "v")))


def from_rows(per_symbol, start, end):
    """Align {symbol: [(ts,o,h,l,c,quote_volume)]} onto one hourly grid.

    Before an asset is listed it is NaN, so nobody can trade it. Gaps after
    listing (exchange outages) are carried forward flat with zero volume.
    """
    ts = np.arange(start, end + 1, HOUR, dtype=np.int64)
    A = np.full((5, len(ts), len(SYMBOLS)), np.nan)
    for j, sym in enumerate(SYMBOLS):
        rows = per_symbol.get(sym)
        if not rows:
            continue
        r = np.array(rows, dtype=float)
        i = ((r[:, 0] - start) // HOUR).astype(int)
        ok = (i >= 0) & (i < len(ts))
        A[:, i[ok], j] = r[ok, 1:6].T
        c = A[3, :, j]
        idx = np.where(np.isfinite(c), np.arange(len(ts)), -1)
        idx = np.maximum.accumulate(idx)
        gap = ~np.isfinite(c) & (idx >= 0)
        for k in range(4):
            A[k, gap, j] = c[idx[gap]]
        A[4, gap, j] = 0.0
    return Market(ts, *A)


# ---------------------------------------------------------------- history

def _fetch(url, params=None):
    """GET with back-off: the archive answers 503 to bursts of requests."""
    for attempt in range(7):
        try:
            r = requests.get(url, params=params, timeout=60)
            if r.status_code == 404:
                raise FileNotFoundError(url)
            r.raise_for_status()
            return r
        except requests.RequestException:
            if attempt == 6:
                raise
            time.sleep(0.5 * 2 ** attempt)


def _list(prefix):
    out, marker = [], ""
    while True:
        t = _fetch(ARCHIVE, {"delimiter": "/", "prefix": prefix, "marker": marker}).text
        keys = [k for k in re.findall(r"<Key>([^<]+)</Key>", t)]
        out += [k for k in keys if k.endswith(".zip")]
        if "<IsTruncated>true" not in t or not keys:
            return out
        marker = keys[-1]


def _read_zip(key):
    r = _fetch(f"{ARCHIVE}/{key}")
    z = zipfile.ZipFile(io.BytesIO(r.content))
    rows = []
    for x in csv.reader(io.TextIOWrapper(z.open(z.namelist()[0]))):
        if not x or not x[0].isdigit():
            continue
        t = int(x[0])
        t = t // 1_000_000 if t > 10**14 else t // 1000   # archive switched to microseconds in 2025
        rows.append((t, float(x[1]), float(x[2]), float(x[3]), float(x[4]), float(x[7])))
    return rows


def download_history(first_month="2021-10", path=None, log=print):
    """Fetch every hourly bar from `first_month` to yesterday."""
    path = path or os.path.join(CACHE, "history.npz")
    with ThreadPoolExecutor(12) as ex:
        monthly = list(ex.map(lambda s: _list(f"data/spot/monthly/klines/{s}/1h/"), SYMBOLS))
        missing = [s for s, ks in zip(SYMBOLS, monthly) if not ks]
        if missing:
            raise RuntimeError(f"archive returned no files for {missing}")
        keys, daily_jobs = [], []
        for s, ks in zip(SYMBOLS, monthly):
            ks = [k for k in ks if k[-11:-4] >= first_month]
            keys += [(s, k) for k in ks]
            last = datetime.strptime(ks[-1][-11:-4], "%Y-%m").replace(tzinfo=timezone.utc)
            nxt = (last + timedelta(days=32)).replace(day=1)
            while nxt.date() < datetime.now(timezone.utc).date():
                daily_jobs.append((s, f"data/spot/daily/klines/{s}/1h/{s}-1h-{nxt:%Y-%m-%d}.zip"))
                nxt += timedelta(days=1)

        def daily(j):
            try:
                return _read_zip(j[1])
            except FileNotFoundError:
                return []           # not published yet
        log(f"downloading {len(keys)} monthly + {len(daily_jobs)} daily files")
        got = list(zip(keys, ex.map(lambda j: _read_zip(j[1]), keys)))
        got += list(zip(daily_jobs, ex.map(daily, daily_jobs)))
    per = {}
    for (s, _), rows in got:
        per.setdefault(s, []).extend(rows)
    start = min(r[0][0] for r in per.values() if r)
    end = max(max(x[0] for x in r) for r in per.values() if r)
    m = from_rows(per, start, end)
    m.save(path)
    log(f"saved {len(m)} hourly bars x {len(SYMBOLS)} assets")
    return m


# ------------------------------------------------------------------- live

def _get(path, params):
    err = None
    for host in LIVE_HOSTS:
        try:
            r = requests.get(host + path, params=params, timeout=15)
            r.raise_for_status()
            return r.json()
        except requests.RequestException as e:
            err = e
    raise ConnectionError(f"live price feed unreachable: {err}")


def fetch_klines(sym, start, end):
    """Closed hourly bars with start <= open time <= end (unix seconds)."""
    rows = []
    while start <= end:
        batch = _get("/api/v3/klines", {"symbol": sym, "interval": "1h", "limit": 1000,
                                       "startTime": start * 1000, "endTime": end * 1000})
        if not batch:
            break
        rows += [(b[0] // 1000, *(float(b[k]) for k in (1, 2, 3, 4, 7))) for b in batch]
        start = rows[-1][0] + HOUR
        if len(batch) < 1000:
            break
    return rows


def fetch_live(start, end):
    with ThreadPoolExecutor(6) as ex:
        got = list(ex.map(lambda s: fetch_klines(s, start, end), SYMBOLS))
    return from_rows(dict(zip(SYMBOLS, got)), start, end)


def fetch_prices():
    """Last traded price per asset, in UNIVERSE order (NaN if missing)."""
    import json
    got = {d["symbol"]: float(d["price"]) for d in
           _get("/api/v3/ticker/price", {"symbols": json.dumps(SYMBOLS, separators=(",", ":"))})}
    return np.array([got.get(s, np.nan) for s in SYMBOLS])


if __name__ == "__main__":
    download_history()

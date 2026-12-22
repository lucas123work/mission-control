"""Keeps the arena trading on live prices.

Once an hour it fetches the newly closed bars and advances the tournament. If
the server was asleep or offline it fetches every hour it missed and plays them
in order, so the result is the same as if it had never stopped.
"""
import base64
import gzip
import json
import os
import threading
import time

import numpy as np

from . import data, lab
from .data import HOUR
from .engine import Arena
from .strategies import Features

HERE = os.path.dirname(os.path.abspath(__file__))
SEED = os.path.join(HERE, "seed", "state.json.gz")          # population bred on 2022-26 history
STATE = os.environ.get("ARENA_STATE", os.path.join(HERE, "live_state.json.gz"))
WARMUP = 3000                                                # bars needed before indicators settle
DB_ROW = 2                                                   # the hub itself uses row 1


def _read(path):
    with gzip.open(path, "rt") as f:
        return json.load(f)


def _db():
    """Supabase client when the hub is configured with one, else None."""
    if not (os.environ.get("SUPABASE_URL") and os.environ.get("SUPABASE_KEY")):
        return None
    try:
        from supabase import create_client
        return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    except Exception as e:                                    # the arena still runs from local disk
        print("arena: Supabase unavailable:", e)
        return None


class Runner:
    def __init__(self, state_path=STATE, db=None, feed=data):
        self.path, self.db, self.feed = state_path, db, feed
        self.arena, self.market = None, None
        self.status = {"ok": False, "msg": "starting", "at": 0}
        self.saved_error = None
        self.owner, self.fetching = True, False

    # ------------------------------------------------------------ storage

    def load(self):
        found = []
        if os.path.exists(self.path):
            found.append(_read(self.path))
        if self.db:
            try:
                r = self.db.table("hub_state").select("data").eq("id", DB_ROW).execute()
                if r.data:
                    found.append(json.loads(gzip.decompress(base64.b64decode(r.data[0]["data"]["arena"]))))
            except Exception as e:
                self.saved_error = f"could not read saved arena: {e}"
                if not found:
                    raise RuntimeError(self.saved_error)     # never overwrite a record we failed to read
        if not found:
            found.append(_read(SEED))
        self.arena = Arena.load(max(found, key=lambda d: d["last_ts"]))

    def save(self):
        raw = gzip.compress(json.dumps(self.arena.dump()).encode(), 6)
        tmp = self.path + ".tmp"
        with open(tmp, "wb") as f:
            f.write(raw)
        os.replace(tmp, self.path)
        if self.db:
            try:
                self.db.table("hub_state").upsert(
                    {"id": DB_ROW, "data": {"arena": base64.b64encode(raw).decode()}}).execute()
                self.saved_error = None
            except Exception as e:
                self.saved_error = f"could not save to Supabase: {e}"

    # ------------------------------------------------------------ trading

    def _extend(self, last):
        """Make self.market cover the warm-up window through bar `last`."""
        m = self.market
        if m is None:
            m = self.feed.fetch_live(self.arena.last_ts + HOUR - WARMUP * HOUR, last)
        elif m.ts[-1] < last:
            new = self.feed.fetch_live(int(m.ts[-1]) + HOUR, last)
            parts = [np.concatenate([getattr(m, k), getattr(new, k)]) for k in ("ts", "o", "h", "l", "c", "v")]
            m = data.Market(*parts)
            for k in ("o", "h", "l", "c"):                   # a missed print carries the last price forward
                a = getattr(m, k)
                for t in range(len(m) - len(new), len(m)):
                    hole = ~np.isfinite(a[t]) & np.isfinite(m.c[t - 1])
                    a[t, hole] = m.c[t - 1, hole]
            m.v[np.isfinite(m.c) & ~np.isfinite(m.v)] = 0
        keep = int((last - self.arena.last_ts) // HOUR) + WARMUP
        self.market = m.tail(keep)

    def tick(self, now=None):
        """Play every closed hour the arena has not seen yet. Returns bars played."""
        now = int(now or time.time())
        last = now // HOUR * HOUR - HOUR                     # the bar still forming is never used
        if last <= self.arena.last_ts:
            return 0
        self._extend(last)
        m = self.market
        if m.ts[-1] != last or not np.isfinite(m.c[-1, 0]):
            raise ConnectionError("latest hour not available yet")
        t0 = int(np.searchsorted(m.ts, self.arena.last_ts + HOUR))
        # Work on a copy and swap it in when finished: viewers never see a half-played
        # hour, and a crash part-way leaves the last good state untouched.
        A = Arena.load(json.loads(json.dumps(self.arena.dump())))
        if A.phase != "live":
            A.go_live(int(m.ts[t0]), m.o[t0])
        seasons = len(A.seasons)
        A.run(m, Features(m), t0, len(m))
        if len(A.seasons) > seasons:
            lab.ask(A)                                       # new Claude strategies join next Monday
        self.arena = A
        self.save()
        return len(m) - t0

    def loop(self):
        while True:
            try:
                if self.arena is None:
                    self.load()
                if not self.tick() and self.market is None:
                    self._extend(self.arena.last_ts)         # restarted mid-hour: charts still need prices
                self.status = {"ok": True, "msg": self.saved_error or "", "at": int(time.time())}
            except Exception as e:
                self.status = {"ok": False, "msg": str(e)[:200], "at": int(time.time())}
                print("arena:", e)
            time.sleep(20 if self.status["ok"] else 60)

    def follow_prices(self):
        """True while hourly prices for the charts are still on their way.

        The trading worker downloads them in its own loop. Workers that only read
        keep a copy too, fetched in the background so no visitor waits for it.
        """
        if self.arena is None:
            return True
        last = self.arena.last_ts
        behind = self.market is None or int(self.market.ts[-1]) < last
        if behind and not self.owner and not self.fetching:
            self.fetching = True

            def work():
                try:
                    self._extend(last)
                except Exception as e:
                    print("arena: hourly prices unavailable:", e)
                finally:
                    self.fetching = False
            threading.Thread(target=work, daemon=True).start()
        return behind

    # --------------------------------------------------------------- quotes

    def quote(self):
        """Pots marked to the last traded price (between hourly decisions)."""
        px = self.feed.fetch_prices()
        A = self.arena
        eq = A.cash + A.qty @ np.nan_to_num(px)
        nav = A.nav * eq / np.where(A.eq > 0, A.eq, 1)
        return {"t": int(time.time()), "px": [None if not np.isfinite(p) else float(p) for p in px],
                "pots": {str(a): [round(float(eq[i]), 2), round(float(nav[i]), 5)] for i, a in enumerate(A.seat) if a}}


_runner = None
_lock_file = None


def start():
    """Start the background loop once per machine, however many web workers there are."""
    global _runner, _lock_file
    if _runner or os.environ.get("ARENA", "on") == "off":
        return _runner
    import fcntl
    _runner = Runner(db=_db())
    _lock_file = open(STATE + ".lock", "w")
    try:
        fcntl.flock(_lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        _runner.owner = True
        threading.Thread(target=_runner.loop, daemon=True, name="arena").start()
    except BlockingIOError:                                   # another worker trades; this one only reads
        _runner.owner = False
    return _runner


def current():
    """The arena as this worker should show it."""
    r = _runner
    if r is None:
        return Arena.load(_read(STATE if os.path.exists(STATE) else SEED)), {"ok": False, "msg": "not running", "at": 0}
    if not r.owner and os.path.exists(STATE):
        mt = os.path.getmtime(STATE)
        if getattr(r, "mt", None) != mt:
            r.arena, r.mt = Arena.load(_read(STATE)), mt
            r.status = {"ok": time.time() - mt < 2 * HOUR, "msg": "", "at": int(mt)}
    if r.arena is None:
        return Arena.load(_read(SEED)), r.status
    return r.arena, r.status


if __name__ == "__main__":
    r = Runner(db=_db())
    r.load()
    print("played", r.tick(), "hours; last bar", r.arena.last_ts)

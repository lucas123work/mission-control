"""Live running: catching up, surviving restarts and failures, and Claude Lab."""
import gzip
import json
import threading
import time
from types import SimpleNamespace as NS

import numpy as np
import pytest

from arena import lab, live, view
from arena.data import HOUR, SYMBOLS, Market
from arena.engine import WEEK, Arena
from arena.strategies import Features
from test_arena import fake_market


class Feed:
    """Stands in for the exchange: serves a market we already know."""

    def __init__(self, m):
        self.m, self.down, self.calls = m, False, 0

    def fetch_live(self, start, end):
        self.calls += 1
        if self.down:
            raise ConnectionError("exchange down")
        a, b = np.searchsorted(self.m.ts, [start, end + 1])
        return Market(*(x[a:b] for x in (self.m.ts, self.m.o, self.m.h, self.m.l, self.m.c, self.m.v)))

    def fetch_prices(self):
        return self.m.c[-1]


@pytest.fixture(scope="module")
def world():
    m = fake_market(T=5600)
    a = Arena(seed=1)
    a.run(m, Features(m), 800, 3800)
    return m, json.dumps(a.dump())


def runner(world, tmp_path, name="a", db=None):
    m, st = world
    p = tmp_path / f"{name}.gz"
    with gzip.open(p, "wt") as f:
        f.write(st)
    r = live.Runner(str(p), db=db, feed=Feed(m))
    r.load()
    return r


def at(m, i):
    return int(m.ts[i]) + HOUR + 30            # half a minute after bar i closed


def test_first_live_tick_resets_every_pot_and_keeps_the_replay_record(world, tmp_path):
    m, _ = world
    r = runner(world, tmp_path)
    old = {a["id"]: (a["n"], a["nav"]) for a in r.arena.agents.values() if not a["died"]}
    assert r.tick(at(m, 3800)) == 1
    A = r.arena
    assert A.phase == "live" and A.live_from == m.ts[3800]
    assert np.allclose(A.eq[[i for i, a in enumerate(A.seat) if a]], 10_000)
    for a in A.agents.values():
        if a["id"] in old and not a["died"]:
            assert a["n"] == 0 and a["replay"]["n"] >= old[a["id"]][0]


def test_sleeping_server_catches_up_to_the_same_result(world, tmp_path):
    m, _ = world
    awake, asleep = runner(world, tmp_path, "awake"), runner(world, tmp_path, "asleep")
    end = 3800 + 2 * WEEK + 50
    for i in list(range(3800, 3830)) + list(range(3835, end, 11)) + [end]:
        awake.tick(at(m, i))
    asleep.tick(at(m, 3800))
    asleep.load()                                    # restarted from disk
    asleep.market = None
    assert asleep.tick(at(m, end)) == end - 3800
    assert awake.arena.totals["trades"] == asleep.arena.totals["trades"] > 20
    np.testing.assert_allclose(awake.arena.nav, asleep.arena.nav, rtol=2e-3)
    assert len(asleep.arena.live_curve) == end - 3800 + 1


def test_unfinished_hour_is_never_used(world, tmp_path):
    m, _ = world
    r = runner(world, tmp_path)
    r.tick(at(m, 3810))
    assert r.arena.last_ts == m.ts[3810]
    assert r.tick(int(m.ts[3811]) + 3599) == 0        # one second before the bar closes


def test_feed_failure_changes_nothing(world, tmp_path):
    m, _ = world
    r = runner(world, tmp_path)
    r.tick(at(m, 3805))
    before = json.dumps(r.arena.dump())
    r.feed.down = True
    with pytest.raises(ConnectionError):
        r.tick(at(m, 3809))
    assert json.dumps(r.arena.dump()) == before
    r.feed.down = False
    assert r.tick(at(m, 3809)) == 4


class FakeDB:
    def __init__(self):
        self.rows, self.broken = {}, False

    def table(self, name):
        assert name == "hub_state"
        return self

    def select(self, _):
        self.op = "get"
        return self

    def eq(self, _, i):
        self.i = i
        return self

    def upsert(self, row):
        self.op, self.row = "put", row
        return self

    def execute(self):
        if self.broken:
            raise OSError("db down")
        if self.op == "put":
            self.rows[self.row["id"]] = json.loads(json.dumps({"data": self.row["data"]}))
            return NS(data=[])
        return NS(data=[self.rows[self.i]] if self.i in self.rows else [])


def test_supabase_copy_survives_a_wiped_disk(world, tmp_path):
    m, _ = world
    db = FakeDB()
    r = runner(world, tmp_path, db=db)
    r.tick(at(m, 3820))
    assert list(db.rows) == [2]                       # never touches the hub's own row 1
    fresh = runner(world, tmp_path, "wiped", db=db)   # disk holds only the old seed
    assert fresh.arena.last_ts == m.ts[3820] and fresh.arena.phase == "live"


def test_unreadable_database_never_restarts_the_record(world, tmp_path):
    db = FakeDB()
    db.broken = True
    r = live.Runner(str(tmp_path / "none.gz"), db=db, feed=Feed(world[0]))
    with pytest.raises(RuntimeError):
        r.load()


def claude(answer, stop="end_turn"):
    seen = {}

    def create(**kw):
        seen.update(kw)
        return NS(stop_reason=stop, content=[NS(type="text", text=json.dumps(answer))])
    return NS(beta=NS(messages=NS(create=create)), seen=seen)


IDEA = {"name": "Slow <b>river</b>", "idea": "Ride long trends.", "exit": [], "short": [], "cover": [], "pool": "all",
        "long": [{"feature": "dist", "n": 480, "m": 0, "op": ">", "x": 1.0}], "max_pos": 4, "risk": 0.01, "stop": 8.0,
        "trail": 10.0, "hold": 0, "prio": 1}


def test_claude_ideas_are_checked_then_seated(world, tmp_path):
    m, _ = world
    r = runner(world, tmp_path)
    r.tick(at(m, 3800))
    A = r.arena
    bad = {**IDEA, "long": []}
    c = claude({"strategies": [IDEA, bad]})
    assert lab.ask(A, client=c) == 1
    assert "eliminated" in c.seen["messages"][0]["content"]
    A.seat[0] and A._kill(0, A.last_ts, "culled", "test")
    A._refill(A.last_ts)
    new = [a for a in A.agents.values() if a["idea"] and a["idea"].startswith("Slow")]
    assert len(new) == 1 and new[0]["team"] == "claude" and new[0]["g"]["hold"] == 336 and not A.queue


def test_claude_failure_never_stops_trading(world, tmp_path):
    r = runner(world, tmp_path)
    assert lab.ask(r.arena, client=claude({}, stop="refusal")) == 0
    assert "could not answer" in r.arena.events[-1][3]


def test_request_is_accepted_by_the_installed_sdk(world, tmp_path):
    anthropic = pytest.importorskip("anthropic")
    import httpx2
    got = {}

    def handler(req):
        got.update(json.loads(req.content))
        return httpx2.Response(200, json={"id": "m", "type": "message", "role": "assistant", "model": lab.MODEL,
                                          "stop_reason": "end_turn", "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1},
                                          "content": [{"type": "text", "text": json.dumps({"strategies": [IDEA]})}]})
    client = anthropic.Anthropic(api_key="test", http_client=httpx2.Client(transport=httpx2.MockTransport(handler)))
    assert lab.ask(runner(world, tmp_path).arena, client=client) == 1
    assert got["fallbacks"] == "default" and got["output_config"]["format"]["type"] == "json_schema"


def test_page_data_is_complete_and_json_safe(world, tmp_path):
    m, _ = world
    r = runner(world, tmp_path)
    r.tick(at(m, 3830))
    study = {"curve": {"ts": list(range(50)), "btc": [1] * 50, "basket": [1] * 50}}
    d = json.loads(json.dumps(view.build(r.arena, r.status, study), allow_nan=False))
    assert d["phase"] == "live" and len(d["live"]) == 31
    assert sum(not a["died"] for a in d["agents"]) == sum(1 for s in r.arena.seat if s)
    q = r.quote()
    assert len(q["px"]) == len(SYMBOLS) and len(q["pots"]) == sum(1 for s in r.arena.seat if s)
    json.dumps(q, allow_nan=False)


def test_chart_prices_never_make_a_visitor_wait(monkeypatch):
    gate = threading.Event()

    class SlowFeed:
        calls = 0

        def fetch_live(self, start, end):
            SlowFeed.calls += 1
            gate.wait(10)
            ts = np.arange(start, end + 1, 3600)
            x = np.ones((len(ts), len(SYMBOLS)))
            return Market(ts, x, x, x, x, x)

    r = live.Runner(state_path="unused", feed=SlowFeed())
    assert r.follow_prices()                                  # nothing loaded yet
    r.arena, r.owner = type("A", (), {"last_ts": 1_797_955_200})(), False
    t = time.time()
    assert r.follow_prices() and r.follow_prices()
    assert time.time() - t < 1 and SlowFeed.calls <= 1        # answered at once, one download only
    gate.set()
    for _ in range(100):
        if not r.fetching:
            break
        time.sleep(0.05)
    from flask import Flask
    from arena import web
    monkeypatch.setattr(live, "_runner", r)
    monkeypatch.setattr(live, "current", lambda: (r.arena, r.status))
    app = Flask("t")
    app.register_blueprint(web.arena_bp)
    got = json.loads(gzip.decompress(app.test_client().get("/arena/prices.json").data))
    assert got["pending"] is False and len(got["hour"]["close"]) == len(SYMBOLS)
    assert not r.follow_prices() and r.market.ts[-1] == r.arena.last_ts and SlowFeed.calls == 1

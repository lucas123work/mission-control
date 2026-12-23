"""The Trading Desk: risk wall, gates, and a live view that never disagrees with the record."""
import gzip
import json

import numpy as np
import pytest

from arena import desk, live, strategies as st, view
from arena.engine import Arena, hour_of_week
from arena.strategies import Features
from test_arena import fake_market
from test_live import at, runner, world  # noqa: F401  (world is a fixture)


def always_long(**k):
    g = st.G([["rsi", 14, 0, ">", 0]], [["rsi", 14, 0, ">", 101]], **{"max_pos": 3, "risk": 0.03, "stop": 14, **k})
    g["wall"] = {"day": 0.02, "halt": 0.25}
    return g


def test_nothing_shown_live_disagrees_with_the_permanent_record(world, tmp_path):  # noqa: F811
    m, _ = world
    r = runner(world, tmp_path)
    monday = next(i for i in range(3840, 4100) if hour_of_week(m.ts[i]) == 0)
    r.tick(at(m, monday - 31))
    opened = closed = mondays = 0
    for i in range(monday - 30, monday + 40):
        before = json.dumps(r.arena.dump())
        r.now = None
        B = r.view()                                  # the hour in progress, with that hour's prices
        assert B is not r.arena and json.dumps(r.arena.dump()) == before     # looking changes nothing
        r.tick(at(m, i))
        A = r.arena
        assert B.seat == A.seat
        assert np.array_equal(B.qty, A.qty) and np.array_equal(B.epx, A.epx)
        assert np.allclose(B.eq, A.eq, rtol=1e-12) and B.tape == A.tape
        opened += int(((A.qty != 0) & (A.ets == m.ts[i])).sum())
        closed += sum(t[7] == m.ts[i] for t in A.tape)
        mondays += bool(A.fund["curve"]) and A.fund["curve"][-1][0] == m.ts[i]
    assert opened > 20 and closed > 20 and mondays >= 1


def test_desk_opens_extra_seats_with_tested_cards_only(world, tmp_path):  # noqa: F811
    m, _ = world
    r = runner(world, tmp_path)
    seats = len(r.arena.seat)
    r.tick(at(m, 3800))
    A = r.arena
    mine = [a for a in A.agents.values() if a["team"] == "desk"]
    assert len(A.seat) == seats + len(mine) and 3 <= len(mine) <= 10
    for a in mine:
        assert a["card"]["test"] > 0 and a["card"]["n"] >= 100 and a["g"]["risk"] == 0.005 and a["g"]["max_pos"] == 3
    d = view.build(A, F=r.F)
    json.dumps(d, allow_nan=False)
    assert d["scan"]["near"] is not None and len(d["scan"]["map"]) == A.qty.shape[1]


def test_wall_stops_new_trades_after_a_bad_day_and_ends_a_bad_run():
    m = fake_market(T=2000)
    for k in "ohlc":                                  # every market slides 0.4% an hour from bar 1000
        getattr(m, k)[1000:] *= np.exp(-0.004 * np.arange(1000))[:, None]
    F = Features(m)
    a = Arena(static=[("walled", always_long(stop=1.5))])
    a.phase = "live"
    a.R["eliminate_at"], a.static = 9, False
    a.live_from, a.weeks = 0, 1
    a._monday = lambda ts, px: None
    a.run(m, F, 800, 1300)
    assert any("no new trades until midnight" in b[3] for b in a.blocked)
    days = {}
    for t in a.tape:
        if t[0] == 1:
            days.setdefault(t[4] // 86400, []).append(t)
    stop_day = next(b for b in a.blocked if "midnight" in b[3])
    assert not [t for t in a.tape if stop_day[0] <= t[4] < (stop_day[0] // 86400 + 1) * 86400]
    assert len({(b[1], b[2], b[0] // 86400) for b in a.blocked}) == len(a.blocked)
    dead = a.agents[1]
    assert dead["cause"] == "eliminated" and 0.25 <= dead["mdd"] < 0.30 and "Risk wall" in a.events[-1][3]


def test_verifier_notices_tampering_and_passes_honest_work():
    m = fake_market(T=2600)
    F = Features(m)
    g = st.G([["chan", 48, 0, ">", 1]], [["chan", 24, 0, "<", 0]], stop=4, **desk.WALL)
    g["wall"] = {"day": 0.02, "halt": 0.25}
    b = desk.Bench([("x", g)])
    b.run(m, F, 800, len(m))
    res = {"trades": [[t[1], t[2], t[3], t[4], t[5], t[7], t[8], t[10], t[11], t[9]] for t in b.log[1]]}
    card = ("breakout", "x", g)
    assert len(res["trades"]) > 20 and desk.verify(card, res, m, F, 800) == []
    for col, change in ((4, 1.01), (6, 1.2), (7, 2.0)):
        bad = json.loads(json.dumps(res))
        bad["trades"][5][col] *= change
        assert desk.verify(card, bad, m, F, 800)


def test_gates_reject_luck_and_accept_a_real_edge():
    r = np.random.default_rng(1)
    trades = [[0, 1, 1, 0, 1, 0, 1, 1.0, 0.01, ""]] * 150
    srs = list(r.normal(0, 0.03, 264))
    nav = lambda mu: {"nav": list(np.exp(np.cumsum(np.r_[0, r.normal(mu, 0.01, 1800)]))), "trades": trades}
    assert all(desk.gate(nav(0.002), 1260, srs)["gates"])
    # the luckiest of 264 worthless strategies must not pass
    lucky = max((nav(0.0) for _ in range(264)), key=lambda x: x["nav"][-1])
    assert not all(desk.gate(lucky, 1260, srs)["gates"])


def test_shipped_cards_and_deck():
    d = view.shipped("desk")
    assert d["tried"] == len(desk.cards()) and all(not c["issues"] for c in d["cards"])
    k = desk.deck(d["cards"])
    assert len({c["fam"] for c in k}) >= 2 and not any(c["twin"] for c in k)
    assert k and all(c["gates"][0] and c["gates"][1] and c["n"] >= 100 for c in k)

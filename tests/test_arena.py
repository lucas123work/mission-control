"""The checks that matter for a trading simulator: no peeking at the future,
the money adds up, and live trading behaves exactly like the replay."""
import json
import math

import numpy as np
import pytest

from arena import strategies as st
from arena.data import HOUR, SYMBOLS, Market, from_rows
from arena.engine import S, SLIP, WEEK, Arena

MONDAY = 1641168000        # 3 Jan 2022 00:00 UTC


def fake_market(T=3200, seed=0, start=MONDAY - 800 * HOUR, drift=0.0):
    r = np.random.default_rng(seed)
    c = 100 * np.exp(np.cumsum(r.normal(drift, 0.01, (T, S)), 0))
    o = np.vstack([c[:1], c[:-1]]) * np.exp(r.normal(0, 0.001, (T, S)))
    h = np.maximum(o, c) * (1 + abs(r.normal(0, 0.003, (T, S))))
    l = np.minimum(o, c) * (1 - abs(r.normal(0, 0.003, (T, S))))
    v = r.lognormal(10, 1, (T, S))
    ts = start + HOUR * np.arange(T, dtype=np.int64)
    for a in (o, h, l, c, v):
        a[: T // 3, -4:] = np.nan          # assets that list later
    return Market(ts, o, h, l, c, v)


def cut(m, n):
    return Market(*(a[:n] for a in (m.ts, m.o, m.h, m.l, m.c, m.v)))


def state(a):
    return json.dumps(a.dump(), sort_keys=True)


def test_no_feature_sees_the_future():
    m = fake_market()
    full, part = st.Features(m), st.Features(cut(m, 2000))
    for f in st.FEATURES:
        for n, k in ((8, 24), (168, 720)):
            a, b = full.get(f, n, k)[:2000], part.get(f, n, k)
            np.testing.assert_allclose(a, b, rtol=1e-3, atol=1e-3, err_msg=f)


def test_tournament_result_does_not_depend_on_later_bars():
    m = fake_market()
    a, b = Arena(seed=3), Arena(seed=3)
    a.run(m, st.Features(m), 800, 2400)
    b.run(cut(m, 2400), st.Features(cut(m, 2400)), 800, 2400)
    assert a.totals["trades"] == b.totals["trades"] > 100
    np.testing.assert_allclose(a.nav, b.nav, rtol=1e-6)


def test_rolling_max_matches_brute_force():
    x = np.random.default_rng(0).normal(size=(97, 2))
    x[:10, 1] = np.nan
    got = st.rmax(x, 8)
    for t in range(97):
        for j in range(2):
            w = x[max(0, t - 7): t + 1, j]
            want = w.max() if len(w) == 8 and np.isfinite(w).all() else np.nan
            assert got[t, j] == want or (math.isnan(want) and math.isnan(got[t, j]))


def test_money_adds_up():
    m = fake_market()
    a = Arena(seed=1)
    a.run(m, st.Features(m), 800, 3200)
    living = [x for x in a.agents.values() if not x["died"]]
    assert a.totals["eliminated"] and a.totals["clones"] and a.totals["prizes"]
    for i, aid in enumerate(a.seat):
        x = a.agents[aid] if aid else None
        if not x or (a.qty[i] < 0).any() or x["g"]["short"]:
            continue                                # shorts also pay borrow, checked separately
        open_pnl = (a.qty[i] * (np.nan_to_num(m.c[-1]) - a.epx[i])).sum() - (a.efee[i] * (a.qty[i] != 0)).sum()
        assert x["eq"] == pytest.approx(10_000 + x["prizes"] + x["pnl"] + open_pnl, abs=0.01)
    assert len(living) <= 80
    assert a.totals["born"] - a.totals["eliminated"] - a.totals["culled"] == len(living)


def test_nobody_borrows_to_buy_and_losers_always_leave():
    m = fake_market(seed=5, drift=-0.0008)
    a = Arena(seed=2)
    F = st.Features(m)
    for t in range(800, 2300):
        a.run(m, F, t, t + 1)
        longs = np.where(a.qty > 0, a.qty * a.epx, 0).sum(1)
        assert (longs <= a.eq * 1.6 + 1).all()
        seated = np.array([bool(x) for x in a.seat])
        assert (1 - a.nav[seated] / a.peak[seated] < 0.25).all()
    assert a.totals["eliminated"] > 0
    for x in a.agents.values():
        if x["cause"] == "eliminated":
            assert x["mdd"] >= 0.25


def one_agent(g, m, t0, t1):
    a = Arena(static=[("x", g)])
    a.run(m, st.Features(m), t0, t1)
    return a


def flat_market(prices):
    """One asset with hand-set closes, open = previous close, tiny range."""
    m = fake_market(T=len(prices))
    c = np.tile(np.array(prices, float)[:, None], (1, S))
    o = np.vstack([c[:1], c[:-1]])
    return Market(m.ts, o, np.maximum(o, c) + 0.5, np.minimum(o, c) - 0.5, c, np.ones_like(c))


def test_hand_worked_trade():
    prices = [100 + 0.2 * (i % 2) for i in range(300)] + [110] + [120] * 5 + [90] * 5
    m = flat_market(prices)
    g = st.G([["chan", 24, 0, ">", 1.0]], [["chan", 24, 0, "<", 0.5]], max_pos=1, risk=0.03, stop=14)
    a = one_agent(g, m, 250, len(prices))
    tr = a.agents[1]["trades"][0]
    s = tr[1]
    assert tr[4] == m.ts[301]                                     # signal at bar 300 fills at bar 301's open
    assert tr[5] == pytest.approx(110 * (1 + SLIP[s]), rel=1e-5)  # the open, plus slippage
    assert tr[9].startswith("Stop loss")                          # 120 -> 90 goes through the stop
    qty = tr[3] / tr[5]
    fees = 0.001 * qty * (tr[5] + tr[8])
    assert tr[10] == pytest.approx(qty * (tr[8] - tr[5]) - fees, abs=0.05)


def test_short_makes_money_when_price_falls():
    prices = [100 + 0.2 * (i % 2) for i in range(300)] + [98] + list(np.linspace(97, 80, 30))
    m = flat_market(prices)
    g = st.G([], [], [["chan", 24, 0, "<", 0.0]], [["chan", 24, 0, ">", 1.0]], max_pos=1, risk=0.03, stop=10)
    a = one_agent(g, m, 250, len(prices))
    s = int(a.qty[0].argmin())
    q, e = a.qty[0, s], a.epx[0, s]
    assert q < 0 and e == pytest.approx(98 * (1 - SLIP[s]))       # sold at the open, minus slippage
    gain = (q * (80 - e) - 0.001 * abs(q) * e) / 10_000
    assert a.nav[0] == pytest.approx(1 + gain, abs=2e-4) and gain > 0.03     # tolerance covers borrow cost


def test_live_bar_by_bar_equals_one_long_run():
    """Restarting after every bar, from saved JSON, must change nothing."""
    m = fake_market()
    F = st.Features(m)
    a, b = Arena(seed=4), Arena(seed=4)
    a.run(m, F, 800, 800 + 5 * WEEK)
    t = 800
    while t < 800 + 5 * WEEK:
        n = min(t + 7, 800 + 5 * WEEK)
        b.run(m, F, t, n)
        b = Arena.load(json.loads(json.dumps(b.dump())))
        t = n
    assert state(a) == state(b)


def test_prize_money_never_counts_as_performance():
    m = fake_market()
    a = Arena(seed=1)
    a.run(m, st.Features(m), 800, 800 + 4 * WEEK)
    before = a.nav.copy()
    a._season(int(m.ts[800 + 4 * WEEK]), m.o[800 + 4 * WEEK])
    seated = np.array([bool(x) for x in a.seat])
    held = np.array([bool(x and a.agents[x]["medals"]) for x in a.seat])
    np.testing.assert_allclose(a.nav[seated & held], before[seated & held])


def test_validate_rejects_nonsense_and_forces_a_way_out():
    ok = dict(long=[["rsi", 15, 0, "<", 25]], exit=[], short=[], cover=[], pool="all", max_pos=99, risk=5,
              stop=4, trail=0, hold=0, prio=1)
    g = st.validate(ok)
    assert g["risk"] == 0.03 and g["max_pos"] == 8 and g["hold"] == 336 and g["long"][0][1] in st.GRID
    for bad in ({"long": []}, {"long": [["coin", 1, 0, "<", 1]]}, {"long": [["os.system", 1, 0, "<", 1]]}, {"pool": "x"}):
        with pytest.raises((ValueError, KeyError)):
            st.validate({**ok, **bad})


def test_mutants_are_always_valid():
    r = np.random.default_rng(0)
    for name in st.BRED + ["coin"]:
        make = st.TEAMS[name][2]
        g = make(r)
        for _ in range(60):
            g = st.mutate(g, r, free=True)
            if name != "coin":
                st.validate(g)
            assert st.describe(g)


def test_gaps_are_flat_and_unlisted_is_nan():
    t0 = MONDAY
    m = from_rows({SYMBOLS[0]: [(t0, 1, 2, 0.5, 1.5, 10), (t0 + 3 * HOUR, 2, 3, 1, 2.5, 10)],
                   SYMBOLS[1]: [(t0 + 2 * HOUR, 5, 5, 5, 5, 1)]}, t0, t0 + 3 * HOUR)
    assert list(m.c[:, 0]) == [1.5, 1.5, 1.5, 2.5] and m.v[1, 0] == 0
    assert np.isnan(m.c[:2, 1]).all() and m.c[3, 1] == 5


def test_idle_agents_lose_their_seat_and_families_stay_small():
    m = fake_market(T=800 + 30 * WEEK)
    a, F = Arena(seed=7), st.Features(m)
    a.run(m, F, 800, 801)
    never = st.G([["rsi", 14, 0, "<", 5], ["rsi", 14, 0, ">", 95]], [["rsi", 14, 0, ">", 50]])
    lazy = a.agents[a.seat[0]]
    lazy["g"] = never
    a.pin[0] = 0                      # drop orders its original genome had queued
    most = 0
    for t in range(801, 800 + 30 * WEEK, WEEK):
        a.run(m, F, t, min(t + WEEK, len(m)))
        kin = {}
        for x in a.living():
            kin[x["root"]] = kin.get(x["root"], 0) + 1
        most = max(most, max(kin.values()))
    assert lazy["cause"] == "culled" and lazy["n"] == 0
    assert 1 < most <= 8

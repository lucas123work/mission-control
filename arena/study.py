"""The research run: python -m arena.study {textbook|seed N|report}

textbook  published strategies at their usual settings, against 200 coin flippers
seed N    one full tournament over history with random seed N
report    combine everything in cache/study into study.json
"""
import gzip
import json
import os
import sys
from datetime import datetime, timezone

import numpy as np

from . import strategies as st
from .data import CACHE, Market
from .engine import Arena

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(CACHE, "study")
START = 1641168000                          # Mon 3 Jan 2022
SPLIT = 1735689600                          # 1 Jan 2025
STD = dict(max_pos=5, risk=0.02, stop=10.0)
D = 24

TEXTBOOK = [
    ("Turtle breakout, 20-day", "Trend", st.G([["chan", 20 * D, 0, ">", 1]], [["chan", 10 * D, 0, "<", 0]],
                                              [["chan", 20 * D, 0, "<", 0]], [["chan", 10 * D, 0, ">", 1]], **STD)),
    ("Turtle breakout, 55-day", "Trend", st.G([["chan", 55 * D, 0, ">", 1]], [["chan", 20 * D, 0, "<", 0]],
                                              [["chan", 55 * D, 0, "<", 0]], [["chan", 20 * D, 0, ">", 1]], **STD)),
    ("Moving-average cross, 12/26-day", "Trend", st.G([["cross", 12 * D, 26 * D, ">", 0]], [["cross", 12 * D, 26 * D, "<", 0]], **STD)),
    ("Moving-average cross, 12/26-hour", "Trend", st.G([["cross", 12, 26, ">", 0]], [["cross", 12, 26, "<", 0]], **STD)),
    ("30-day momentum, long and short", "Momentum", st.G([["mom", 30 * D, 0, ">", 0]], [["mom", 30 * D, 0, "<", 0]],
                                                        [["mom", 30 * D, 0, "<", 0]], [["mom", 30 * D, 0, ">", 0]], **STD)),
    ("Hold last month's strongest", "Momentum", st.G([["rank", 30 * D, 0, ">", 0.8]], [["rank", 30 * D, 0, "<", 0.5]], **STD)),
    ("Strongest, only in an uptrend", "Momentum", st.G([["rank", 30 * D, 0, ">", 0.8], ["btc", 30 * D, 0, ">", 0]],
                                                      [["btc", 30 * D, 0, "<", 0], ["rank", 30 * D, 0, "<", 0.5]], **STD)),
    ("RSI(14) under 30, sell over 70", "Buy the dip", st.G([["rsi", 14, 0, "<", 30]], [["rsi", 14, 0, ">", 70]], prio=-1, **STD)),
    ("Bollinger bounce, 20-hour", "Buy the dip", st.G([["bb", 20, 0, "<", -2]], [["bb", 20, 0, ">", 0]], prio=-1, **STD)),
    ("Dip inside an uptrend", "Buy the dip", st.G([["rsi", 48, 0, "<", 35], ["dist", 50 * D, 0, ">", 0]], [["rsi", 48, 0, ">", 60]], prio=-1, **STD)),
    ("Buy last week's biggest losers", "Buy the dip", st.G([["rank", 168, 0, "<", 0.1]], [], hold=168, prio=-1, **STD)),
    ("Bollinger breakout, 20-day", "Breakout", st.G([["bb", 20 * D, 0, ">", 2]], [["bb", 20 * D, 0, "<", 0]], **STD)),
    ("Volume breakout, 24-hour", "Breakout", st.G([["chan", 24, 0, ">", 1], ["vol", 168, 0, ">", 2]], [["chan", 24, 0, "<", 0]], **STD)),
    ("Squeeze breakout", "Breakout", st.G([["volr", 30 * D, 0, "<", 0.7], ["chan", 48, 0, ">", 1]], [["dist", 48, 0, "<", 0]], **STD)),
]


def _save(name, obj):
    os.makedirs(OUT, exist_ok=True)
    with gzip.open(os.path.join(OUT, name + ".json.gz"), "wt") as f:
        json.dump(obj, f)


def _load(name):
    with gzip.open(os.path.join(OUT, name + ".json.gz"), "rt") as f:
        return json.load(f)


def _market():
    m = Market.load(os.path.join(CACHE, "history.npz"))
    return m, int(np.searchsorted(m.ts, START)), int(np.searchsorted(m.ts, SPLIT))


def _stats(nav):
    nav = np.asarray(nav, float)
    wk = np.diff(np.log(nav[::7]))
    return {"ret": round(float(nav[-1] / nav[0] - 1), 4),
            "mdd": round(float((1 - nav / np.maximum.accumulate(nav)).max()), 4),
            "sharpe": round(float(wk.mean() / (wk.std() + 1e-9) * np.sqrt(52)), 2)}


def textbook():
    m, a, b = _market()
    F = st.Features(m)
    r = np.random.default_rng(0)
    flips = [("flip", {**st.coinflip(r), **STD, "pool": "all", "trail": 0.0}) for _ in range(200)]
    A = Arena(static=[(n, g) for n, _, g in TEXTBOOK] + flips)
    A.run(m, F, a, len(m))
    k = (SPLIT - START) // 86400
    res, base = [], {"early": [], "late": []}
    for i, x in enumerate(A.agents.values()):
        nav = [1.0] + x["curve"]
        early, late = _stats(nav[: k + 1]), _stats(nav[k:])
        if i >= len(TEXTBOOK):
            base["early"].append(early["ret"])
            base["late"].append(late["ret"])
            continue
        res.append({"name": x["name"], "family": TEXTBOOK[i][1], "how": st.describe(x["g"]), "early": early, "late": late,
                    "trades": x["n"], "win": round(x["wins"] / max(x["n"], 1), 3), "fees": round(x["fees"]),
                    "curve": nav[::14]})
    for x in res:
        for p in ("early", "late"):
            x[p]["beats"] = round(float(np.mean(np.array(base[p]) < x[p]["ret"])), 3)
    _save("textbook", {"rows": res, "flip": {p: [round(float(q), 4) for q in np.percentile(v, [5, 50, 95])] for p, v in base.items()}})


def benchmarks(m, a, ts_list):
    idx = np.searchsorted(m.ts, ts_list)
    px = m.o[idx]
    r = px[1:] / px[:-1] - 1
    basket = np.concatenate([[1], np.cumprod(1 + np.nanmean(r, 1))])
    return {"btc": [round(float(v), 4) for v in px[:, 0] / px[0, 0]], "basket": [round(float(v), 4) for v in basket]}


def seed(n):
    m, a, _ = _market()
    F = st.Features(m)
    A = Arena(seed=n)
    A.run(m, F, a, len(m))
    d = A.dump()
    ts = [START] + [c[0] for c in A.fund["curve"]]
    out = {"seed": n, "ts": ts, "fund": [1] + [c[1] for c in A.fund["curve"]], "coin": [1] + [c[1] for c in A.coin["curve"]],
           "field": [1] + [c[1] for c in A.field["curve"]], "bench": benchmarks(m, a, ts), "totals": A.totals,
           "by_asset": A.by_asset, "teams": {}, "lifetimes": {},
           "seasons": [{k: s.get(k) for k in ("n", "ts", "persist", "top", "bottom", "fund_next", "coin_next", "teams")} for s in A.seasons]}
    for t in st.TEAMS:
        ag = [x for x in A.agents.values() if x["team"] == t]
        life = [((x["died"] or A.last_ts) - x["born"]) / 604800 for x in ag]
        out["teams"][t] = {"born": len(ag), "alive": sum(not x["died"] for x in ag), "out": sum(x["cause"] == "eliminated" for x in ag),
                           "culled": sum(x["cause"] == "culled" for x in ag), "medals": sum(x["medals"] for x in ag),
                           "n": sum(x["n"] for x in ag), "wins": sum(x["wins"] for x in ag), "pnl": round(sum(x["pnl"] for x in ag)),
                           "life": round(float(np.mean(life)), 1)}
    _save(f"seed{n}", out)
    _save(f"weekly{n}", [[x["team"], x["born"], x["wk"], x["n"]] for x in A.agents.values()])
    _save(f"state{n}", d)
    print(n, "fund", round(A.fund["nav"], 3), "coin", round(A.coin["nav"], 3), "field", round(A.field["nav"], 3), A.totals["born"])


if __name__ == "__main__":
    if sys.argv[1] == "textbook":
        textbook()
    elif sys.argv[1] == "seed":
        for x in sys.argv[2:]:
            seed(int(x))
    else:
        from .report import build
        build()

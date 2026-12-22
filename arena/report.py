"""Combine the research runs into the files the page ships with (arena/seed/)."""
import gzip
import json
import os

import numpy as np

from . import strategies as st
from .data import CACHE, Market
from .study import SPLIT, START, _load

HERE = os.path.dirname(os.path.abspath(__file__))
SEEDS = range(1, 13)
SHOWN = 1           # the tournament that goes live: number 1, picked before seeing any result


def _write(name, obj):
    os.makedirs(os.path.join(HERE, "seed"), exist_ok=True)
    with gzip.GzipFile(os.path.join(HERE, "seed", name), "wb", 9, mtime=0) as f:
        f.write(json.dumps(obj, separators=(",", ":")).encode())


def fair_control(i, k):
    """Same share of the pot at work as the Champions Fund each season, but spread over
    the average agent instead of the chosen ones. Isolates picking skill from sitting in cash."""
    st8 = _load(f"state{i}")
    f = dict((int(t), v) for t, v in st8["field"]["curve"])
    f[START] = 1.0
    ss, nav, path, used = st8["seasons"], 1.0, {}, []
    last = st8["field"]["curve"][-1][0]
    for a, b in zip(ss, [x["ts"] for x in ss[1:]] + [last]):
        e = len(a["fund"]) / st8["R"]["fund_size"]
        used.append(e)
        nav *= 1 + e * (f[b] / f[a["ts"]] - 1)
        path[b] = nav
    at_split = max(t for t in path if t <= SPLIT)
    return nav - 1, nav / path[at_split] - 1, float(np.mean(used))


def build():
    R = [_load(f"seed{i}") for i in SEEDS]
    tb = _load("textbook")
    ts = R[0]["ts"]
    k = int(np.searchsorted(ts, SPLIT))
    end = lambda r, key: r[key][-1] - 1
    late = lambda r, key: r[key][-1] / r[key][k] - 1
    P = [s for r in R for s in r["seasons"] if s.get("persist") is not None]
    by_seed = [float(np.mean([s["persist"] for s in r["seasons"] if s.get("persist") is not None])) for r in R]
    study = {
        "from": ts[0], "to": ts[-1], "split": SPLIT, "runs": len(R),
        "textbook": tb,
        "runs_list": [{"seed": r["seed"], "fund": round(end(r, "fund"), 4), "coin": round(end(r, "coin"), 4),
                       "field": round(end(r, "field"), 4), "fund_late": round(late(r, "fund"), 4),
                       "coin_late": round(late(r, "coin"), 4), "fund_early": round(r["fund"][k] - 1, 4),
                       "coin_early": round(r["coin"][k] - 1, 4), "agents": r["totals"]["born"], "trades": r["totals"]["trades"],
                       "eliminated": r["totals"]["eliminated"], "clones": r["totals"]["clones"],
                       "pnl": round(r["totals"]["pnl"]), "fees": round(r["totals"]["fees"]),
                       **dict(zip(("fair", "fair_late", "used"), (round(x, 4) for x in fair_control(r["seed"], k))))} for r in R],
        "btc": round(R[0]["bench"]["btc"][-1] - 1, 4), "basket": round(R[0]["bench"]["basket"][-1] - 1, 4),
        "btc_late": round(R[0]["bench"]["btc"][-1] / R[0]["bench"]["btc"][k] - 1, 4),
        "persist": round(float(np.mean(by_seed)), 4), "persist_runs": [round(x, 4) for x in by_seed], "seasons": len(P),
        "top_next": round(float(np.mean([s["top"] for s in P])), 5),
        "bottom_next": round(float(np.mean([s["bottom"] for s in P])), 5),
        "coin_next": round(float(np.mean([s["coin_next"] for s in P])), 5),
        "teams": {t: {f: round(float(np.sum([r["teams"][t][f] for r in R])), 1) for f in
                      ("born", "out", "culled", "medals", "n", "wins", "pnl")} for t in R[0]["teams"]},
        "by_asset": {a: [sum(r["by_asset"][a][j] for r in R) for j in range(3)] for a in R[0]["by_asset"]},
        "curve": {"ts": ts, "btc": R[SHOWN - 1]["bench"]["btc"], "basket": R[SHOWN - 1]["bench"]["basket"]},
    }
    _write("study.json.gz", study)
    _write("state.json.gz", _load(f"state{SHOWN}"))
    m = Market.load(os.path.join(CACHE, "history.npz"))
    a = int(np.searchsorted(m.ts, START)) + 23
    f = lambda v: None if not np.isfinite(v) else float(f"{v:.5g}")
    _write("prices.json.gz", {"start": int(m.ts[a]) + 3600, "step": 86400,
                              "close": [[f(v) for v in m.c[a::24, j]] for j in range(m.c.shape[1])]})
    for n in ("study", "state", "prices"):
        print(n, os.path.getsize(os.path.join(HERE, "seed", n + ".json.gz")) // 1024, "KB")
    show = {k: study[k] for k in ("btc", "basket", "btc_late", "persist", "seasons", "top_next", "bottom_next", "coin_next")}
    print(json.dumps(show))
    for x in ("fund", "coin", "field", "fund_early", "coin_early", "fund_late", "coin_late", "fair", "fair_late", "used"):
        v = [r[x] for r in study["runs_list"]]
        print(f"{x:11s} median {np.median(v):+.3f}  min {min(v):+.3f}  max {max(v):+.3f}  positive {sum(q > 0 for q in v)}/12")
    print("fund beat coins in", sum(r["fund"] > r["coin"] for r in study["runs_list"]))
    print("fund beat fair control in", sum(r["fund"] > r["fair"] for r in study["runs_list"]),
          "and since 2025 in", sum(r["fund_late"] > r["fair_late"] for r in study["runs_list"]))

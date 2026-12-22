"""Turns the engine's state into the JSON the page draws."""
import gzip
import json
import os
import time

import numpy as np

from . import lab, strategies as st
from .data import CLASSES, NAMES
from .engine import score

HERE = os.path.dirname(os.path.abspath(__file__))


def shipped(name):
    with gzip.open(os.path.join(HERE, "seed", name + ".json.gz"), "rt") as f:
        return json.load(f)


def _r(x, n=4):
    return None if x is None else round(float(x), n)


def build(A, status=None, study=None):
    study = study or shipped("study")
    seat_of = {a: i for i, a in enumerate(A.seat) if a}
    agents = []
    for a in A.agents.values():
        row = {k: a[k] for k in ("id", "team", "name", "parent", "gen", "born", "died", "cause", "kids", "medals", "prizes",
                                 "n", "wins", "mdd", "seat", "idea")}
        row.update(nav=_r(a["nav"]), pnl=_r(a["pnl"], 2), how=st.describe(a["g"]), replay=None)
        i = seat_of.get(a["id"])
        if i is not None:
            row.update(eq=_r(a["eq"], 2), score=_r(score(a), 2), curve=a["curve"], step=a["step"], trades=a["trades"][::-1],
                       fees=_r(a["fees"], 2), gp=_r(a["gp"], 2), gl=_r(a["gl"], 2), weeks=len(a["wk"]),
                       cash=_r(A.cash[i], 2),
                       pos=[{"s": int(s), "q": float(A.qty[i, s]), "px": float(A.epx[i, s]), "stop": float(A.stop[i, s]),
                             "ts": int(A.ets[i, s]), "why": A.why.get((i, int(s)), "")} for s in np.flatnonzero(A.qty[i])])
        elif a["trades"]:
            row["trades"] = a["trades"][::-1][:6]
        if a.get("replay"):
            row["replay"] = a["replay"] if i is not None else {**a["replay"], "curve": [], "trades": []}
        agents.append(row)
    live = A.phase == "live"
    rc = (getattr(A, "replay_curves", None) if live else None) or {k: getattr(A, k)["curve"] for k in ("fund", "coin", "field")}
    wk = {k: [1] + [c[1] for c in rc[k]] for k in ("fund", "coin", "field")}
    n = len(wk["fund"])
    return {
        "now": int(time.time()), "last": A.last_ts + 3600, "phase": A.phase, "live_from": getattr(A, "live_from", None),
        "status": status or {"ok": False, "msg": "snapshot", "at": A.last_ts}, "lab": lab.available(),
        "rules": A.R, "assets": [[a, c] for a, c in zip(NAMES, CLASSES)],
        "teams": {k: [v[0], v[1]] for k, v in st.TEAMS.items()},
        "totals": {"live": A.totals if live else None, "replay": A.replay_totals if live else A.totals},
        "by_asset": {"live": A.by_asset if live else None, "replay": A.replay_assets if live else A.by_asset},
        "replay": {"ts": study["curve"]["ts"][:n], **wk, "btc": study["curve"]["btc"][:n], "basket": study["curve"]["basket"][:n]},
        "live": A.live_curve, "fund": A.fund["members"], "agents": agents, "events": A.events[-500:][::-1],
        "tape": A.tape[-400:][::-1], "seasons": [{k: s.get(k) for k in ("n", "ts", "medals", "phase", "persist")} for s in A.seasons],
        "study": {k: v for k, v in study.items() if k != "curve"},
    }


def prices(market=None):
    """Daily closes since 2022 plus, when live, the last 60 days of hourly closes."""
    p = shipped("prices")
    if market is not None:
        f = lambda v: None if not np.isfinite(v) else float(f"{v:.5g}")
        m = market.tail(1440)
        p["hour"] = {"start": int(m.ts[0]) + 3600, "step": 3600, "close": [[f(v) for v in m.c[:, j]] for j in range(m.c.shape[1])]}
    return p

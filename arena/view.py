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


def scan(A, F):
    """Hourly market map, and the trades that are one rule away from happening."""
    t = len(F.mk) - 1
    get = lambda f, n, m=0: F.get(f, n, m)[t]
    mom, cr, vr = get("mom", 168), get("cross", 48, 168), get("volr", 720)
    regimes = []
    for s in range(len(NAMES)):
        if not np.isfinite(mom[s] + cr[s]):
            kind = "no data"
        elif vr[s] > 1.5:
            kind = "volatile"
        elif mom[s] > 0.8 and cr[s] > 0:
            kind = "rising"
        elif mom[s] < -0.8 and cr[s] < 0:
            kind = "falling"
        else:
            kind = "ranging"
        regimes.append([kind, _r(mom[s], 2), _r(vr[s], 2)])
    near = {}
    for i, aid in enumerate(A.seat):
        a = A.agents.get(aid)
        if not a or a["team"] == "coin":
            continue
        g = a["g"]
        if (A.qty[i] != 0).sum() >= g["max_pos"]:
            continue                                   # no free slot, so nothing is about to happen
        for side, rules in ((1, g["long"]), (-1, g["short"])):
            if not rules:
                continue
            ok = np.array([F.cond(c, t, t + 1)[0] for c in rules])
            for s in np.flatnonzero(st.POOLS[g["pool"]] & np.isfinite(F.atr[t]) & ((~ok).sum(0) == 1) & (A.qty[i] == 0)):
                f, n, m, op, x = rules[int(np.flatnonzero(~ok[:, s])[0])]
                v = float(F.get(f, n, m)[t, s])
                if not np.isfinite(v):
                    continue
                _, lo, hi, _ = st.FEATURES[f]
                k = (int(s), side, f, n, m, op, x)
                e = near.setdefault(k, {"s": int(s), "side": side, "need": st.say_cond([f, n, m, op, x]), "now": _r(v, 2),
                                        "gap": _r(abs(v - x) / (hi - lo), 4), "who": []})
                e["who"].append(aid)
    near = sorted(near.values(), key=lambda e: (e["gap"], -len(e["who"])))
    out, used = [], {}
    for e in near:                                     # at most two per market, so the list stays varied
        k = e["s"]
        if used.get(k, 0) < 2:
            used[k] = used.get(k, 0) + 1
            out.append(e)
    return {"at": int(F.mk.ts[t]) + 3600, "map": regimes, "near": out[:12]}


def build(A, status=None, study=None, F=None, seen=None):
    study = study or shipped("study")
    seat_of = {a: i for i, a in enumerate(A.seat) if a}
    agents = []
    for a in A.agents.values():
        row = {k: a[k] for k in ("id", "team", "name", "parent", "gen", "born", "died", "cause", "kids", "medals", "prizes",
                                 "n", "wins", "mdd", "seat", "idea")}
        if a.get("card"):
            row["card"] = a["card"]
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
        "blocked": A.blocked[-60:][::-1], "briefs": A.briefs[-14:][::-1], "desk": shipped("desk"), "seen": seen or {},
        "scan": scan(A, F) if live and F is not None and int(F.mk.ts[-1]) == A.last_ts else None,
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

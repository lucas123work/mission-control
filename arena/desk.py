"""Training for the Trading Desk: rule cards, four gates, an independent re-check.

    python -m arena.desk run K    test batch K (0-3) of every rule card on real history
    python -m arena.desk check K  independent re-check of batch K of the finalists
    python -m arena.desk report   apply the gates and write seed/desk.json.gz

Every idea is one exact rule with a stop. Cards are ranked, and finalists chosen,
on the first 70% of history only; the last 30% plays no part until the gates. All cards trade
behind the risk wall: 0.5% of the pot at risk per trade, 3 positions at most, no
new trades after losing 2% in a day, out at 1.5x the worst backtest drawdown.
"""
import math
import sys
from statistics import NormalDist

import numpy as np

from . import strategies as st
from .engine import Arena, S
from .study import START, _load, _market, _save

WALL = dict(max_pos=3, risk=0.005)
DAY_STOP = 0.02
COSTS = {"min_slip": 0.0010}         # 10 bps slippage at least, on top of the 0.10% fee, per side
BATCHES = 4
SAME = 0.9                           # daily results this correlated count as the same strategy
PER_FAMILY = 8                       # finalists from each family
FAMILIES = {"trend": "Trend", "revert": "Mean reversion", "breakout": "Breakout", "momentum": "Momentum"}


def cards():
    """Every rule tried. The count matters: the more you try, the luckier the best one looks."""
    out = []
    add = lambda fam, name, *a, **k: out.append((fam, name, st.G(*a, **{**WALL, **k})))
    ls = {0: "long only", 1: "long and short"}
    for n, m in [(24, 48), (24, 72), (48, 120), (48, 168), (96, 240), (96, 336), (168, 480), (240, 720)]:
        for vol in (0, 1):
            for sh in (0, 1):
                for stop, tr in [(2, 0), (6, 0), (8, 12)]:
                    v = [["vol", 168, 0, ">", 1.5]] * vol
                    add("trend", f"{n}/{m}h average cross{', high volume' * vol}, {ls[sh]}, {stop}x stop{', trailing' * bool(tr)}",
                        [["cross", n, m, ">", 0]] + v, [["cross", n, m, "<", 0]],
                        ([["cross", n, m, "<", 0]] + v) if sh else [], [["cross", n, m, ">", 0]] if sh else [], stop=stop, trail=tr)
    for n in (12, 24, 48, 96):
        for x in (20, 25, 30):
            for up in (0, 1):
                for stop in (3, 8):
                    add("revert", f"RSI({n}) under {x}{', in an uptrend' * up}, {stop}x stop",
                        [["rsi", n, 0, "<", x]] + [["dist", 720, 0, ">", 0]] * up, [["bb", n, 0, ">", 0]], stop=stop, prio=-1)
    for n in (24, 48, 96, 168, 336, 480, 720):
        e = max(g for g in st.GRID if g <= n / 2)
        for vol in (0, 1):
            for sh in (0, 1):
                for stop in (3, 8):
                    v = [["vol", 168, 0, ">", 1.5]] * vol
                    add("breakout", f"{n}h breakout{', high volume' * vol}, {ls[sh]}, {stop}x stop",
                        [["chan", n, 0, ">", 1]] + v, [["chan", e, 0, "<", 0]],
                        ([["chan", n, 0, "<", 0]] + v) if sh else [], [["chan", e, 0, ">", 1]] if sh else [], stop=stop)
    for n in (168, 336, 480, 720):
        for x in (0.5, 1.0):
            for top in (0, 1):
                for sh in (0, 1):
                    for stop in (6, 10):
                        add("momentum", f"{n}h momentum over {x:g}{', leaders only' * top}, {ls[sh]}, {stop}x stop",
                            [["mom", n, 0, ">", x]] + [["rank", n, 0, ">", 0.7]] * top, [["mom", n, 0, "<", 0]],
                            ([["mom", n, 0, "<", -x]] + [["rank", n, 0, "<", 0.3]] * top) if sh else [],
                            [["mom", n, 0, ">", 0]] if sh else [], stop=stop)
    for _, _, g in out:
        g["wall"] = {"day": DAY_STOP, "halt": 0.25}
    return out


class Bench(Arena):
    """The real engine with no evolution, keeping every trade."""

    def __init__(self, items):
        super().__init__(static=items, rules=COSTS)
        self.log = {a: [] for a in self.agents}

    def _close(self, i, s, px, ts, reason):
        super()._close(i, s, px, ts, reason)
        self.log[self.seat[i]].append(self.tape[-1])


def run(k):
    m, a, _ = _market()
    F = st.Features(m)
    C = list(enumerate(cards()))[k::BATCHES]
    A = Bench([(n, g) for _, (_, n, g) in C])
    A.run(m, F, a, len(m))
    out = []
    for (j, _), i in zip(C, range(len(C))):
        x = A.agents[A.seat[i]]
        out.append({"j": j, "nav": [1.0] + x["curve"], "eq": float(A.eq[i]), "open": float(np.abs(A.qty[i]).sum() > 0),
                    "trades": [[t[1], t[2], t[3], t[4], t[5], t[7], t[8], t[10], t[11], t[9]] for t in A.log[x["id"]]]})
    _save(f"desk{k}", out)
    print("batch", k, len(out), "cards", sum(len(x["trades"]) for x in out), "trades")


# ---------------------------------------------------------------------- gates

def tstat(x):
    x = np.asarray(x, float)
    return float(x.mean() / (x.std(ddof=1) + 1e-12) * math.sqrt(len(x))) if len(x) > 2 else 0.0


def deflated(ret, all_sr):
    """Deflated Sharpe ratio (Bailey and Lopez de Prado): the chance the true Sharpe is above
    what the luckiest of len(all_sr) worthless strategies would have shown."""
    x, nd, N = np.asarray(ret, float), NormalDist(), len(all_sr)
    sr = x.mean() / (x.std() + 1e-12)
    z = (x - x.mean()) / (x.std() + 1e-12)
    g = 0.5772156649
    best = float(np.std(all_sr)) * ((1 - g) * nd.inv_cdf(1 - 1 / N) + g * nd.inv_cdf(1 - 1 / (N * math.e)))
    var = max(1 - (z ** 3).mean() * sr + ((z ** 4).mean() - 1) / 4 * sr * sr, 1e-9)
    return float(nd.cdf((sr - best) * math.sqrt(len(x) - 1) / math.sqrt(var)))


def verify(card, res, m, F, a):
    """Second opinion, not sharing the engine's bookkeeping. Returns a list of problems.

    Prices: every fill must be reachable in the raw bar it claims, and every profit must
    follow from its two fills. Lookahead: replaying with the future cut off must give the
    same trades up to that point."""
    slip, bad = Arena(static=[], rules=COSTS).slip, []
    at = {int(t): k for k, t in enumerate(m.ts)}
    for s, side, notional, t0, e, t1, x, pnl, ret, why in res["trades"]:
        k0, k1 = at[t0], at[t1]
        if abs(m.o[k0, s] * (1 + side * slip[s]) / e - 1) > 1e-5:
            bad.append("entry is not the next open")
        raw = x / (1 - side * slip[s])
        if not m.l[k1, s] * (1 - 1e-5) <= raw <= m.h[k1, s] * (1 + 1e-5):
            bad.append("exit price never traded")
        q = notional / e
        if abs(side * q * (x - e) - 0.001 * (notional + q * x) - pnl) > 0.02 + 1e-4 * notional:
            bad.append("profit does not match its fills")
    cut = a + (len(m) - a) * 6 // 10
    short = type(m)(*(getattr(m, k)[:cut] for k in ("ts", "o", "h", "l", "c", "v")))
    B = Bench([("x", card[2])])
    B.run(short, st.Features(short), a, cut)
    again = [[t[1], t[4], t[7], t[10]] for t in B.log[1]]
    full = [[t[0], t[3], t[5], t[7]] for t in res["trades"] if t[5] <= int(m.ts[cut - 1])]
    if again != full:
        bad.append("trades change when the future is hidden")
    return sorted(set(bad))


def gate(res, days, all_sr):
    nav = np.array(res["nav"])
    r = np.diff(np.log(nav))
    k = days
    n, wins = len(res["trades"]), sum(t[7] > 0 for t in res["trades"])
    dd = float((1 - nav / np.maximum.accumulate(nav)).max())
    s = {"train": round(float(nav[k] / nav[0] - 1), 4), "test": round(float(nav[-1] / nav[k] - 1), 4),
         "ret": round(float(nav[-1] / nav[0] - 1), 4), "t": round(tstat(r), 2), "n": n, "win": round(wins / max(n, 1), 3),
         "dsr": round(deflated(r, all_sr), 3), "mdd": round(dd, 4),
         "avg": round(float(np.mean([t[8] for t in res["trades"]])), 5) if n else 0.0,
         "sd": round(float(np.std([t[8] for t in res["trades"]])), 5) if n else 0.0}
    s["gates"] = [s["test"] > 0, s["ret"] > 0, s["t"] > 3 and n >= 100, s["dsr"] > 0.95]
    return s


def finalists():
    """The best of each family on the training stretch, and the numbers the gates need."""
    C = cards()
    R = {x["j"]: x for k in range(BATCHES) for x in _load(f"desk{k}")}
    if len(R) != len(C):
        raise RuntimeError("run every batch first")
    k = int(len(R[0]["nav"]) * 0.7)
    r = [np.diff(np.log(R[j]["nav"])) for j in range(len(C))]
    all_sr = [float(x.mean() / (x.std() + 1e-12)) for x in r]
    first = [tstat(x[:k]) for x in r]                         # ranking never sees the last 30%
    pick = []
    for f in FAMILIES:
        pick += sorted((j for j in range(len(C)) if C[j][0] == f), key=lambda j: -first[j])[:PER_FAMILY]
    return C, R, k, all_sr, first, pick


def check(k):
    """Verify batch k of the finalists."""
    C, R, _, _, _, pick = finalists()
    m, a, _ = _market()
    F = st.Features(m)
    out = {str(j): verify(C[j], R[j], m, F, a) for j in pick[k::BATCHES]}
    _save(f"deskcheck{k}", out)
    print("check", k, out)


def report():
    from .report import _write
    C, R, k, all_sr, first, pick = finalists()
    probs = {int(j): p for b in range(BATCHES) for j, p in _load(f"deskcheck{b}").items()}
    out = []
    for j in pick:
        fam, name, g = C[j]
        s = gate(R[j], k, all_sr)
        g["wall"]["halt"] = round(min(0.25, max(0.05, 1.5 * s["mdd"])), 3)
        out.append({"j": j, "name": name, "fam": fam, "g": g, **s, "first": round(first[j], 2), "issues": probs[j], "used": 0,
                    "curve": [round(v, 3) for v in R[j]["nav"][::21]]})
    out.sort(key=lambda c: (bool(c["issues"]), -sum(c["gates"]), -c["t"]))
    kept = []                                                # near-copies share one seat: the strongest keeps it
    for c in out:
        r = np.diff(np.log(R[c["j"]]["nav"]))
        c["twin"] = next((n for n, q in kept if np.corrcoef(r, q)[0, 1] > SAME), None)
        if c["twin"] is None and allowed(c):
            kept.append((c["name"], r))
        del c["j"]
    allg = [gate(R[j], k, all_sr) for j in range(len(C))]
    _write("desk.json.gz", {
        "cards": out, "tried": len(C), "trades": sum(len(x["trades"]) for x in R.values()), "from": START,
        "split": START + k * 86400, "to": START + (len(R[0]["nav"]) - 1) * 86400,
        "families": FAMILIES, "all": {
            "train_up": sum(s["train"] > 0 for s in allg), "test_up": sum(s["test"] > 0 for s in allg),
            "gates": [sum(s["gates"][q] for s in allg) for q in range(4)], "passed": sum(all(s["gates"]) for s in allg)}})
    print("tried", len(C), "finalists", len(out), "passed all four", sum(all(c["gates"]) for c in out))
    for c in out:
        print(sum(c["gates"]), c["fam"][:5], f"{c['name'][:58]:58s}", *(c[q] for q in ("first", "train", "test", "t", "n", "win", "dsr", "mdd")), c["issues"])


def allowed(c):
    """Profitable on the untouched stretch, after costs, verified, and over at least 100 test trades."""
    return c["gates"][0] and c["gates"][1] and c["n"] >= 100 and not c["issues"]


def deck(cards):
    """Cards that may trade live. Families take turns so that one idea cannot fill the desk."""
    ok = [c for c in cards if allowed(c) and not c["twin"]]
    by = [[c for c in ok if c["fam"] == f] for f in FAMILIES]
    return [{k: v for k, v in q[i].items() if k != "curve"} for i in range(len(ok)) for q in by if i < len(q)]


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "report":
        report()
    else:
        {"run": run, "check": check}[cmd](int(sys.argv[2]))

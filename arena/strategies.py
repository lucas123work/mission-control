"""The strategy language, the teams, and how strategies mutate.

A strategy ("genome") is plain data, never code:

    {"long":  [cond, ...],     open a long when ALL are true
     "exit":  [cond, ...],     close it when ANY is true
     "short": [...], "cover": [...],          same for shorts (may be empty)
     "pool": "all"|"crypto"|"stock"|"macro",  what it may trade
     "max_pos": 1-8, "risk": 0.005-0.03,      sizing
     "stop": ATR multiple, "trail": ATR multiple or 0, "hold": max hours or 0,
     "prio": 1 strongest first / -1 weakest first}

    cond = [feature, n, m, op, x]             e.g. ["rsi", 14, 0, "<", 30]

Every feature at bar t uses only bars up to and including t.
"""
import copy

import numpy as np

from .data import CLASSES

GRID = [4, 6, 8, 12, 16, 24, 36, 48, 72, 96, 120, 168, 240, 336, 480, 720]

# feature -> (plain-English template, low, high, mutation step)
FEATURES = {
    "mom":   ("{n}h momentum",                 -3.0, 3.0, 0.25),
    "rsi":   ("RSI({n})",                       5.0, 95.0, 4.0),
    "bb":    ("Bollinger z-score({n})",        -3.5, 3.5, 0.3),
    "chan":  ("place in {n}h price channel",   -0.1, 1.1, 0.06),
    "dist":  ("gap to {n}h average, in hourly ranges", -8.0, 8.0, 0.5),
    "cross": ("{n}h average minus {m}h average, in hourly ranges", -6.0, 6.0, 0.4),
    "volr":  ("volatility vs its {n}h norm",    0.3, 3.0, 0.12),
    "vol":   ("volume vs its {n}h norm",        0.1, 6.0, 0.25),
    "rank":  ("{n}h return rank among all assets", 0.0, 1.0, 0.07),
    "btc":   ("Bitcoin {n}h momentum",         -3.0, 3.0, 0.25),
    "coin":  ("coin flip",                      0.0, 1.0, 0.0),
}


# --------------------------------------------------------------- indicators

def ema(x, n):
    a = 2.0 / (n + 1)
    out = np.full_like(x, np.nan)
    prev = np.full(x.shape[1], np.nan)
    for t in range(len(x)):
        fresh = np.isnan(prev)
        prev = np.where(fresh, x[t], prev + a * (x[t] - prev))
        out[t] = prev
    return out


def lag(x, n):
    out = np.full_like(x, np.nan)
    if n < len(x):
        out[n:] = x[:-n]
    return out


def rmean(x, n):
    """Rolling mean of the last n values; NaN until n real values exist."""
    ok = np.isfinite(x)
    cs = np.cumsum(np.where(ok, x, 0.0), 0)
    cn = np.cumsum(ok, 0)
    s, k = cs.copy(), cn.copy()
    s[n:] -= cs[:-n]
    k[n:] -= cn[:-n]
    return np.where(k >= n, s / n, np.nan)


def rstd(x, n):
    ok = np.isfinite(x)
    y = x - np.where(ok, x, 0).sum(0) / np.maximum(ok.sum(0), 1)     # shift for numerical stability only
    v = rmean(y * y, n) - rmean(y, n) ** 2
    return np.sqrt(np.maximum(v, 0))


def rmax(x, n):
    """Rolling max via van Herk; NaN if any value in the window is NaN."""
    T, S = x.shape
    pad = (-T) % n
    y = np.concatenate([np.where(np.isfinite(x), x, np.inf), np.full((pad, S), -np.inf)])
    b = y.reshape(-1, n, S)
    left = np.maximum.accumulate(b, 1).reshape(-1, S)
    right = np.maximum.accumulate(b[:, ::-1], 1)[:, ::-1].reshape(-1, S)
    out = np.full((T, S), np.nan)
    if T >= n:
        out[n - 1:] = np.maximum(right[: T - n + 1], left[n - 1: T])
    return np.where(np.isinf(out), np.nan, out)


class Features:
    """Computes and caches features for one block of market history."""

    def __init__(self, market, seed=0):
        self.mk = market
        self.cache = {}
        self.seed = seed
        c = market.c
        self.lc = np.log(c)
        self.r1 = self.lc - lag(self.lc, 1)
        pc = lag(c, 1)
        tr = np.fmax(market.h - market.l, np.fmax(abs(market.h - pc), abs(market.l - pc)))
        self.atr = rmean(tr, 48)
        self.vol = rstd(self.r1, 168)

    def get(self, f, n, m=0):
        k = (f, n, m if f == "cross" else 0)
        if k not in self.cache:
            with np.errstate(all="ignore"):
                self.cache[k] = self._make(*k).astype(np.float32)
        return self.cache[k]

    def _ema(self, n):
        k = ("_ema", n)
        if k not in self.cache:
            self.cache[k] = ema(self.mk.c, n)
        return self.cache[k]

    def _make(self, f, n, m):
        mk = self.mk
        if f == "mom":
            return (self.lc - lag(self.lc, n)) / (self.vol * np.sqrt(n))
        if f == "rsi":
            up = rmean(np.maximum(self.r1, 0), n)
            dn = rmean(np.maximum(-self.r1, 0), n)
            return 100 * up / (up + dn)
        if f == "bb":
            return (mk.c - rmean(mk.c, n)) / rstd(mk.c, n)
        if f == "chan":        # previous n bars, so >1 is a genuine breakout
            hi, lo = lag(rmax(mk.h, n), 1), lag(-rmax(-mk.l, n), 1)
            return (mk.c - lo) / (hi - lo)
        if f == "dist":
            return (mk.c - self._ema(n)) / self.atr
        if f == "cross":
            return (self._ema(n) - self._ema(m)) / self.atr
        if f == "volr":
            return rstd(self.r1, 24) / rstd(self.r1, max(n, 48))
        if f == "vol":
            return rmean(mk.v, 3) / rmean(mk.v, n)
        if f == "rank":
            r = self.lc - lag(self.lc, n)
            r = r / (self.vol * np.sqrt(n))            # volatility-adjusted, so shares and crypto compare
            ok = np.isfinite(r)
            order = np.where(ok, r, np.inf).argsort(1).argsort(1)
            return np.where(ok, order / np.maximum(ok.sum(1, keepdims=True) - 1, 1), np.nan)
        if f == "btc":
            return np.repeat(self.get("mom", n)[:, :1], mk.c.shape[1], 1)
        if f == "coin":        # n is the flipper's own seed; keyed on clock time so replays agree
            j = np.arange(mk.c.shape[1], dtype=np.uint64)[None]
            x = (mk.ts.astype(np.uint64)[:, None] // np.uint64(3600)) * np.uint64(1000003) + j * np.uint64(7919) \
                + np.uint64(n) * np.uint64(0x9E3779B97F4A7C15)
            x ^= x >> np.uint64(30); x *= np.uint64(0xBF58476D1CE4E5B9)
            x ^= x >> np.uint64(27); x *= np.uint64(0x94D049BB133111EB)
            x ^= x >> np.uint64(31)
            return (x >> np.uint64(11)).astype(float) / 2.0 ** 53
        raise KeyError(f)

    def cond(self, c, a, b):
        f, n, m, op, x = c
        v = self.get(f, n, m)[a:b]
        return (v > x) if op == ">" else (v < x)      # NaN compares False: no data, no trade


POOLS = {
    "all": np.ones(len(CLASSES), bool),
    "crypto": np.array([c == "crypto" for c in CLASSES]),
    "stock": np.array([c == "stock" for c in CLASSES]),
    "macro": np.array([c in ("gold", "fx", "stock") for c in CLASSES]),
}


def signals(g, F, a, b):
    """Entry/exit booleans for bars a..b: (long, exit, short, cover)."""
    shape = (b - a, len(CLASSES))

    def every(cs):
        if not cs:
            return np.zeros(shape, bool)
        out = POOLS[g["pool"]] & np.isfinite(F.atr[a:b])
        for c in cs:
            out = out & F.cond(c, a, b)
        return out

    def any_(cs):
        out = np.zeros(shape, bool)
        for c in cs:
            out |= F.cond(c, a, b)
        return out

    return every(g["long"]), any_(g["exit"]), every(g["short"]), any_(g["cover"])


# ------------------------------------------------------------------- words

def say_cond(c):
    f, n, m, op, x = c
    if f == "coin":
        return "a coin flip says so"
    return f"{FEATURES[f][0].format(n=n, m=m)} {'above' if op == '>' else 'below'} {x:g}"


def describe(g):
    out = []
    if g["long"]:
        out.append("Buys when " + " and ".join(map(say_cond, g["long"])) + ".")
    if g["short"]:
        out.append("Shorts when " + " and ".join(map(say_cond, g["short"])) + ".")
    ex = list(dict.fromkeys(map(say_cond, g["exit"] + g["cover"])))
    if ex:
        out.append("Gets out when " + " or ".join(ex) + ".")
    s = f"Stop at {g['stop']:g} times the typical hourly range"
    if g["trail"]:
        s += f", trailing by {g['trail']:g}"
    if g["hold"]:
        s += f", max hold {g['hold']}h"
    out.append(s + f". Up to {g['max_pos']} positions, {g['risk'] * 100:.1f}% risk each, "
               + {"all": "any market", "crypto": "crypto only", "stock": "shares only",
                  "macro": "shares, gold and FX"}[g["pool"]] + ".")
    if g.get("wall"):
        out.append(f"Risk wall: no new trades after losing {g['wall']['day'] * 100:g}% in a day, "
                   f"out for good at {g['wall']['halt'] * 100:.0f}% below its peak.")
    return " ".join(out)


# ------------------------------------------------------------------- teams

def G(long, exit, short=(), cover=(), pool="all", max_pos=4, risk=0.01, stop=4.0, trail=0.0, hold=0, prio=1):
    as_list = lambda cs: [list(c) for c in cs]
    return {"long": as_list(long), "exit": as_list(exit), "short": as_list(short), "cover": as_list(cover),
            "pool": pool, "max_pos": max_pos, "risk": risk, "stop": stop, "trail": trail, "hold": hold,
            "prio": prio}


def _risk(r):
    return dict(pool=str(r.choice(["all", "all", "crypto", "macro"])), max_pos=int(r.integers(1, 9)),
                risk=round(float(r.uniform(0.005, 0.03)), 4), stop=round(float(r.uniform(2, 10)), 1),
                trail=float(r.choice([0, 0, 4, 6, 8, 12])), hold=int(r.choice([0, 0, 48, 168, 336])))


def _n(r, lo, hi):
    return int(r.choice([g for g in GRID if lo <= g <= hi]))


def trend(r):
    a, b = _n(r, 8, 96), _n(r, 120, 720)
    lo, hi = [["cross", a, b, ">", 0.5]], [["cross", a, b, "<", 0.0]]
    sh = r.random() < 0.5
    return G(lo, hi, [["cross", a, b, "<", -0.5]] if sh else [], [["cross", a, b, ">", 0.0]] if sh else [], **_risk(r))


def breakout(r):
    n, x = _n(r, 48, 720), _n(r, 24, 240)
    lo = [["chan", n, 0, ">", 1.0]]
    if r.random() < 0.4:
        lo.append(["vol", 168, 0, ">", 1.5])
    sh = r.random() < 0.4
    return G(lo, [["chan", x, 0, "<", 0.0]], [["chan", n, 0, "<", 0.0]] if sh else [],
             [["chan", x, 0, ">", 1.0]] if sh else [], **_risk(r))


def dip(r):
    if r.random() < 0.5:
        n = _n(r, 6, 48)
        lo, ex = [["rsi", n, 0, "<", float(r.integers(12, 35))]], [["rsi", n, 0, ">", float(r.integers(50, 75))]]
    else:
        n = _n(r, 12, 168)
        lo, ex = [["bb", n, 0, "<", round(float(-r.uniform(1.5, 3)), 1)]], [["bb", n, 0, ">", 0.0]]
    if r.random() < 0.5:
        lo.append(["dist", _n(r, 240, 720), 0, ">", 0.0])       # only buy dips inside an uptrend
    return G(lo, ex, **{**_risk(r), "prio": -1})


def rotate(r):
    n = _n(r, 72, 720)
    lo = [["rank", n, 0, ">", round(float(r.uniform(0.75, 0.95)), 2)], ["mom", n, 0, ">", round(float(r.uniform(0, 1)), 2)]]
    sh = r.random() < 0.4
    return G(lo, [["rank", n, 0, "<", round(float(r.uniform(0.4, 0.7)), 2)]],
             [["rank", n, 0, "<", round(float(r.uniform(0.05, 0.25)), 2)], ["mom", n, 0, "<", 0.0]] if sh else [],
             [["rank", n, 0, ">", 0.5]] if sh else [], **_risk(r))


def squeeze(r):
    n = _n(r, 24, 168)
    lo = [["volr", _n(r, 168, 720), 0, "<", round(float(r.uniform(0.5, 0.9)), 2)], ["chan", n, 0, ">", 1.0]]
    if r.random() < 0.5:
        lo.append(["btc", _n(r, 72, 480), 0, ">", 0.0])
    return G(lo, [["dist", _n(r, 24, 168), 0, "<", 0.0]], **_risk(r))


def rand_cond(r):
    f = str(r.choice([k for k in FEATURES if k != "coin"]))
    _, lo, hi, _ = FEATURES[f]
    mid, half = (lo + hi) / 2, (hi - lo) / 2
    n = _n(r, 8, 720)
    m = _n(r, 120, 720) if f == "cross" else 0
    if f == "cross" and m <= n:
        n = _n(r, 8, 96)
    return [f, n, m, str(r.choice([">", "<"])), round(float(mid + half * r.uniform(-0.8, 0.8)), 2)]


def invent(r):
    sh = r.random() < 0.4
    k = lambda: int(r.integers(1, 4))
    return G([rand_cond(r) for _ in range(k())], [rand_cond(r) for _ in range(int(r.integers(1, 3)))],
             [rand_cond(r) for _ in range(k())] if sh else [], [rand_cond(r)] if sh else [],
             **{**_risk(r), "hold": int(r.choice([24, 72, 168, 336])), "prio": int(r.choice([1, -1]))})


def coinflip(r):
    """Random entries, normal sizing and exits. Half may also short, so that a falling
    market does not make the control group unfairly easy to beat."""
    p = float(r.choice([0.002, 0.005, 0.01]))
    flip = lambda q: [["coin", int(r.integers(1, 10**6)), 0, "<", q]]
    both = r.random() < 0.5
    return G(flip(p / (1 + both)), [], flip(p / 2) if both else [], [],
             **{**_risk(r), "hold": int(r.choice([24, 72, 168, 336]))})


# Strategies written by Claude for this project. In live running, the lab asks
# Claude for new ones after each season (see lab.py).
CLAUDE_SEEDS = [
    ("Calm-water trend", G([["dist", 480, 0, ">", 1.0], ["volr", 720, 0, "<", 1.1], ["btc", 336, 0, ">", 0.0]],
                           [["dist", 480, 0, "<", -1.0]], max_pos=5, risk=0.012, stop=8, trail=12)),
    ("Leader pullback", G([["rank", 480, 0, ">", 0.75], ["rsi", 24, 0, "<", 38], ["dist", 720, 0, ">", 0.0]],
                          [["rsi", 24, 0, ">", 62], ["dist", 720, 0, "<", -2.0]], max_pos=4, risk=0.012, stop=6, hold=168, prio=-1)),
    ("Weak-hands short", G([], [], [["rank", 336, 0, "<", 0.2], ["btc", 336, 0, "<", -0.3], ["rsi", 24, 0, ">", 58]],
                           [["btc", 168, 0, ">", 0.8], ["rsi", 24, 0, "<", 25]], pool="crypto", max_pos=4, risk=0.01, stop=5, hold=168)),
    ("Two-sided slow trend", G([["cross", 96, 720, ">", 1.0]], [["cross", 48, 336, "<", 0.0]],
                               [["cross", 96, 720, "<", -1.0]], [["cross", 48, 336, ">", 0.0]], max_pos=6, risk=0.01, stop=9)),
    ("Volume-proved breakout", G([["chan", 336, 0, ">", 1.0], ["vol", 336, 0, ">", 2.0], ["btc", 168, 0, ">", 0.0]],
                                 [["dist", 96, 0, "<", -1.0]], max_pos=4, risk=0.012, stop=5, trail=7)),
    ("Panic buyer", G([["bb", 72, 0, "<", -2.8], ["volr", 336, 0, ">", 1.6], ["vol", 168, 0, ">", 2.5]],
                      [["bb", 72, 0, ">", 0.3]], max_pos=3, risk=0.015, stop=6, hold=96, prio=-1)),
    ("Quiet accumulator", G([["volr", 720, 0, "<", 0.65], ["dist", 336, 0, ">", 0.0], ["rank", 720, 0, ">", 0.5]],
                            [["dist", 336, 0, "<", -1.5]], pool="macro", max_pos=5, risk=0.01, stop=8)),
    ("Fear-off switch", G([["btc", 720, 0, ">", 0.3], ["mom", 336, 0, ">", 0.3], ["bb", 168, 0, "<", 1.5]],
                          [["btc", 720, 0, "<", -0.1]], pool="crypto", max_pos=6, risk=0.01, stop=10)),
]


def claude(r):
    g = copy.deepcopy(CLAUDE_SEEDS[int(r.integers(len(CLAUDE_SEEDS)))][1])
    return mutate(g, r)


TEAMS = {
    "trend":    ("Trend Riders", "Buy what is already rising, ride it, leave when it turns", trend),
    "breakout": ("Breakout Crew", "Buy fresh highs, the way the 1980s Turtle Traders did", breakout),
    "dip":      ("Dip Buyers", "Buy sharp falls and sell the bounce", dip),
    "rotate":   ("Rotators", "Hold the strongest assets, drop the laggards", rotate),
    "squeeze":  ("Squeeze Squad", "Wait for quiet markets, trade the burst", squeeze),
    "invent":   ("Inventors", "No human rules: random ideas evolved by survival", invent),
    "claude":   ("Claude Lab", "Strategies written by Claude, an AI model", claude),
    "desk":     ("Desk Traders", "Tested rule cards behind a hard risk wall. Live only", None),
    "coin":     ("Coin Flippers", "Pure luck. The control group every winner must beat", coinflip),
}
BRED = [t for t in TEAMS if t not in ("desk", "coin")]        # the teams that evolve


# ---------------------------------------------------------------- evolution

def _mut_cond(c, r):
    f, n, m, op, x = c
    if f == "coin":
        return c

    def step(v):
        i = min(range(len(GRID)), key=lambda k: abs(GRID[k] - v))
        return GRID[int(np.clip(i + r.integers(-2, 3), 0, len(GRID) - 1))]
    if r.random() < 0.5:
        n = step(n)
    if f == "cross":
        if r.random() < 0.4:
            m = step(m)
        m = max(m, 24)
        n = min(n, m // 2)
        n = max([g for g in GRID if g <= n] or [4])
    if r.random() < 0.6:
        _, lo, hi, sd = FEATURES[f]
        x = round(float(np.clip(x + r.normal(0, sd), lo, hi)), 2)
    return [f, n, m, op, x]


def mutate(g, r, free=False):
    """A clone's genome: the parent's, slightly changed. `free` allows new rules."""
    g = copy.deepcopy(g)
    for k in ("long", "exit", "short", "cover"):
        g[k] = [_mut_cond(c, r) if r.random() < 0.5 else c for c in g[k]]
    p = 0.35 if free else 0.12
    if r.random() < p:
        side = "long" if g["long"] and (not g["short"] or r.random() < 0.5) else "short"
        if len(g[side]) < 4 and r.random() < 0.6:
            g[side].append(rand_cond(r))
        elif len(g[side]) > 1:
            g[side].pop(int(r.integers(len(g[side]))))
    if r.random() < 0.3:
        g["risk"] = round(float(np.clip(g["risk"] * np.exp(r.normal(0, 0.25)), 0.004, 0.03)), 4)
    if r.random() < 0.3:
        g["stop"] = round(float(np.clip(g["stop"] * np.exp(r.normal(0, 0.25)), 1.5, 14)), 1)
    if r.random() < 0.2:
        g["trail"] = float(r.choice([0, 4, 6, 8, 12]))
    if r.random() < 0.2:
        g["max_pos"] = int(np.clip(g["max_pos"] + r.integers(-2, 3), 1, 8))
    if r.random() < 0.15:
        g["hold"] = int(r.choice([0, 48, 96, 168, 336]))
    if r.random() < 0.08:
        g["pool"] = str(r.choice(["all", "crypto", "macro", "stock"]))
    return g


def crossover(a, b, r):
    """Child takes entries from one parent, exits and risk from the other."""
    g = copy.deepcopy(a)
    if b["exit"] and g["long"]:
        g["exit"] = copy.deepcopy(b["exit"])
    if b["cover"] and g["short"]:
        g["cover"] = copy.deepcopy(b["cover"])
    for k in ("stop", "trail", "risk", "max_pos"):
        if r.random() < 0.5:
            g[k] = b[k]
    return g


def validate(g):
    """Raise ValueError unless g is a well-formed genome. Used on anything an AI writes."""
    def conds(k):
        cs = g.get(k)
        if not isinstance(cs, list) or len(cs) > 4:
            raise ValueError(f"{k}: need a list of at most 4 conditions")
        out = []
        for c in cs:
            f, n, m, op, x = c
            if f not in FEATURES or f == "coin" or op not in (">", "<"):
                raise ValueError(f"bad condition {c}")
            n = min(GRID, key=lambda q: abs(q - int(n)))
            m = min(GRID, key=lambda q: abs(q - int(m))) if f == "cross" else 0
            if f == "cross" and n >= m:
                raise ValueError("cross needs n < m")
            _, lo, hi, _ = FEATURES[f]
            out.append([f, n, m, op, round(float(np.clip(float(x), lo, hi)), 2)])
        return out
    out = {k: conds(k) for k in ("long", "exit", "short", "cover")}
    if not out["long"] and not out["short"]:
        raise ValueError("no entry rule")
    if g.get("pool") not in POOLS:
        raise ValueError("bad pool")
    clip = lambda k, lo, hi: float(np.clip(float(g[k]), lo, hi))
    out.update(pool=g["pool"], max_pos=int(clip("max_pos", 1, 8)), risk=round(clip("risk", 0.004, 0.03), 4),
               stop=round(clip("stop", 1.5, 14), 1), trail=round(clip("trail", 0, 14), 1),
               hold=int(clip("hold", 0, 720)), prio=1 if float(g.get("prio", 1)) >= 0 else -1)
    if not out["hold"] and ((out["long"] and not out["exit"]) or (out["short"] and not out["cover"])):
        out["hold"] = 336       # never allow a position with no planned way out
    return out

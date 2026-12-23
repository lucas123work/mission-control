"""The tournament. One engine runs both the history replay and live trading.

Each hourly bar:
  1. orders decided at the previous close fill at this bar's open (fee + slippage)
  2. stops are checked against the bar's high/low
  3. pots are marked to the close; anyone 25% below their own peak is eliminated
  4. agents read the closed bar and queue orders for the next open
Every Monday 00:00 UTC empty seats are refilled, mostly with clones of winners.
Every 4th Monday is a season end: prizes, cull, and a new Champions Fund.
"""
import copy
import math

import numpy as np

from . import strategies as st
from .data import CLASSES, HOUR, NAMES

RULES = {
    "pot": 10_000.0,          # £ each agent starts with
    "eliminate_at": 0.25,     # fall this far below your own peak and you're out
    "seats": 80,
    "coin_seats": 10,
    "team_min": 5, "team_max": 20,
    "season_weeks": 4,
    "prizes": [1000.0, 500.0, 250.0],
    "cull": 6,                # weakest agents retired each season
    "fund_size": 20,          # Champions Fund: equal slices, an unfilled slice stays in cash
    "fund_weeks": 13,         # ... and only agents with this long a record
    "fund_score": 1.0,        # ... and this convincing a score. Chosen on 2022-24 data only.
    "family_max": 8,          # living relatives per founder, so one idea cannot fill the arena
    "idle_weeks": 12,         # after this long, fewer than 1 trade per 10 weeks loses the seat
    "immigrants": 0.15,       # share of empty seats given to brand-new ideas
    "fee": 0.0010,            # exchange fee per side
    "borrow": 0.10,           # yearly cost of holding a short
    "desk_seats": 10,         # extra seats opened for the Trading Desk when live trading starts
}
SLIP = np.array([{"crypto": 0.0005, "gold": 0.0005, "fx": 0.0003, "stock": 0.0015}[c] for c in CLASSES])
S = len(NAMES)
WEEK = 168


def hour_of_week(ts):
    return (int(ts) // HOUR - 96) % WEEK       # 0 = Monday 00:00 UTC


def trades_ever(a):
    return a["n"] + (a["replay"]["n"] if a.get("replay") else 0)


def score(a):
    """How convincing an agent's record is: weekly mean / weekly noise x sqrt(weeks).

    Rewards steady gains over a long time, so one lucky week cannot win a season."""
    w = a["wk"][-26:]
    if len(w) < 4 or trades_ever(a) < 5:
        return None
    w = np.array(w)
    return float(w.mean() / (w.std() + 0.005) * math.sqrt(len(w)))


class Arena:
    ARR = {"qty": (S,), "epx": (S,), "stop": (S,), "best": (S,), "ets": (S,), "efee": (S,),
           "pin": (S,), "pout": (S,), "cash": (), "eq": (), "nav": (), "peak": (), "day0": ()}

    def __init__(self, seed=0, rules=None, static=None):
        """`static`: list of (name, genome) to run with no evolution (textbook lab)."""
        self.R = {**RULES, **(rules or {})}
        self.rng = np.random.default_rng(seed)
        self.static = static is not None
        n = len(static) if self.static else self.R["seats"]
        for k, sh in self.ARR.items():
            setattr(self, k, np.zeros((n, *sh)))
        self.seat = [None] * n          # agent id sitting in each seat
        self.agents = {}                # id -> record, living and dead
        self.next_id = 1
        self.why = {}                   # (seat, asset) -> reason text for the open trade
        self.weeks = 0
        self.last_ts = None
        self.events = []                # births, eliminations, prizes
        self.tape = []                  # most recent closed trades
        self.totals = {"trades": 0, "wins": 0, "fees": 0.0, "prizes": 0.0, "born": 0, "clones": 0,
                       "eliminated": 0, "culled": 0, "pnl": 0.0}
        self.by_asset = {k: [0, 0, 0.0] for k in NAMES}      # trades, wins, £
        self.seasons = []
        self.fund = {"members": [], "nav": 1.0, "curve": []}
        self.coin = {"nav": 1.0, "curve": []}
        self.field = {"nav": 1.0, "curve": []}
        self._wk0 = {}
        self.phase = "replay"
        self.live_curve = []            # hourly [ts, fund, coin flippers, everyone else, bitcoin]
        self.queue = []                 # genomes from the live Claude Lab awaiting a seat
        self.desk = []                  # gate-tested rule cards for the Trading Desk (live only)
        self.blocked = []               # orders the risk wall refused: [ts, agent, asset or None, why]
        self.briefs = []                # one plain-English report a day
        self.sig = None
        if self.static:
            for i, (nm, g) in enumerate(static):
                self._seat_agent(i, "static", g, None, 0, name=nm)

    @property
    def slip(self):
        return np.maximum(SLIP, self.R.get("min_slip", 0.0))

    # ----------------------------------------------------------- population

    def _seat_agent(self, i, team, genome, parent, ts, name=None, idea=None):
        aid = self.next_id
        self.next_id += 1
        p = self.agents.get(parent)
        self.agents[aid] = {
            "id": aid, "team": team, "name": name or f"{st.TEAMS[team][0].split()[0]}-{aid:03d}",
            "g": genome, "parent": parent, "gen": p["gen"] + 1 if p else 0, "root": p["root"] if p else aid,
            "born": int(ts), "died": None, "cause": None, "kids": 0, "prizes": 0.0, "medals": 0,
            "n": 0, "wins": 0, "gp": 0.0, "gl": 0.0, "fees": 0.0, "pnl": 0.0, "wk": [], "curve": [],
            "trades": [], "mdd": 0.0, "nav": 1.0, "seat": i, "step": 1 if self.phase == "live" else 24, "eq": self.R["pot"], "idea": idea}
        if p:
            p["kids"] += 1
        for k in self.ARR:
            getattr(self, k)[i] = 0
        self.cash[i] = self.eq[i] = self.R["pot"]
        self.nav[i] = self.peak[i] = self.day0[i] = 1.0
        self.seat[i] = aid
        self.totals["born"] += 1
        self.totals["clones"] += bool(p)
        self._wk0[aid] = 1.0
        return aid

    def _event(self, ts, kind, aid, text):
        self.events.append([int(ts), kind, aid, text])
        if len(self.events) > 6000:
            del self.events[:1000]

    def populate(self, ts):
        teams = st.BRED
        i = 0
        for k in range(self.R["seats"] - self.R["coin_seats"]):
            t = teams[k % len(teams)]
            nth = k // len(teams)
            if t == "claude" and nth < len(st.CLAUDE_SEEDS):
                nm, g = st.CLAUDE_SEEDS[nth]
                self._seat_agent(i, t, st.copy.deepcopy(g), None, ts, idea=nm)
            else:
                self._seat_agent(i, t, st.TEAMS[t][2](self.rng), None, ts)
            i += 1
        while i < self.R["seats"]:
            self._seat_agent(i, "coin", st.coinflip(self.rng), None, ts)
            i += 1

    def living(self, control=False):
        return [self.agents[a] for a in self.seat if a and (control or self.agents[a]["team"] != "coin")]

    def _refill(self, ts):
        r, R = self.rng, self.R
        empty = [i for i, a in enumerate(self.seat) if a is None]
        coins = sum(1 for a in self.seat if a and self.agents[a]["team"] == "coin")
        desk = sum(1 for a in self.seat if a and self.agents[a]["team"] == "desk")
        size = {t: 0 for t in st.BRED}
        for a in self.living():
            if a["team"] in size:
                size[a["team"]] += 1
        ranked = sorted(((score(a), a) for a in self.living() if a["team"] in size and (score(a) or 0) > 0), key=lambda x: -x[0])
        elite = [a for _, a in ranked[: max(4, len(size) * 2)]]
        for i in empty:
            if coins < R["coin_seats"]:
                self._seat_agent(i, "coin", st.coinflip(r), None, ts)
                coins += 1
                continue
            if self.phase == "live" and desk < R.get("desk_seats", 0) and self._seat_desk(i, ts):
                desk += 1
                continue
            if self.queue:
                q = self.queue.pop(0)
                aid = self._seat_agent(i, "claude", q["genome"], None, ts,
                                       idea=q["name"] + (". " + q["idea"] if q.get("idea") else ""))
                size["claude"] += 1
                self._event(ts, "born", aid, f"New idea from Claude: {q['name']}")
                continue
            small = min(size, key=size.get)
            kin = {}
            for a in self.living():
                kin[a["root"]] = kin.get(a["root"], 0) + 1
            par = [a for a in elite if size[a["team"]] < R["team_max"] and kin[a["root"]] < R["family_max"]]
            if size[small] < R["team_min"]:
                t, p = small, None
            elif not par or r.random() < R["immigrants"]:
                t, p = str(r.choice(list(size))), None
                if size[t] >= R["team_max"]:
                    t = small
            else:
                w = np.array([1.0 / (k + 2) for k in range(len(par))])
                p = par[int(r.choice(len(par), p=w / w.sum()))]
                t = p["team"]
            if p:
                g = p["g"]
                mates = [a for a in par if a["team"] == "invent" and a is not p]
                if t == "invent" and mates and r.random() < 0.3:
                    g = st.crossover(g, mates[int(r.integers(len(mates)))]["g"], r)
                aid = self._seat_agent(i, t, st.mutate(g, r, free=t == "invent"), p["id"], ts)
                self._event(ts, "clone", aid, f"Cloned from {p['name']}")
            else:
                aid = self._seat_agent(i, t, st.TEAMS[t][2](r), None, ts)
                self._event(ts, "born", aid, "Fresh recruit")
            size[t] += 1

    def _seat_desk(self, i, ts):
        """Next unused rule card, from the family of the desk's best agent when there is one.
        Desk agents are never mutated: a changed rule would be an untested rule."""
        deck = [c for c in self.desk if not c["used"]]
        if not deck:
            return None
        best = max((a for a in self.living() if a["team"] == "desk" and (score(a) or 0) > 0), key=score, default=None)
        kin = [c for c in deck if best and c["fam"] == best["card"]["fam"]]
        c = (kin or deck)[0]
        c["used"] = 1
        aid = self._seat_agent(i, "desk", copy.deepcopy(c["g"]), best["id"] if kin else None, ts, idea=c["name"])
        self.agents[aid]["card"] = {k: c[k] for k in ("fam", "gates", "train", "test", "t", "n", "avg", "sd", "dsr", "mdd")}
        self._event(ts, "clone" if kin else "born", aid, f"Seated on trial: {c['name']}")
        return aid

    # -------------------------------------------------------------- trading

    def _open(self, i, s, side, px, ts, atr):
        a = self.agents[self.seat[i]]
        g = a["g"]
        w = min(g["risk"] / max(g["stop"] * atr / px, 1e-6), 1.0 / g["max_pos"])
        gross = np.nansum(np.abs(self.qty[i]) * self.epx[i])
        notional = min(w * self.eq[i], self.eq[i] / (1 + 2 * self.R["fee"]) - gross)   # never borrow to buy
        if notional < 20:
            return
        fill = px * (1 + side * self.slip[s])
        q = side * notional / fill
        fee = notional * self.R["fee"]
        self.qty[i, s], self.epx[i, s], self.ets[i, s] = q, fill, ts
        self.efee[i, s] = fee
        self.cash[i] -= q * fill + fee
        self.best[i, s] = fill
        self.stop[i, s] = max(fill - side * g["stop"] * atr, fill * 0.01)

    def _close(self, i, s, px, ts, reason):
        a = self.agents[self.seat[i]]
        q, e = self.qty[i, s], self.epx[i, s]
        side = 1 if q > 0 else -1
        fill = px * (1 - side * self.slip[s])
        fee = abs(q) * fill * self.R["fee"]
        self.cash[i] += q * fill - fee
        pnl = q * (fill - e) - fee - self.efee[i, s]
        pnl, fee, fill = float(pnl), float(fee), float(fill)
        ret = pnl / float(abs(q) * e)
        tr = [a["id"], int(s), side, round(float(abs(q) * e), 2), int(self.ets[i, s]), float(f"{e:.6g}"),
              self.why.pop((int(i), int(s)), ""), int(ts), float(f"{fill:.6g}"), reason, round(pnl, 2), round(ret, 5)]
        self.qty[i, s] = self.pin[i, s] = self.pout[i, s] = 0
        win = bool(pnl > 0)
        a["n"] += 1
        a["wins"] += win
        a["pnl"] += pnl
        a["gp" if win else "gl"] += abs(pnl)
        a["fees"] += fee + float(self.efee[i, s])
        a["trades"].append(tr)
        if len(a["trades"]) > 60:
            del a["trades"][0]
        self.tape.append(tr)
        if len(self.tape) > 3000:
            del self.tape[:1000]
        T = self.totals
        T["trades"] += 1
        T["wins"] += int(win)
        T["fees"] += fee + float(self.efee[i, s])
        T["pnl"] += pnl
        b = self.by_asset[NAMES[s]]
        b[0] += 1
        b[1] += int(win)
        b[2] += pnl

    def _reason(self, conds, F, t, s):
        out = []
        for c in conds:
            f, n, m, op, x = c
            if f == "coin":
                return "Coin flip"
            out.append(f"{st.FEATURES[f][0].format(n=n, m=m)} at {F.get(f, n, m)[t, s]:.2f} ({op} {x:g})")
        text = "; ".join(out)
        return text[:1].upper() + text[1:]

    def _kill(self, i, ts, cause, text):
        a = self.agents[self.seat[i]]
        a["died"], a["cause"] = int(ts), cause
        a["nav"], a["eq"] = float(self.nav[i]), float(self.eq[i])
        a["curve"].append(round(a["nav"], 4))
        a["trades"] = a["trades"][-12:]
        self.seat[i] = None
        self.pin[i] = self.pout[i] = 0
        if self.sig is not None:
            self.sig[:, :, i] = False        # an empty seat gives no more orders
        self._event(ts, cause, a["id"], text)
        self.totals["eliminated" if cause == "eliminated" else "culled"] += 1

    def _flatten(self, i, px, ts, reason):
        for s in np.flatnonzero(self.qty[i]):
            self._close(i, s, px[s], ts, reason)
        self._remark(i)

    def _remark(self, i):
        self.nav[i] *= self.cash[i] / self.eq[i]
        self.eq[i] = self.cash[i]

    def run(self, mk, F, t0, t1, progress=None):
        """Advance the tournament over bars t0..t1-1 of market `mk`."""
        rankp = F.get("rank", 168)
        self.sig = None
        for t in range(t0, t1):
            ts = int(mk.ts[t])
            if not self.static and not self.agents:
                self.populate(ts)
            how = hour_of_week(ts)
            if how == 0 and self.last_ts is not None and not self.static:
                self._monday(ts, mk.o[t])
                self.sig = None
                if progress:
                    progress(self, ts)
            if self.sig is None:
                end = min(t1, t + WEEK - how)
                if self.static:
                    end = t1
                self._sig_from = t
                self._load_signals(F, t, end)
            self._bar(mk, F, t, ts, rankp)
            self.last_ts = ts
            for i, aid in enumerate(self.seat):
                if aid:
                    a = self.agents[aid]
                    if (ts // HOUR) % a["step"] == a["step"] - 1:
                        a["curve"].append(round(float(self.nav[i]), 4))
                        if len(a["curve"]) > 2000:
                            a["curve"], a["step"] = a["curve"][1::2], a["step"] * 2
            if self.phase == "live":
                self._sync()
                self.live_curve.append([ts + HOUR] + [round(x, 5) for x in self.group_navs()] + [float(mk.c[t, 0])])
                if len(self.live_curve) > 6000:
                    self.live_curve = self.live_curve[1::2]
                if (ts + HOUR) % 86400 == 7 * HOUR:
                    self._brief(ts + HOUR)
        self._sync()

    def _load_signals(self, F, a, b):
        n = len(self.seat)
        self.sig = np.zeros((4, b - a, n, S), bool)
        self.maxpos = np.ones(n, int)
        self.trail = np.zeros(n)
        self.hold = np.zeros(n)
        self.prio = np.ones(n)
        for i, aid in enumerate(self.seat):
            if aid:
                g = self.agents[aid]["g"]
                for k, x in enumerate(st.signals(g, F, a, b)):
                    self.sig[k, :, i] = x
                self.maxpos[i], self.trail[i] = g["max_pos"], g["trail"]
                self.hold[i], self.prio[i] = g["hold"], g["prio"]

    def _bar(self, mk, F, t, ts, rankp):
        h, l = mk.h[t], mk.l[t]
        self._trade(F, t, ts, mk.o[t], h, l, np.nan_to_num(mk.c[t]))
        self._decide(F, t, ts, h, l, rankp)

    def _trade(self, F, t, ts, o, h, l, c):
        """Fills, stops, marking and eliminations for bar t. Reads indicators only up to
        t - 1, so the live page can also call it on the hour still in progress."""
        atr_prev = F.atr[t - 1] if t else F.atr[t]
        if ts % 86400 == 0 or not self.day0.all():
            self.day0 = np.where((ts % 86400 == 0) | (self.day0 == 0), self.nav, self.day0)
        # 1. fills at the open
        for i, s in np.argwhere((self.pout > 0) & (self.qty != 0)):
            a = self.agents[self.seat[i]]
            held = (ts - self.ets[i, s]) / HOUR
            rule = a["g"]["exit"] if self.qty[i, s] > 0 else a["g"]["cover"]
            why = "Held for its maximum time" if self.pout[i, s] == 2 else \
                "Exit rule: " + " or ".join(st.say_cond(x) for x in rule if F.cond(x, t - 1, t)[0, s])
            self._close(i, s, o[s], ts, why + f" (after {held:.0f}h)")
        self.pout[:] = 0
        ent = np.argwhere(self.pin != 0)
        for i, s in ent:
            if self.qty[i, s] == 0 and np.isfinite(o[s]) and np.isfinite(atr_prev[s]) and atr_prev[s] > 0:
                side = int(self.pin[i, s])
                self._open(i, s, side, o[s], ts, atr_prev[s])
                if self.qty[i, s]:
                    g = self.agents[self.seat[i]]["g"]
                    self.why[(int(i), int(s))] = self._reason(g["long"] if side > 0 else g["short"], F, t - 1, s)
        self.pin[:] = 0
        # 2. stops inside the bar; a gap through the stop fills at the open
        lg, sh = self.qty > 0, self.qty < 0
        for i, s in np.argwhere((lg & (l <= self.stop)) | (sh & (h >= self.stop))):
            if lg[i, s]:
                px = min(o[s], self.stop[i, s])
                kind = "Trailing stop" if self.stop[i, s] > self.epx[i, s] else "Stop loss"
            else:
                px = max(o[s], self.stop[i, s])
                kind = "Trailing stop" if self.stop[i, s] < self.epx[i, s] else "Stop loss"
            self._close(i, s, px, ts, kind)
        # 3. mark to market, eliminate
        sh = self.qty < 0
        if sh.any():
            self.cash += (self.qty * c * sh).sum(1) * self.R["borrow"] / 8760
        eq = self.cash + self.qty @ c
        self.nav *= eq / np.where(self.eq > 0, self.eq, 1)
        self.eq = eq
        np.maximum(self.peak, self.nav, out=self.peak)
        out = 1 - self.nav / np.where(self.peak > 0, self.peak, 1)
        for i in np.flatnonzero(out > 0.02):
            aid = self.seat[i]
            if aid and out[i] > self.agents[aid]["mdd"]:
                self.agents[aid]["mdd"] = round(float(out[i]), 4)
        if not self.static:
            for i in np.flatnonzero(out >= self.R["eliminate_at"]):
                if self.seat[i]:
                    self._flatten(i, c, ts, "Eliminated: pot liquidated")
                    self._kill(i, ts, "eliminated", f"Fell {100 * (1 - self.nav[i] / self.peak[i]):.0f}% from its peak, "
                                                    f"out with £{self.eq[i]:,.0f}")
            for i in np.flatnonzero(out > 0.02):         # the desk's own, tighter limit
                w = self._wall(i)
                if w and out[i] >= w["halt"]:
                    self._flatten(i, c, ts, "Risk wall: drawdown limit")
                    self._kill(i, ts, "eliminated", f"Risk wall: hit its {w['halt'] * 100:.0f}% drawdown limit, "
                                                    f"out with £{self.eq[i]:,.0f}")

    def _wall(self, i):
        """Hard limits written into the genome. Plain numbers: nothing can talk past them."""
        return self.agents[self.seat[i]]["g"].get("wall") if self.seat[i] else None

    def _block(self, ts, i, s, why):
        who = self.seat[i]
        if self.phase == "live" and not any(b[1] == who and b[2] == s and b[0] // 86400 == ts // 86400 for b in self.blocked):
            self.blocked.append([int(ts), who, s, why])      # the same refusal is noted once a day
            del self.blocked[:-300]

    def _decide(self, F, t, ts, h, l, rankp):
        atr = F.atr[t]
        # 4. trailing stops, then decisions for the next open
        pos = self.qty != 0
        if pos.any() and self.trail.any():
            lg, sh, tr = self.qty > 0, self.qty < 0, self.trail[:, None]
            self.best = np.where(lg, np.fmax(self.best, h), np.where(sh, np.fmin(self.best, l), self.best))
            step = tr * np.nan_to_num(atr)
            self.stop = np.where(lg & (tr > 0), np.maximum(self.stop, self.best - step), self.stop)
            self.stop = np.where(sh & (tr > 0), np.minimum(self.stop, self.best + step), self.stop)
        L, X, Sh, C = self.sig[:, t - self._sig_from]
        over = pos & (self.hold[:, None] > 0) & ((ts + HOUR - self.ets) / HOUR >= self.hold[:, None])
        rule = ((self.qty > 0) & X) | ((self.qty < 0) & C)
        self.pout = np.where(rule, 1.0, np.where(over, 2.0, 0.0))
        want = np.where(pos, 0, np.where(L & ~X, 1, np.where(Sh & ~C, -1, 0)))
        room = self.maxpos - (pos & (self.pout == 0)).sum(1)
        cnt = (want != 0).sum(1)
        rk = np.nan_to_num(rankp[t], nan=0.5)
        for i in np.flatnonzero(cnt > np.maximum(room, 0)):
            idx = np.flatnonzero(want[i])
            keep = idx[np.argsort(-rk[idx] * self.prio[i] * want[i, idx], kind="stable")][: max(room[i], 0)]
            m = np.zeros(S, bool)
            m[keep] = True
            if self._wall(i):
                for s in np.flatnonzero((want[i] != 0) & ~m):
                    self._block(ts + HOUR, i, int(s), f"Already at its limit of {self.maxpos[i]} positions")
            want[i] = np.where(m, want[i], 0)
        for i in np.flatnonzero(self.nav <= self.day0 * 0.98):
            w = self._wall(i)
            if w and want[i].any() and self.nav[i] <= self.day0[i] * (1 - w["day"]):
                self._block(ts + HOUR, i, None, f"Down {100 * (1 - self.nav[i] / self.day0[i]):.1f}% today: no new trades until midnight UTC")
                want[i] = 0
        self.pin = want.astype(float)

    # ------------------------------------------------------------ evolution

    def _sync(self):
        for i, aid in enumerate(self.seat):
            if aid:
                a = self.agents[aid]
                a["nav"], a["eq"] = float(self.nav[i]), float(self.eq[i])

    def group_navs(self):
        """Fund, coin flippers and the field, marked to the latest close."""
        gain = lambda a: self.agents[a]["nav"] / self._wk0[a] - 1 if a in self._wk0 else 0.0
        avg = lambda ids: float(np.mean([gain(a) for a in ids])) if ids else 0.0
        coin = [a for a in self._wk0 if self.agents[a]["team"] == "coin"]
        rest = [a for a in self._wk0 if self.agents[a]["team"] != "coin"]
        return (self.fund["nav"] * (1 + sum(gain(m) for m in self.fund["members"]) / self.R["fund_size"]),
                self.coin["nav"] * (1 + avg(coin)), self.field["nav"] * (1 + avg(rest)))

    def _brief(self, now):
        """The morning report, 07:00 UTC: what happened in the last 24 hours."""
        t0 = max(now - 86400, self.live_from)
        shut = [t for t in self.tape if t[7] >= t0]
        shut = [t for t in shut if not t[9].startswith("Replay ended")]
        opened = sum(t[4] >= t0 for t in shut) + int(((self.qty != 0) & (self.ets >= t0)).sum())
        old = [r for r in self.live_curve if r[0] <= t0]
        a, b = old[-1] if old else self.live_curve[0], self.live_curve[-1]
        by = sorted(shut, key=lambda t: t[10])
        new = [e for e in self.events if e[0] >= t0]
        desk = [x for x in self.living() if x["team"] == "desk"]
        self.briefs.append({
            "ts": int(now), "from": int(t0), "opened": opened, "closed": len(shut), "won": sum(t[10] > 0 for t in shut),
            "pnl": round(sum(t[10] for t in shut), 2), "best": by[-1] if by and by[-1][10] > 0 else None,
            "worst": by[0] if by and by[0][10] < 0 else None,
            "move": {k: round(b[j] / a[j] - 1, 5) for j, k in enumerate(("fund", "coin", "field", "btc"), 1)},
            "desk": round(float(np.mean([x["nav"] for x in desk])) - 1, 5) if desk else None,
            "blocked": sum(x[0] >= t0 for x in self.blocked), "out": sum(e[1] == "eliminated" for e in new),
            "retired": sum(e[1] == "culled" for e in new), "born": sum(e[1] in ("born", "clone") for e in new)})
        del self.briefs[:-30]

    def _fund_picks(self, ranked):
        R = self.R
        return [a["id"] for sc, a in ranked if sc > R["fund_score"] and len(a["wk"]) >= R["fund_weeks"]][: R["fund_size"]]

    def _monday(self, ts, px):
        self._sync()
        seats = [a for a in self.seat if a]
        # an agent that died mid-week keeps its liquidated value for that week, then its slice sits in cash
        self.fund["nav"], self.coin["nav"], self.field["nav"] = self.group_navs()
        for bk in (self.fund, self.coin, self.field):
            bk["curve"].append([ts, round(bk["nav"], 5)])
        for a in seats:
            self.agents[a]["wk"].append(round(math.log(self.agents[a]["nav"] / self._wk0[a]), 6))
        self.weeks += 1
        for i, aid in enumerate(self.seat):      # decay watch: live results clearly below the card's own backtest
            a = self.agents[aid] if aid else None
            if a and a.get("card") and len(a["trades"]) >= 20:
                got, c = float(np.mean([t[11] for t in a["trades"]])), a["card"]
                if got < c["avg"] - 2 * c["sd"] / math.sqrt(len(a["trades"])):
                    self._flatten(i, px, ts, "Retired: strategy stopped working")
                    self._kill(i, ts, "culled", f"Decay watch: averaged {got * 100:+.1f}% a trade live against {c['avg'] * 100:+.1f}% in testing")
        if self.weeks % self.R["season_weeks"] == 0:
            self._season(ts, px)
        self._refill(ts)
        self._wk0 = {a: self.agents[a]["nav"] for a in self.seat if a}

    def _season(self, ts, px):
        prev = self.seasons[-1] if self.seasons else None
        if prev and prev.get("start"):         # did last season's order predict this season?
            nxt = {a: self.agents[a]["nav"] / v[1] - 1 for a, v in prev["start"].items()}
            comp = [a for a in nxt if self.agents[a]["team"] != "coin"]
            coin = [nxt[a] for a in nxt if self.agents[a]["team"] == "coin"]
            sc = [(prev["start"][a][0], nxt[a]) for a in comp if prev["start"][a][0] is not None]
            if len(sc) >= 12:
                x, y = np.array(sc).T
                rk = lambda v: v.argsort().argsort().astype(float)
                prev["persist"] = round(float(np.corrcoef(rk(x), rk(y))[0, 1]), 4)
                q = max(3, len(sc) // 4)
                order = np.argsort(-x)
                prev["top"], prev["bottom"] = float(y[order[:q]].mean()), float(y[order[-q:]].mean())
            prev["fund_next"] = float(sum(nxt[a] for a in prev["fund"]) / self.R["fund_size"])
            prev["coin_next"] = float(np.mean(coin)) if coin else 0.0
            del prev["start"]
        rows = [(score(a), a) for a in self.living()]
        ranked = sorted([x for x in rows if x[0] is not None], key=lambda x: -x[0])
        num = len(self.seasons) + 1
        medals = []
        for k, (sc, a) in enumerate(ranked[:3]):
            if sc <= 0:
                break
            i = self.seat.index(a["id"])
            amt = self.R["prizes"][k]
            self.cash[i] += amt               # prize money grows the pot, never the score
            self.eq[i] += amt
            a["eq"] += amt
            a["prizes"] += amt
            a["medals"] += 1
            self.totals["prizes"] += amt
            medals.append(a["id"])
            self._event(ts, "prize", a["id"], f"Season {num}: {['1st', '2nd', '3rd'][k]} place, £{amt:,.0f} added to its pot")
        picks = self._fund_picks(ranked)
        self.fund["members"] = picks
        teams = {}
        for t in st.TEAMS:
            m = [self.agents[a] for a in self.seat if a and self.agents[a]["team"] == t]
            teams[t] = [len(m), round(float(np.mean([a["nav"] for a in m])) if m else 1.0, 4)]
        losers = [a for sc, a in reversed(ranked) if sc < 0 and len(a["wk"]) >= 4][: self.R["cull"]]
        idle = [a for a in self.living() if len(a["wk"]) >= self.R["idle_weeks"] and trades_ever(a) < len(a["wk"]) / 10]
        cut = {a["id"] for a in losers + idle}
        start = {a["id"]: [score(a), a["nav"]] for a in self.living(True) if a["id"] not in cut}
        for a in losers + [a for a in idle if a not in losers]:
            i = self.seat.index(a["id"])
            self._flatten(i, px, ts, "Retired at season end")
            self._kill(i, ts, "culled", f"Season {num}: " + ("retired for hardly ever trading" if a in idle else
                                                            "finished near the bottom of the league"))
        self.seasons.append({"n": num, "ts": ts, "medals": medals, "fund": picks, "teams": teams, "start": start,
                             "phase": self.phase})

    def go_live(self, ts, px, desk=()):
        """History ends, live begins: same agents, same brains, every pot back to £10,000.
        `desk`: rule cards that survived testing; the Trading Desk opens with the first of them."""
        self._sync()
        for i, aid in enumerate(self.seat):
            if not aid:
                continue
            self._flatten(i, px, ts, "Replay ended: pots reset for live trading")
            a = self.agents[aid]
            a["replay"] = {"nav": round(float(self.nav[i]), 4), "n": a["n"], "wins": a["wins"], "mdd": a["mdd"],
                           "score": score(a), "curve": a["curve"], "medals": a["medals"], "prizes": a["prizes"], "trades": a["trades"][-15:]}
            a.update(n=0, wins=0, gp=0.0, gl=0.0, fees=0.0, pnl=0.0, curve=[], trades=[], mdd=0.0, prizes=0.0, medals=0, step=1)
            self.cash[i] = self.eq[i] = self.R["pot"]
            self.nav[i] = self.peak[i] = 1.0
            self._wk0[aid] = 1.0
        self.pin[:] = 0
        self.pout[:] = 0
        self.phase = "live"
        self.replay_totals, self.totals = self.totals, {k: type(v)(0) for k, v in self.totals.items()}
        self.replay_assets, self.by_asset = self.by_asset, {k: [0, 0, 0.0] for k in NAMES}
        self.live_from = int(ts)
        self.replay_curves = {k: getattr(self, k)["curve"] for k in ("fund", "coin", "field")}
        if self.seasons and "start" in self.seasons[-1]:
            del self.seasons[-1]["start"]
        ranked = sorted([(score(a) or -9, a) for a in self.living()], key=lambda x: -x[0])
        self.fund = {"members": self._fund_picks(ranked), "nav": 1.0, "curve": []}
        self.coin = {"nav": 1.0, "curve": []}
        self.field = {"nav": 1.0, "curve": []}
        self._event(ts, "live", None, "Live trading opened. Every pot reset to £10,000")
        self.desk = copy.deepcopy(list(desk))
        extra = min(self.R.setdefault("desk_seats", RULES["desk_seats"]), len(self.desk))
        if extra:
            n = len(self.seat)
            for k, sh in self.ARR.items():
                setattr(self, k, np.concatenate([getattr(self, k), np.zeros((extra, *sh))]))
            self.seat += [None] * extra
            for i in range(n, n + extra):
                self._seat_desk(i, ts)
        self._sync()

    def fork(self):
        """A cheap copy to play the hour in progress on, leaving the real record untouched."""
        B = Arena.__new__(Arena)
        B.__dict__.update(self.__dict__)
        for k in self.ARR:
            setattr(B, k, getattr(self, k).copy())
        for k in ("why", "agents", "_wk0"):
            setattr(B, k, dict(getattr(self, k)))
        for aid in self.seat:
            if aid:
                a = self.agents[aid]
                B.agents[aid] = {**a, "trades": list(a["trades"]), "curve": list(a["curve"]), "wk": list(a["wk"])}
        for k in ("seat", "events", "tape", "live_curve", "seasons", "totals", "by_asset", "fund", "coin", "field", "queue", "desk",
                  "blocked", "briefs", "rng"):
            setattr(B, k, copy.deepcopy(getattr(self, k)) if k in ("rng", "by_asset", "fund", "coin", "field", "desk", "seasons")
                    else copy.copy(getattr(self, k)))
        B.sig = None
        return B

    def peek(self, F, o, h, l, c):
        """This arena as it stands partway through the next hour, given that hour's bar so far.
        Uses the very same fills and stops as the real thing, so nothing shown is guesswork."""
        B, ts = self.fork(), self.last_ts + HOUR
        if hour_of_week(ts) == 0:
            B._monday(ts, o)
        B._trade(F, len(F.mk), ts, o, h, l, c)
        B._sync()
        return B

    # ---------------------------------------------------------- persistence

    PLAIN = ["seat", "next_id", "weeks", "last_ts", "events", "tape", "totals", "by_asset", "seasons", "fund",
             "coin", "field", "phase", "queue", "R", "static", "live_curve", "desk", "blocked", "briefs"]

    def dump(self, dead_keep=400):
        """JSON-safe snapshot. Old eliminated agents are thinned to their summary."""
        self._sync()
        dead = sorted((a for a in self.agents.values() if a["died"]), key=lambda a: -a["died"])
        keep = {a["id"] for a in dead[:dead_keep]}
        ag = {}
        for a in self.agents.values():
            if a["died"] and a["id"] not in keep:
                a = {**a, "trades": [], "curve": a["curve"][::7], "wk": []}
            ag[str(a["id"])] = a
        d = {k: getattr(self, k) for k in self.PLAIN}
        d.update(agents=ag, arrays={k: getattr(self, k).tolist() for k in self.ARR},
                 why=[[i, s, w] for (i, s), w in self.why.items()], wk0=list(self._wk0.items()),
                 rng=self.rng.bit_generator.state, live_from=getattr(self, "live_from", None),
                 replay_totals=getattr(self, "replay_totals", None), replay_assets=getattr(self, "replay_assets", None),
                 replay_curves=getattr(self, "replay_curves", None))
        return d

    @classmethod
    def load(cls, d):
        self = cls.__new__(cls)
        for k in cls.PLAIN:
            setattr(self, k, d[k] if k in d else [])        # states saved before the desk existed
        self.agents = {int(k): v for k, v in d["agents"].items()}
        for k in cls.ARR:
            setattr(self, k, np.array(d["arrays"].get(k, d["arrays"]["nav"]), dtype=float))
        self.why = {(i, s): w for i, s, w in d["why"]}
        self._wk0 = {int(a): v for a, v in d["wk0"]}
        self.rng = np.random.default_rng()
        self.rng.bit_generator.state = d["rng"]
        for k in ("live_from", "replay_totals", "replay_assets", "replay_curves"):
            setattr(self, k, d[k])
        for se in self.seasons:
            if "start" in se:
                se["start"] = {int(k): v for k, v in se["start"].items()}
        self.sig = None
        return self

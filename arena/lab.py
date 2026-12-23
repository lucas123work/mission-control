"""Claude Lab: at the end of each live season, Claude reads the league table and
writes new strategies in the arena's rule language. It never writes code, never
places a trade, and its ideas start with the same £10,000 as everyone else.

Runs only when an Anthropic credential is present (ANTHROPIC_API_KEY). Without
one the Claude Lab team still competes, using its existing strategies.
"""
import json
import os
import time

from . import strategies as st
from .engine import score

MODEL = "claude-opus-5-6"
IDEAS = 4

_COND = {"type": "object", "additionalProperties": False, "required": ["feature", "n", "m", "op", "x"],
         "properties": {"feature": {"type": "string", "enum": [f for f in st.FEATURES if f != "coin"]},
                        "n": {"type": "integer", "enum": st.GRID}, "m": {"type": "integer", "enum": [0] + st.GRID},
                        "op": {"type": "string", "enum": [">", "<"]}, "x": {"type": "number"}}}
_LIST = {"type": "array", "items": _COND}
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["strategies"], "properties": {"strategies": {
    "type": "array", "items": {
        "type": "object", "additionalProperties": False,
        "required": ["name", "idea", "long", "exit", "short", "cover", "pool", "max_pos", "risk", "stop", "trail", "hold", "prio"],
        "properties": {"name": {"type": "string"}, "idea": {"type": "string"}, "long": _LIST, "exit": _LIST, "short": _LIST,
                       "cover": _LIST, "pool": {"type": "string", "enum": list(st.POOLS)}, "max_pos": {"type": "integer"},
                       "risk": {"type": "number"}, "stop": {"type": "number"}, "trail": {"type": "number"},
                       "hold": {"type": "integer"}, "prio": {"type": "integer", "enum": [1, -1]}}}}}}


def available():
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def brief(arena):
    """What Claude is told: the rules, what is winning, and what has died."""
    rows = sorted(((score(a) or -9, a) for a in arena.living()), key=lambda x: -x[0])
    line = lambda sc, a: (f"- {a['name']} ({st.TEAMS[a['team']][0]}) score {sc:.2f}, {100 * (a['nav'] - 1):+.1f}%, "
                          f"worst fall {100 * a['mdd']:.0f}%, {a['n']} trades: {st.describe(a['g'])}")
    dead = sorted((a for a in arena.agents.values() if a["cause"] == "eliminated"), key=lambda a: -a["died"])[:8]
    feats = "\n".join(f"- {f}: {d[0]}, sensible range {d[1]} to {d[2]}" for f, d in st.FEATURES.items() if f != "coin")
    return f"""Write {IDEAS} new trading strategies for a simulated tournament on real hourly prices.

Markets: 11 large cryptocurrencies, gold, EUR/USD and 12 tokenised US shares, all quoted in dollars around the clock.
Costs per side: 0.10% fee plus 0.03% to 0.15% slippage. Costs have killed most strategies here, so trade rarely.
An agent falling 25% below its own peak is eliminated. Score is weekly mean return over weekly noise, times the square root of weeks alive.

A position opens when ALL its entry conditions are true and closes when ANY exit condition is true, or at its stop.
"long"/"exit" are for buying, "short"/"cover" for shorting; leave a pair empty if unused. n and m are hours; m is only for "cross" (n < m), otherwise 0.
risk is the fraction of the pot lost if the stop is hit (0.004 to 0.03). stop and trail are multiples of the 48-hour average hourly range (1.5 to 14; trail 0 means none). hold is a maximum in hours (0 means none). prio 1 prefers the strongest assets, -1 the weakest.

Features:
{feats}

Leading now:
{chr(10).join(line(*x) for x in rows[:8])}

Trailing now:
{chr(10).join(line(*x) for x in rows[-4:])}

Recently eliminated:
{chr(10).join(f"- {a['name']}: {st.describe(a['g'])}" for a in dead) or "- none"}

Make the {IDEAS} ideas different from each other and from the leaders, each with a real economic reason to work. Give each a short plain name and explain the idea in one sentence a non-trader can follow."""


def ask(arena, client=None, force=False):
    """Queue Claude's new strategies. Returns how many were accepted. Never raises."""
    note = lambda msg: arena._event(int(time.time()), "lab", None, msg)
    if client is None:
        if not available():
            return 0
        import anthropic
        client = anthropic.Anthropic()
    try:
        r = client.beta.messages.create(
            model=MODEL, max_tokens=16000, betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            output_config={"effort": "high", "format": {"type": "json_schema", "schema": SCHEMA}},
            messages=[{"role": "user", "content": brief(arena)}])
        if r.stop_reason != "end_turn":
            raise RuntimeError(f"no usable answer ({r.stop_reason})")
        ideas = json.loads(next(b.text for b in reversed(r.content) if b.type == "text"))["strategies"]
    except Exception as e:
        note(f"Claude Lab could not answer: {str(e)[:120]}")
        return 0
    ok = 0
    for s in ideas[:IDEAS]:
        try:
            g = {k: [[c["feature"], c["n"], c["m"], c["op"], c["x"]] for c in s[k]] for k in ("long", "exit", "short", "cover")}
            g = st.validate({**{k: s[k] for k in ("pool", "max_pos", "risk", "stop", "trail", "hold", "prio")}, **g})
        except (ValueError, KeyError, TypeError) as e:
            note(f"Rejected a malformed idea from Claude: {str(e)[:80]}")
            continue
        arena.queue.append({"name": str(s["name"])[:40], "idea": str(s["idea"])[:240], "genome": g})
        ok += 1
    note(f"Claude wrote {ok} new strategies; they take the next empty seats")
    return ok

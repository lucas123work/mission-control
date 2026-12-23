"""The /arena pages, mounted inside Mission Control by app.py."""
import gzip
import json
import os
import time

from flask import Blueprint, Response, send_from_directory

from . import live, view

arena_bp = Blueprint("arena", __name__, url_prefix="/arena")
HERE = os.path.dirname(os.path.abspath(__file__))
_cache = {}


def _json(obj):
    body = gzip.compress(json.dumps(obj, separators=(",", ":")).encode(), 5)
    return Response(body, mimetype="application/json", headers={"Content-Encoding": "gzip", "Cache-Control": "no-store"})


@arena_bp.route("/")
def page():
    with open(os.path.join(HERE, "page.html"), encoding="utf-8") as f:
        return Response(f.read(), mimetype="text/html")


@arena_bp.route("/team/")
@arena_bp.route("/team/<name>")
def team(name="index.html"):
    """The live trading team: runs in the browser on Binance's public prices."""
    if name not in ("index.html", "engine.js", "seeds.js", "feed.js", "charts.js", "solo.js", "notebook.js", "rush.js", "rushview.js"):
        return Response(status=404)
    return send_from_directory(os.path.join(HERE, "team"), name, max_age=0)


@arena_bp.route("/data.json")
def data_json():
    A, status, r = live.now()
    return _json(view.build(A, status, F=r.F if r else None, seen=r.seen if r else None))


@arena_bp.route("/prices.json")
def prices_json():
    """Never waits for a download: "pending" tells the page to ask again shortly."""
    live.current()
    r = live._runner
    pending = bool(r) and r.follow_prices()
    return _json({**view.prices(r.market if r else None), "pending": pending})


@arena_bp.route("/live.json")
def live_json():
    """Pots at the latest traded price. Shared by all viewers, refreshed at most every 5 seconds."""
    if time.time() - _cache.get("at", 0) > 5:
        live.current()
        r = live._runner
        if not r or r.arena is None:
            return Response(status=503)
        try:
            q = r.quote()
        except Exception as e:
            return Response(json.dumps({"error": str(e)[:200]}), status=503, mimetype="application/json")
        _cache.update(at=time.time(), q={**q, "last": r.arena.last_ts + 3600, "status": r.status})
    return _json(_cache["q"])


def run_hourly():
    live.start()

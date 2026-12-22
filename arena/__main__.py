"""python -m arena  ->  run just the arena at http://localhost:5051/arena/"""
from flask import Flask, redirect

from .web import arena_bp, run_hourly

app = Flask(__name__)
app.register_blueprint(arena_bp)
app.add_url_rule("/", "root", lambda: redirect("/arena/"))
run_hourly()
if __name__ == "__main__":
    app.run(port=5051, threaded=True)

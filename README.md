# Mission Control

This is the hub: one page that shows every desk/agent in the plan, its real
status, what it last did, and the actual money earned vs. spent so far. It
runs entirely on your machine — nothing is sent anywhere.

It intentionally starts **empty and honest**. Every desk shows
`not_started` or `built, not wired` until you or a script says otherwise.
There is no fake "running 24/7" ticker — that's the exact overselling this
project explicitly rejected.

## Run it

```bash
cd mission_control
pip install -r requirements.txt
python app.py
```

Open **http://localhost:5050**

## What's in here

- `state.json` — the single source of truth. One JSON file, human-readable,
  safe to open and edit directly if you ever want to.
- `office_state.py` — the only file any future agent script needs to import.
  Three calls cover everything:

  ```python
  from office_state import get_room, set_output, update_finance

  # before doing anything that publishes or spends money:
  if get_room("printify_desk")["status"] == "approved":
      ...

  # after doing work:
  set_output("printify_desk", "Drafted 3 tee designs, waiting on your review",
             status="awaiting_review")

  # when a real sale happens:
  update_finance(earned_delta=12.50, note="Etsy: history t-shirt sale")
  ```

- `app.py` — the Flask server. Renders the page, handles the "Approve",
  "Save note", and "Log" (finance) buttons.
- `templates/index.html` + `static/style.css` — the page itself.

## The eight desks already on the board

These come straight from the handoff, not from the "runs businesses while I
sleep" screenshots — those were about someone else's agents and don't reflect
what's actually built here.

| Desk | Desk group | Real status |
|---|---|---|
| Idea Room | YouTube | code exists, not wired to this hub yet |
| Writers' Room | YouTube | code exists, not wired to this hub yet |
| Voice Booth | YouTube | not started |
| Art Department | YouTube | not started |
| eBay Flip Finder | Reselling | not started |
| Printify Desk | Merch | not started |
| Shopify Sync | Merch | not started |
| TikTok Ads | Marketing | not started (blocked on API approval, not code) |

## Adding a new desk later

Add an entry under `"agents"` in `state.json` with `label`, `desk`, `job`,
`status`, `last_output`, `notes` — then it shows up on the board automatically.
No other code changes needed.

## Human-review gate

Any desk whose status is `awaiting_review` gets an **Approve to publish**
button on its card, and nothing moves past that without you clicking it.
This isn't just a UI nicety — it's the thing standing between this project
and YouTube's 2026 policy that terminates channels for templated,
no-visible-human-direction content. Keep this gate in every future script,
even once Printify/Shopify/TikTok pieces are wired in.

## Live trading team (`/arena/team/`)

Simulated trading on real prices for 24 markets: 8 coins, 6 meme coins and 10
US stocks (as contracts that follow the share price day and night). It runs in
the browser. No real money, no keys and no server. Everyone starts with a clean pot the first time the page is
opened, and only trades from then on. When it is opened again, trading carries on
from where it stopped, through the prices since then. Prices come from
Binance, or from the Crypto.com connector when the page is opened in Claude.

- **Team.** 40 traders with £10,000 each, deciding every five minutes. Fall 10%
  from your best and you are out; the best are cloned and win prizes. Four only
  flip coins, as a check on luck. Results are also shown in 2, 6 and 24 hour blocks.
  In 120 days of real prices none of 689 active rules made money after fees both
  when chosen and afterwards.
- **Rush.** Sixteen fast day traders on eight meme coins and live 1-minute candles:
  four styles, each with a pot of £10,000 bet at 1x, 5x, 10x and 25x. They buy at
  the live offer, sell at the live bid, and are wiped out when a loss eats the pot
  (another £10,000 is then paid in and counted). Rush trades while the page is open,
  fills in up to about 50 minutes away, and otherwise just finishes its open bets.
  In 983 replayed two-hour sittings, 23% of the 25x traders made over £1,000 and
  48% lost over £1,000. Coin flips did the same, and none of 162 rules tried made money.
- **Solo.** One trader, one £10,000 pot, never topped up or reset. Its pot holds a
  blend of 24 slow hourly rules, weighted by how each has done on paper. Eight more
  ideas trade on paper only, and get money after 80 trades if clearly better than
  the weakest rule. After fees it made about +22% in a replay of 2022 to 2024
  (Bitcoin: +155%) and about -2% over the seven months to December 2026 (Bitcoin:
  -42%), with only 11% to 16% of the pot invested on average. Swapping rules made almost no difference compared with leaving them alone,
  and the older years flatter it: its markets and rules were picked with later
  prices in view.

```
node arena/team/train.js fetch 120      # real 5-minute candles, kept in arena/cache
node arena/team/train.js family trend   # and breakout, dip, momentum, squeeze, rotate, coin
node arena/team/train.js report         # writes seeds.js
node arena/team/train.js hours          # two years of hourly candles; "hours old" for 2022 to 2024
node arena/team/train.js slow momentum  # and trend, breakout, coin
node arena/team/train.js trial old      # what Solo would have made; also "recent"
node arena/team/train.js study          # writes notebook.js, the rules and grades Solo starts from
python3 arena/team/rush_fetch.py         # 1-minute futures candles for the Rush study
node arena/team/rushstudy.js sittings    # then "table" for the figures on the Rush page, or "long"
node tests/test_team.js                 # or add "team", "solo" or "rush" for one part
```

## The Trading Arena (`/arena/`)

80 simulated trading agents in 8 teams compete on **real hourly prices**: 11
cryptocurrencies, gold, EUR/USD and 12 US shares (as exchange-listed tokens).
Each starts with a **pretend £10,000**. There are no exchange keys and no code
that can place an order.

```bash
python -m arena          # just the arena, at http://localhost:5051/arena/
python app.py            # the whole hub; the arena is linked from the top bar
```

**Rules.** Fall 25% below your own peak and you are eliminated. Every Monday,
empty seats go mostly to slightly changed clones of the leaders. Every 4 weeks
the top three win £1,000, £500 and £250 of extra trading capital and breed
first, while the weakest losers and anyone who hardly trades retire. Prize money
never counts as performance. A team of coin flippers plays by the same rules, as
the control group.

**What the research found** (12 tournaments, Jan 2022 to Dec 2026, after costs):
no proven edge. None of the 12 Champions Funds made money in 2025-26, the period
kept out of tuning, and winning one season did not predict winning the next.
The Research tab has the full results.

Two rules (retiring idle agents, and at most 8 living relatives per family) were
added after a first run showed agents surviving by never trading. The whole
study was then rerun; the conclusion did not change.

**The Trading Desk.** A ninth team that opens with live trading. 264 exact rules
(trend, mean reversion, breakout, momentum) were tested on 2022-26 with a 0.10%
fee and at least 0.10% slippage per side. Finalists were chosen on the first 70%
of history, then faced four gates: profit on the unseen last 30%, profit after
costs, a t-score above 3 over 100+ trades, and a deflated Sharpe ratio above
0.95. A separate check rebuilds every fill and profit from raw prices and
replays with the future hidden. **None passed all four.** Those that passed the
first two, over 100+ trades, trade on trial with one seat per distinct idea. They
sit behind a risk wall in plain code: 0.5% of the pot at risk per trade, 3
positions at most, no new trades after losing 2% in a day, and out for good at
1.5x their worst fall in testing. The desk also retires strategies whose live
results fall clearly below their tests, and writes a brief at 07:00 UTC.

The last 30% is unseen by the ranking, not by the author: the earlier arena
research had already covered those years. Only live results are a clean test.
Funding rates, order-book depth and news are not used; the free feed has no
history for them.

**Running it live.** Agents decide once an hour, when each bar closes, and fill at
the new hour's opening price. Stops are watched all hour, so the Live floor shows
entries and stop-outs within seconds. If the
server sleeps, it plays every missed hour in order when it wakes up. State is
kept in `arena/live_state.json.gz` and, when `SUPABASE_URL`/`SUPABASE_KEY` are
set, in row 2 of the existing `hub_state` table (the hub uses row 1).

| Setting | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | At each live season end (every 4 weeks), Claude Lab asks Claude for 4 new strategies. Billed to your key, one request per season. Without it, the team keeps its existing strategies. |
| `ARENA=off` | Do not run the arena. |
| `ARENA_STATE` | Where to keep the state file. |

| File | Job |
|---|---|
| `arena/data.py` | Price history and the live feed |
| `arena/strategies.py` | Strategy language, teams, mutation |
| `arena/engine.py` | Broker, eliminations, clones, prizes |
| `arena/live.py`, `lab.py` | Hourly live runner, Claude Lab |
| `arena/study.py`, `report.py` | The research runs |
| `arena/desk.py` | Rule cards, the four gates, the independent check |
| `arena/web.py`, `view.py`, `page.html` | The dashboard |

To repeat the desk's tests: `python -m arena.desk run K` for K = 0 to 3, then
`check K` for K = 0 to 3, then `python -m arena.desk report`.

To repeat the research: `python -m arena.data`, then `python -m arena.study
textbook`, `python -m arena.study seed 1 2 ... 12` and `python -m arena.study
report`. Tests: `pytest tests`.

This is an experiment, not financial advice.

## Behind the scenes jobs

`hub/` holds the small scripts the scheduled jobs use. No keys or personal data
belong in this repository: working files go in `.hub/`, which git ignores.

- `hub/pulse.py`: refreshes the trading and channel numbers.
- `hub/backup.py`: packs the dashboard's saved rows into one file it can restore. It refuses to save a copy that looks cut short.
- `hub/council.py`: asks a second AI about public channel work. It refuses prompts that look personal.

`python -m pytest hub/tests tests` runs the checks. GitHub runs them on every push.

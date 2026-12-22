#!/usr/bin/env python3
"""Market refresh for the Bloomburger Terminal.

Rewrites the "auto" block of _data/macro.json. The "manual" block (repo, CPI,
WPI, GDP, G-sec, Fed, REER) is never touched: Harsh fills those in by hand.

  FRED  -> USD/INR (DEXINUS), Brent (DCOILBRENTEU), US 10Y (DGS10); needs FRED_API_KEY
  Yahoo -> NIFTY 50, SENSEX, gold; and the three above when FRED has nothing newer

Rules this file keeps:
  * Only finished sessions count. The scheduled job often runs hours late, with
    the exchange open, and Yahoo then returns today's running price in the slot
    where the close will go. That bar is dropped, so "close" means close.
  * Every figure carries its own date. Sources publish at different speeds, and
    one shared date hid that.
  * A source that fails, or returns something absurd, changes nothing: the last
    good figure stays, with the date it really belongs to.
  * A yield moves in basis points, not per cent of itself.

Standard library only. Tests: python3 -m unittest discover -s tests
"""
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "_data", "macro.json")
UA = {"User-Agent": "Mozilla/5.0 (gze-market-bot)"}
MAX_DAILY_MOVE = 0.20  # a bigger one-day move than this is a bad reading, not news


def log(*args):
    print(*args, file=sys.stderr)


def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


# ── sources: each gives [(ISO date, value)], oldest first ─────────────
def parse_fred(data):
    out = []
    for o in data.get("observations", []):
        try:
            out.append((o["date"], float(o["value"])))
        except (KeyError, TypeError, ValueError):
            continue  # FRED writes "." for a holiday
    return sorted(out)


def parse_yahoo(data, now):
    """Daily closes, without the bar of a session that is still open at `now` (epoch seconds)."""
    res = data["chart"]["result"][0]
    offset = res["meta"].get("gmtoffset", 0)

    def local_day(ts):
        """The exchange's own calendar day, whatever machine this runs on. The two
        hours keep a midnight bar on its day when the clocks have since changed."""
        return dt.datetime.fromtimestamp(ts + offset + 7200, dt.timezone.utc).date().isoformat()

    bars = [(local_day(ts), close)
            for ts, close in zip(res["timestamp"], res["indicators"]["quote"][0]["close"])
            if close is not None]
    session = res["meta"].get("currentTradingPeriod", {}).get("regular", {})
    if session and now < session["end"]:
        open_day = local_day(session["start"])
        bars = [b for b in bars if b[0] < open_day]
    # the running bar can sit beside the day's own bar: keep one value per day
    return sorted(dict(bars).items())


def fred(series_id, key):
    if not key:
        return []
    query = urllib.parse.urlencode({"series_id": series_id, "api_key": key, "file_type": "json",
                                    "sort_order": "desc", "limit": 40})
    try:
        return parse_fred(get_json("https://api.stlouisfed.org/fred/series/observations?" + query))
    except Exception as e:  # noqa: BLE001 - any failure means "keep the old figure"
        log("FRED", series_id, "failed:", type(e).__name__)  # not the message: it can hold the key
        return []


def yahoo(symbol, now):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/" + urllib.parse.quote(symbol)
    try:
        return parse_yahoo(get_json(url + "?interval=1d&range=1mo"), now)
    except Exception as e:  # noqa: BLE001
        log("Yahoo", symbol, "failed:", e)
        return []


def newer(a, b):
    """Whichever series ends later; `a` on a tie. The two are never mixed."""
    if not a or not b:
        return a or b
    return b if b[-1][0] > a[-1][0] else a


# ── turning a series into a tile ──────────────────────────────────────
def signed(x, dec):
    return ("−" if x < 0 else "+") + f"{abs(x):,.{dec}f}"


def tile(series, show, is_yield=False):
    """The fields the page reads, or None when the series can't be trusted."""
    if len(series) < 2:
        return None
    (_, before), (day, value) = series[-2:]
    if before <= 0 or value <= 0 or abs(value / before - 1) > MAX_DAILY_MOVE:
        return None
    pct = round((value - before) / before * 100, 2)
    return {
        "v": show(value),
        "chg": pct,
        "chg_text": f"{signed((value - before) * 100, 0)} bps" if is_yield else f"{signed(pct, 2)}%",
        "date": day,
        "spark": [round(v, 3) for _, v in series[-8:]],
    }


TILES = {
    "nifty": (lambda v: f"{v:,.2f}", False),
    "sensex": (lambda v: f"{v:,.2f}", False),
    "usdinr": (lambda v: f"{v:,.2f}", False),
    "brent": (lambda v: f"${v:,.2f}", False),
    "gold": (lambda v: f"${v:,.0f}", False),
    "ust10y": (lambda v: f"{v:.2f}%", True),
}


def apply(macro, series):
    """Update macro["auto"] in place. Returns the keys that changed."""
    changed = []
    for key, (show, is_yield) in TILES.items():
        if key not in macro["auto"]:
            continue
        fresh = tile(series.get(key) or [], show, is_yield)
        have = macro["auto"][key]
        if fresh is None:
            log(key, "- nothing usable, keeping", have.get("v"), have.get("date", "(undated)"))
        elif fresh["date"] < have.get("date", ""):
            log(key, "- source is older than what we have, keeping", have["date"])
        elif any(have.get(k) != v for k, v in fresh.items()):
            have.update(fresh)
            changed.append(key)
    macro.pop("as_of", None)  # one date for six sources was the bug
    return changed


def main():
    now = dt.datetime.now(dt.timezone.utc).timestamp()
    key = os.environ.get("FRED_API_KEY", "").strip()
    series = {
        "nifty": yahoo("^NSEI", now),
        "sensex": yahoo("^BSESN", now),
        "gold": yahoo("GC=F", now),
        "usdinr": newer(fred("DEXINUS", key), yahoo("INR=X", now)),
        "brent": newer(fred("DCOILBRENTEU", key), yahoo("BZ=F", now)),
        "ust10y": newer(fred("DGS10", key), yahoo("^TNX", now)),
    }
    with open(DATA, encoding="utf-8") as f:
        macro = json.load(f)
    changed = apply(macro, series)
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(macro, f, indent=2, ensure_ascii=False)
        f.write("\n")
    for k, t in macro["auto"].items():
        print(f"{k:7} {t.get('v')!s:>12}  {t.get('chg_text', ''):>9}  {t.get('date', 'undated')}{'  *' if k in changed else ''}")
    if not any(series.values()):
        sys.exit("every source failed: nothing was updated")


if __name__ == "__main__":
    main()

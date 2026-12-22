"""python3 -m unittest discover -s tests"""
import copy
import datetime as dt
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import fetch_market_data as m  # noqa: E402

IST = 19800


def at(text):  # "2026-12-18 09:55" in UTC -> epoch seconds
    return int(dt.datetime.strptime(text, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc).timestamp())


def nse(bars, session_day):
    """A Yahoo reply for the NSE, whose session runs 03:45-10:00 UTC."""
    return {"chart": {"result": [{
        "meta": {"gmtoffset": IST, "currentTradingPeriod": {"regular": {
            "start": at(session_day + " 03:45"), "end": at(session_day + " 10:00")}}},
        "timestamp": [at(t) for t, _ in bars],
        "indicators": {"quote": [{"close": [c for _, c in bars]}]}}]}}


BARS = [("2026-12-16 03:45", 25900.0), ("2026-12-17 03:45", 25850.0)]


class Sessions(unittest.TestCase):
    def test_a_running_session_is_not_a_close(self):
        # what the job really met on 18 Dec 2026: 09:55 UTC, five minutes before the bell
        reply = nse(BARS + [("2026-12-18 09:54", 25804.1)], "2026-12-18")
        self.assertEqual(m.parse_yahoo(reply, at("2026-12-18 09:55"))[-1], ("2026-12-17", 25850.0))

    def test_a_finished_session_counts(self):
        reply = nse(BARS + [("2026-12-18 10:00", 25728.55)], "2026-12-18")
        self.assertEqual(m.parse_yahoo(reply, at("2026-12-18 10:15"))[-1], ("2026-12-18", 25728.55))

    def test_before_the_open_yesterday_stands(self):
        reply = nse(BARS, "2026-12-18")
        self.assertEqual(m.parse_yahoo(reply, at("2026-12-18 03:30"))[-1], ("2026-12-17", 25850.0))

    def test_days_follow_the_exchange_not_this_machine(self):
        # a London-midnight FX bar from summer time, read after the clocks went back
        reply = nse([("2026-10-22 23:00", 91.0), ("2026-10-26 00:00", 91.4)], "2026-10-27")
        reply["chart"]["result"][0]["meta"]["gmtoffset"] = 0
        self.assertEqual([d for d, _ in m.parse_yahoo(reply, at("2026-10-26 23:30"))], ["2026-10-23", "2026-10-26"])

    def test_gaps_are_skipped(self):
        reply = nse(BARS + [("2026-12-18 03:45", None)], "2026-12-21")
        self.assertEqual(len(m.parse_yahoo(reply, at("2026-12-20 12:00"))), 2)
        fred = {"observations": [{"date": "2026-12-18", "value": "."}, {"date": "2026-12-17", "value": "4.90"}]}
        self.assertEqual(m.parse_fred(fred), [("2026-12-17", 4.9)])


class Tiles(unittest.TestCase):
    def test_a_yield_moves_in_basis_points(self):
        t = m.tile([("2026-12-18", 4.90), ("2026-12-21", 4.99)], lambda v: f"{v:.2f}%", True)
        self.assertEqual((t["v"], t["chg_text"], t["date"]), ("4.99%", "+9 bps", "2026-12-21"))

    def test_a_price_moves_in_per_cent(self):
        t = m.tile([("a", 25728.55), ("b", 25562.55)], lambda v: f"{v:,.2f}")
        self.assertEqual((t["v"], t["chg_text"]), ("25,562.55", "−0.65%"))

    def test_nonsense_is_refused(self):
        for series in ([], [("a", 1.0)], [("a", 100.0), ("b", 0.0)], [("a", 100.0), ("b", 1000.0)]):
            self.assertIsNone(m.tile(series, str))

    def test_the_newer_source_wins_and_they_never_mix(self):
        fred, yahoo = [("2026-12-11", 90.1), ("2026-12-12", 90.2)], [("2026-12-18", 92.4), ("2026-12-21", 92.3)]
        self.assertIs(m.newer(fred, yahoo), yahoo)
        self.assertIs(m.newer(fred, []), fred)
        self.assertIs(m.newer(yahoo, [("2026-12-21", 1.0)]), yahoo)


class Apply(unittest.TestCase):
    def setUp(self):
        with open(m.DATA, encoding="utf-8") as f:
            self.macro = json.load(f)

    def test_a_dead_source_changes_nothing(self):
        before = copy.deepcopy(self.macro["auto"])
        self.assertEqual(m.apply(self.macro, {}), [])
        self.assertEqual(self.macro["auto"], before)

    def test_hand_entered_figures_are_never_touched(self):
        manual = copy.deepcopy(self.macro["manual"])
        changed = m.apply(self.macro, {"nifty": [("2030-01-01", 100.0), ("2030-01-02", 101.0)]})
        self.assertEqual(changed, ["nifty"])
        self.assertEqual(self.macro["auto"]["nifty"]["date"], "2030-01-02")
        self.assertEqual(self.macro["manual"], manual)

    def test_an_older_reading_never_replaces_a_newer_one(self):
        self.macro["auto"]["gold"].update(date="2030-01-05", v="$9")
        self.assertEqual(m.apply(self.macro, {"gold": [("2030-01-01", 5.0), ("2030-01-02", 5.1)]}), [])

    def test_hand_entered_figures_say_when_they_were_set_and_what_replaces_them(self):
        with open(os.path.join(ROOT, "_data", "ifs-calendar.yml"), encoding="utf-8") as f:
            calendar = f.read()
        for key, p in self.macro["manual"].items():
            dt.date.fromisoformat(p["updated"])
            self.assertTrue(p.get("max_age_days") or p["release"] in calendar, key)


if __name__ == "__main__":
    unittest.main()

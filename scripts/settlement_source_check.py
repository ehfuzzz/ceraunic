"""Settled Kalshi daily highs against the NWS climate report (CLI). Rules: .planning/settlement-source-check/PREREG.md.

    python3 -I scripts/settlement_source_check.py <raw folder> <out folder>

Downloads (keyless, public): Kalshi settled markets per series and the IEM CLI archive per station, saved under
<raw folder> as received. Writes <out folder>/results.json and RESULTS.md. Reads nothing else.
"""
import json
import sys
import time
import urllib.error
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path

SERIES = [("KXHIGHNY", "KNYC", "primary"), ("KXHIGHCHI", "KMDW", "secondary"), ("KXHIGHMIA", "KMIA", "secondary")]
FIRST, LAST, SPLIT = date(2026, 8, 1), date(2026, 11, 13), date(2026, 8, 17)
MONTHS = {m: i + 1 for i, m in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split())}
KALSHI = "https://api.elections.kalshi.com/trade-api/v2/markets"
KALSHI_HISTORICAL = "https://api.elections.kalshi.com/trade-api/v2/historical/markets"
IEM = "https://mesonet.agron.iastate.edu/json/cli.py"


def get_json(url, raw_path, tries=6):
    request = urllib.request.Request(url, headers={"User-Agent": "weather-insurance research (read-only)"})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                body = response.read()
            break
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == tries - 1:
                raise
            wait = float(error.headers.get("Retry-After") or 5 * (attempt + 1))
            print(f"429 from {url.split('?')[0]}, waiting {wait:g} s", file=sys.stderr)
            time.sleep(wait)
    raw_path.write_bytes(body)
    return json.loads(body)


def event_date(event_ticker):
    # KXHIGHNY-26AUG01 -> 2026-08-01
    code = event_ticker.rsplit("-", 1)[1]
    return date(2000 + int(code[:2]), MONTHS[code[2:5]], int(code[5:7]))


def pages(base, name, raw):
    markets, cursor, page = [], "", 0
    while True:
        url = base + (f"&cursor={cursor}" if cursor else "")
        data = get_json(url, raw / f"{name}-{page}.json")
        markets += data.get("markets", [])
        cursor, page = data.get("cursor") or "", page + 1
        if not cursor or not data.get("markets"):
            return markets
        time.sleep(1.5)


def kalshi_highs(series, raw):
    # Deviation 1 (PREREG.md): settled markets dated before about 2026-09-06 are only on the historical endpoint.
    markets = pages(f"{KALSHI}?series_ticker={series}&status=settled&limit=200", f"kalshi-{series}", raw)
    markets += pages(f"{KALSHI_HISTORICAL}?series_ticker={series}&limit=200", f"kalshi-hist-{series}", raw)
    by_event = defaultdict(set)
    for m in markets:
        value = m.get("expiration_value")
        if value in (None, ""):
            continue
        by_event[m["event_ticker"]].add(str(value))
    highs, flagged = {}, []
    for ticker, values in by_event.items():
        day = event_date(ticker)
        if not FIRST <= day <= LAST:
            continue
        if len(values) != 1:
            flagged.append({"date": day.isoformat(), "event": ticker, "values": sorted(values)})
            continue
        highs[day] = float(next(iter(values)))
    return highs, flagged


def cli_highs(station, raw):
    data = get_json(f"{IEM}?station={station}&year=2026", raw / f"cli-{station}-2026.json")
    highs = {}
    for row in data.get("results", []):
        try:
            highs[date.fromisoformat(row["valid"])] = float(row["high"])
        except (KeyError, TypeError, ValueError):
            continue
    return highs


def main(raw, out):
    raw.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    results = {"rules": ".planning/settlement-source-check/PREREG.md", "pulled": datetime.now(timezone.utc).isoformat(timespec="seconds"), "series": []}
    for series, station, role in SERIES:
        settled, flagged = kalshi_highs(series, raw)
        cli = cli_highs(station, raw)
        periods = {"before": {"days": 0, "differ": []}, "from": {"days": 0, "differ": []}}
        missing_cli = []
        for day in sorted(settled):
            if day not in cli:
                missing_cli.append(day.isoformat())
                continue
            period = periods["before" if day < SPLIT else "from"]
            period["days"] += 1
            if round(settled[day]) != round(cli[day]):
                period["differ"].append({"date": day.isoformat(), "kalshi": settled[day], "cli": cli[day], "gap": round(settled[day] - cli[day], 1)})
        for p in periods.values():
            p["share"] = round(len(p["differ"]) / p["days"], 4) if p["days"] else None
        results["series"].append({"series": series, "station": station, "role": role, "events_settled_in_range": len(settled), "flagged_events": flagged, "missing_cli": missing_cli, **periods})
    (out / "results.json").write_text(json.dumps(results, indent=1) + "\n")
    lines = ["# Settlement-source check: results", "", f"Pulled {results['pulled']}. Rules frozen before the pull: `{results['rules']}`.", "",
             "| Series | Role | Before 08-17: days, differ | From 08-17: days, differ (share) | Left out |", "|---|---|---|---|---|"]
    for s in results["series"]:
        b, f = s["before"], s["from"]
        share = f"{f['share']:.1%}" if f["share"] is not None else "-"
        lines.append(f"| {s['series']} ({s['station']}) | {s['role']} | {b['days']}, {len(b['differ'])} | {f['days']}, {len(f['differ'])} ({share}) | {len(s['missing_cli'])} no CLI, {len(s['flagged_events'])} flagged |")
    for s in results["series"]:
        rows = s["before"]["differ"] + s["from"]["differ"]
        if rows:
            lines += ["", f"Differing days, {s['series']}:", ""] + [f"- {r['date']}: Kalshi {r['kalshi']:g}, CLI {r['cli']:g} (gap {r['gap']:+g})" for r in rows]
    (out / "RESULTS.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))

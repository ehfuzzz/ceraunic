#!/opt/anaconda3/bin/python3
"""A13 data pull. Iowa Environmental Mesonet archive (CLI outcomes, MOS text guidance) plus GHCN-Daily early history from NCEI.
Rules from A13: one request at a time, at least 15 s apart, back off on any slow-down answer or empty body, compressed transfer,
every answer cached and never asked for twice, total under 200 MB transferred. Safe to relaunch: finished files are skipped.
Usage: a13_pull.py run            the whole pull, KNYC first, writes PULL-DONE when complete
       a13_pull.py one <url> <dest-relative-path>     one request through the same gate (for tests)
       a13_pull.py status
This file never parses an outcome value. It only saves bytes."""
import fcntl, gzip, json, os, subprocess, sys, time
ROOT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/a13"); RAW = f"{ROOT}/raw"; STATE = f"{ROOT}/pull_state.json"; LOCK = f"{ROOT}/pull.lock"; DONE = f"{ROOT}/PULL-DONE"
GAP = 16.0; BACKOFF = [300, 600, 1200, 1800]
STATIONS = "KNYC KMDW KMIA KAUS KDEN KPHL KLAX KIAH KPHX KSEA KBOS KATL KDFW KMSP KDCA KLAS KSFO KDTW KMSY KSLC".split()
IEM = "https://mesonet.agron.iastate.edu"
END = "2026-11-10"  # frozen end of every forecast request, so file names never change
MOS_FLOOR = {"GFS": 2000, "MEX": 2000, "NBE": 2017}  # oldest year ever asked for; the walk goes newest to oldest and stops after 2 years with no rows
CLI_LAST, CLI_SPLIT, CLI_FLOOR = 2026, 2009, 1990  # CLI years 2026..2009 first (needed by every block), older years later
BUDGET = float(os.environ.get("A13_BUDGET_MB", "2600")) * 1e6  # A13c (owner, 2026-11-10): 2.6 GB for this pull only. A13 said under 200 MB.
def say(*a): print(time.strftime("%FT%TZ", time.gmtime()), *a, flush=True)
def state():
    try: return json.load(open(STATE))
    except Exception: return dict(bytes=0, requests=0, last=0.0, slowdowns=0)
def save(s):
    t = STATE + ".tmp"; json.dump(s, open(t, "w")); os.replace(t, STATE)
class Budget(Exception): pass
def fetch(url, dest, allow_empty_after=3):
    """One gated request. Saves the body gzipped at dest. Returns 'cached', 'ok' or 'empty'. Never asks again for a saved file."""
    if os.path.exists(dest) or os.path.exists(dest + ".empty"): return "cached"
    os.makedirs(os.path.dirname(dest), exist_ok=True); tries = 0
    while True:
        with open(LOCK, "w") as lk:
            fcntl.flock(lk, fcntl.LOCK_EX); s = state()
            if s["bytes"] > BUDGET: raise Budget(f"transfer budget reached: {s['bytes'] / 1e6:.1f} MB")
            wait = s["last"] + GAP - time.time()
            if wait > 0: time.sleep(wait)
            tmp = dest + ".part"
            r = subprocess.run(["curl", "-sS", "--compressed", "-m", "600", "-A", "curl/8.4.0", "-o", tmp, "-w", "%{http_code} %{size_download}", url], capture_output=True, text=True)
            s = state(); s["last"] = time.time(); s["requests"] += 1
            try: code, size = r.stdout.split(); size = int(float(size))
            except Exception: code, size = "000", 0
            s["bytes"] += size; body = b""
            if os.path.exists(tmp): body = open(tmp, "rb").read(); os.remove(tmp)
            head = body[:600].lower(); slow = (b"too many requests" in head) or (b"slow down" in head) or code in ("429", "503", "502", "504", "000") or len(body.strip()) == 0
            if slow: s["slowdowns"] += 1
            save(s)
        if not slow and code == "200":
            with gzip.open(dest + ".tmp", "wb", 6) as g: g.write(body)
            os.replace(dest + ".tmp", dest); say("ok", os.path.relpath(dest, ROOT), "wire", size, "raw", len(body), "total_MB", round(s["bytes"] / 1e6, 2)); return "ok"
        tries += 1; say("backoff", code, "wire", size, "body", len(body), repr(body[:120]), url, "try", tries)
        if tries >= allow_empty_after and len(body.strip()) == 0 and code == "200":
            open(dest + ".empty", "w").write(f"{url}\nempty body {tries} times\n"); return "empty"
        if code not in ("200", "429", "503", "502", "504", "000") and tries >= 2:
            open(dest + ".empty", "w").write(f"{url}\nhttp {code}\n{body[:300]!r}\n"); return "empty"
        time.sleep(BACKOFF[min(tries - 1, len(BACKOFF) - 1)])
def have(dest): return os.path.exists(dest) or os.path.exists(dest + ".empty")
def rows(dest):
    """Line count only; does not read any value."""
    if not os.path.exists(dest): return 0
    return max(0, gzip.open(dest, "rb").read().count(b"\n") - 1)
def cli_dest(st, y):
    j = f"{RAW}/cli/{st}_{y}.json.gz"  # one file was fetched as JSON during the first probe; it is kept and never asked for again
    return j if os.path.exists(j) else f"{RAW}/cli/{st}_{y}.csv.gz"
def cli_rows(st, y):
    d = cli_dest(st, y)
    if d.endswith(".json.gz"): return gzip.open(d, "rb").read().count(b'"valid"')
    return rows(d)
def mos_dest(m, st, y): return f"{RAW}/mos/{m}/{st}_{y}.csv.gz"
def mos_url(m, st, y):
    ets = f"{y + 1}-01-01T00:00Z" if y < 2026 else f"{END}T00:00Z"
    return f"{IEM}/cgi-bin/request/mos.py?station={st}&model={m}&sts={y}-01-01T00:00Z&ets={ets}&format=csv"
def pull_cli(st, hi, lo, stop_on_empty):
    empty = 0
    for y in range(hi, lo - 1, -1):
        d = cli_dest(st, y)
        if not have(d): fetch(f"{IEM}/json/cli.py?station={st}&year={y}&fmt=csv", d)
        empty = 0 if cli_rows(st, y) else empty + 1
        if stop_on_empty and empty >= 2: break
def pull_mos(st, m, years=None):
    empty = 0
    for y in (years or range(2026, MOS_FLOOR[m] - 1, -1)):
        d = mos_dest(m, st, y)
        if not have(d): fetch(mos_url(m, st, y), d)
        empty = 0 if rows(d) else empty + 1
        if years is None and empty >= 2: break
GHCN = dict(KNYC="USW00094728", KMDW="USW00014819", KMIA="USW00012839", KAUS="USW00013904", KDEN="USW00003017", KPHL="USW00013739", KLAX="USW00023174", KIAH="USW00012960", KPHX="USW00023183", KSEA="USW00024233", KBOS="USW00014739", KATL="USW00013874", KDFW="USW00003927", KMSP="USW00014922", KDCA="USW00013743", KLAS="USW00023169", KSFO="USW00023234", KDTW="USW00094847", KMSY="USW00012916", KSLC="USW00024127")  # names checked in ghcnd-stations.txt
def cli_first_year(st):
    ys = [y for y in range(CLI_FLOOR, CLI_LAST + 1) if cli_rows(st, y)]
    return min(ys) if ys else None
def pull_ghcn(st):
    """GHCN-Daily from NCEI for the years before the station's first CLI year, plus two CLI years for the clean-match test. Metric units, three elements only."""
    y = cli_first_year(st)
    if y is None or y <= 1990: return
    fetch(f"https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&stations={GHCN[st]}&startDate=1990-01-01&endDate={y + 2}-12-31&dataTypes=TMAX,TMIN,PRCP&units=metric&format=csv", f"{RAW}/ghcn/{st}.csv.gz")
def run():
    os.makedirs(ROOT, exist_ok=True)
    if os.path.exists(DONE): say("already done"); return
    for f in ("PULL-STOPPED",):
        if os.path.exists(f"{ROOT}/{f}"): os.remove(f"{ROOT}/{f}")
    say("pull up pid", os.getpid(), "budget MB", BUDGET / 1e6); open(f"{ROOT}/pull.pid", "w").write(str(os.getpid()))
    def mark(name, note):
        open(f"{ROOT}/{name}", "w").write(note + "\n"); say(name, note)
    def part2(st):
        pull_cli(st, CLI_SPLIT - 1, CLI_FLOOR, True); pull_mos(st, "NBE"); pull_mos(st, "GFS"); pull_ghcn(st)
    try:
        # A13c order. One station's part-2 files first (so the part-2 parser can be tested on real files), then everything part 1 needs, then the rest.
        st = STATIONS[0]; pull_cli(st, CLI_LAST, CLI_SPLIT, False); pull_mos(st, "MEX"); part2(st); mark("FIRST-STATION-PART2", "KNYC: older CLI, NBE, GFS (MAV), GHCN")
        for st in STATIONS[1:]: pull_cli(st, CLI_LAST, CLI_SPLIT, False)
        say("PHASE-B-DONE CLI 2009+ all stations")
        for st in STATIONS[1:]: pull_mos(st, "MEX")
        mark("COMPLETE-MEX", "part 1 data complete: CLI 2009+ and MEX for all stations")
        for st in STATIONS[1:]: part2(st)
        for g in ("CLI", "NBE", "MAV", "GHCN"): mark("COMPLETE-" + g, "all stations")
    except Budget as e:
        say("PULL-STOPPED-BUDGET", e); open(f"{ROOT}/PULL-STOPPED", "w").write(str(e) + "\n"); sys.exit(3)
    s = state(); open(DONE, "w").write(json.dumps(s)); say("PULL-DONE", s)
if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    if cmd == "run": run()
    elif cmd == "one": os.makedirs(ROOT, exist_ok=True); print(fetch(sys.argv[2], f"{ROOT}/{sys.argv[3]}"))
    else: print(state(), "done" if os.path.exists(DONE) else "not done")

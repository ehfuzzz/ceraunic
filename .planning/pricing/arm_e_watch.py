#!/usr/bin/env python3
"""Arm E watchdog. Coordinator rule: if the driver logs "lapgov wait" over 15 minutes in a row at any step after the pull, move book-E, book-E21, q1, cmp and patch to a small tagged spot box and stop the local driver. Frozen rules and the 1,400 MB limit stay. The pull never moves: its Open-Meteo units stay on this address and under its limit.
Also relaunches the driver if it dies with no end marker. Usage: arm_e_watch.py start | test | tar"""
import datetime as dt, glob, os, re, signal, subprocess as sp, sys, tarfile, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); LOG = f"{HERE}/results/arm_e.log"; W = os.path.expanduser("~/Desktop/weather-insurance"); ROOT = f"{W}/data/cache/wxprice"; DRV = f"{ROOT}/era5/driver.pid"; WPID = f"{ROOT}/era5/watch.pid"
S3 = "s3://hlmm-use2-5325/autoresearch/wxprice/e"; REG = "us-east-2"; AMI = "ami-0dc1b24288e1849b8"; SG = "sg-0f5d7942ae9242d28"; LEDGER = os.path.expanduser("~/Desktop/pareto-prime/work/research/lobfm/leadcnn/ledger.tsv")
SUBNETS = ["subnet-0e5e999d8a87b3605", "subnet-01680d0e58edaad80", "subnet-01a13aaf23d3616a6"]; TYPES = ["m8g.xlarge", "m7g.xlarge", "m6g.xlarge", "r7g.xlarge", "r8g.xlarge"]
STALL = 900; ENV = dict(os.environ, AWS_PROFILE="cc-agents", AWS_DEFAULT_REGION=REG, COPYFILE_DISABLE="1"); END = ("ARM-E-DONE", "ARM-E-MEM-STOP", "ARM-E-FAILED")
def say(m): print(time.strftime("%FT%TZ", time.gmtime()), m, flush=True)
def stamp(m):
    with open(LOG, "a") as f: f.write(f'{time.strftime("%FT%TZ", time.gmtime())} {m}\n')
def aws(*a, **k): return sp.run(["aws", *a], env=ENV, capture_output=True, text=True, **k)
def ts(l): return dt.datetime.strptime(l[:20], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc).timestamp()
def stalled(lines, now):
    """Returns (step, seconds) for the trailing unbroken run of "lapgov wait before <step>" lines, measured to now. Quiet logs do not count: the driver writes one line a minute while waiting, so the newest line must be under 5 min old."""
    run = []
    for l in reversed([x for x in lines if x.strip()]):
        m = re.search(r"lapgov wait before (\S+)", l)
        if not m: break
        run.append((ts(l), m.group(1)))
    if not run or now - run[0][0] > 300: return None, 0
    return run[0][1], now - run[-1][0]
def alive(pidf):
    try: os.kill(int(open(pidf).read()), 0); return True
    except (OSError, ValueError): return False
def build_tar(path):
    pat = ("*.py", "*.json", "*.sh"); log = open(LOG).read(); done = re.findall(r"END (\S+) rc=0", log)
    with tarfile.open(path, "w:gz") as t:
        add = lambda f: t.add(f, arcname=os.path.relpath(f, os.path.expanduser("~")))
        for p in pat:
            for f in glob.glob(f"{HERE}/{p}"): add(f)
        for f in glob.glob(f"{ROOT}/era5/*.npz") + glob.glob(f"{ROOT}/book/E_*.parquet") + glob.glob(f"{ROOT}/book/E21_*.parquet") + glob.glob(f"{W}/apps/demo/data/*.json") + glob.glob(f"{HERE}/results/q1_E*") + glob.glob(f"{HERE}/results/cmp_E*") + glob.glob(f"{HERE}/results/q_patch_E*") + glob.glob(f"{HERE}/results/arm_e_book.log"): add(f)
        for n in done:
            if n != "pull":
                d = tempfile.NamedTemporaryFile(delete=False); d.close(); t.add(d.name, arcname=os.path.relpath(f"{HERE}/results/{n}.ok", os.path.expanduser("~"))); os.unlink(d.name)
    return done
def price(ty):
    r = aws("ec2", "describe-spot-price-history", "--region", REG, "--instance-types", ty, "--product-descriptions", "Linux/UNIX", "--max-items", "1", "--query", "SpotPriceHistory[0].SpotPrice", "--output", "text"); return r.stdout.split()[0] if r.stdout.split() else "0.15"
def launch(attempt):
    """Writes the ledger row and hourly rate first, then launches. Returns (id, type) or None if no capacity."""
    ud = f"{HERE}/box/arm_e_user_data.sh"; day = aws("ce", "get-cost-and-usage", "--time-period", f"Start={time.strftime('%F', time.gmtime())},End={(dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=1)).strftime('%F')}", "--granularity", "DAILY", "--metrics", "UnblendedCost", "--query", "ResultsByTime[0].Total.UnblendedCost.Amount", "--output", "text").stdout.strip(); wrote = False
    for ty in TYPES:
        rate = price(ty)
        for sub in SUBNETS:
            if not wrote:
                with open(LEDGER, "a") as f: f.write(f"PLAN\t{int(time.time())}\t{REG}\t-\t{ty}\tspot\t{rate}\twxprice-e attempt {attempt} (arm E remaining steps, laptop gate stalled over 15 min; self-shutdown 180 min; lane cap $8; day total so far ${day}; project=wxprice)\n")
                wrote = True
            r = aws("ec2", "run-instances", "--region", REG, "--image-id", AMI, "--instance-type", ty, "--subnet-id", sub, "--security-group-ids", SG, "--iam-instance-profile", "Name=autoresearch-harness", "--instance-initiated-shutdown-behavior", "terminate", "--instance-market-options", "MarketType=spot,SpotOptions={SpotInstanceType=one-time,InstanceInterruptionBehavior=terminate}", "--block-device-mappings", "DeviceName=/dev/xvda,Ebs={VolumeSize=30,VolumeType=gp3,DeleteOnTermination=true}", "--tag-specifications", "ResourceType=instance,Tags=[{Key=Name,Value=wxprice-e},{Key=project,Value=wxprice}]", "ResourceType=volume,Tags=[{Key=Name,Value=wxprice-e},{Key=project,Value=wxprice}]", "--user-data", f"file://{ud}", "--query", "Instances[0].InstanceId", "--output", "text")
            if r.stdout.startswith("i-"):
                i = r.stdout.strip()
                with open(LEDGER, "a") as f: f.write(f"START\t{int(time.time())}\t{REG}\t{i}\t{ty}\tspot\t{rate}\twxprice-e attempt {attempt}; self-shutdown 180 min; lane cap $8; project=wxprice\n")
                return i, ty, float(rate)
            say(f"{ty} {sub}: {r.stderr[:90].strip()}")
    return None
def stop_local():
    if alive(DRV): os.kill(int(open(DRV).read()), signal.SIGTERM)
    time.sleep(2); sp.run(["pkill", "-f", r"^/opt/anaconda3/bin/python3 (rsswatch.py 1400 /opt/anaconda3/bin/python3 )?(run_book.py E|q1.py E|q_cmp.py|q_e21.py E)"])
def box_phase(step):
    stamp(f"WATCH gate stalled over 15 min before {step}: moving the remaining steps to a spot box"); tgz = f"{ROOT}/era5/_box_input.tgz"; done = build_tar(tgz); say(f"tar {os.path.getsize(tgz) / 1e6:.1f} MB, local done {done}")
    r = aws("s3", "cp", "--quiet", tgz, f"{S3}/input.tgz"); os.remove(tgz)
    if r.returncode: say("upload failed " + r.stderr[:120]); return False
    for attempt in range(1, 4):
        got = None
        while not got:
            got = launch(attempt)
            if got: break
            say("no capacity, retry in 5 min"); time.sleep(300)
            if attempt == 1 and not stalled(open(LOG).read().splitlines(), time.time())[0]: say("gate cleared before a box was found, staying local"); stamp("WATCH gate cleared, no box launched"); return False
        i, ty, rate = got
        if attempt == 1: stop_local()
        stamp(f"WATCH local driver stopped, box {i} {ty} ${rate}/h, S3 {S3}"); t0 = time.time()
        while True:
            time.sleep(60); lg = aws("s3", "cp", "--quiet", f"{S3}/box.log", "-").stdout; hit = [e for e in END if e in lg]
            st = aws("ec2", "describe-instances", "--region", REG, "--instance-ids", i, "--query", "Reservations[0].Instances[0].State.Name", "--output", "text").stdout.strip()
            if hit or st in ("shutting-down", "terminated", "stopped", "None"):
                cost = rate * (time.time() - t0) / 3600
                with open(LEDGER, "a") as f: f.write(f"END\t{int(time.time())}\t{REG}\t{i}\twxprice-e: {st}, {hit or 'no end marker'}; est ${cost:.3f} for this box\n")
            if hit:
                time.sleep(90); aws("s3", "sync", "--quiet", f"{S3}/results", f"{HERE}/results", "--exclude", "*.ok", "--exclude", "._*"); aws("s3", "cp", "--quiet", f"{S3}/box.log", f"{HERE}/results/arm_e_box.log"); stamp(f"{hit[0]} (on box {i}, results copied back; see results/arm_e_box.log)"); return True
            if st in ("shutting-down", "terminated", "stopped", "None"): say(f"box {i} gone with no end marker, relaunch"); break
    stamp("ARM-E-FAILED box: three box attempts ended with no end marker"); return True
def main():
    relaunches = 0; noted = False
    while True:
        lines = open(LOG).read().splitlines()
        if lines and any(e in lines[-1] for e in END): say("driver ended: " + lines[-1][:100]); return
        step, sec = stalled(lines, time.time())
        if step and sec >= STALL:
            if step == "pull":
                if not noted: stamp("WATCH gate stalled over 15 min before pull: the pull can't move (units stay on this address), still waiting"); noted = True
            elif box_phase(step): return
        elif not step: noted = False
        if not alive(DRV) and relaunches < 5:
            time.sleep(20)
            lines = open(LOG).read().splitlines()
            if not any(e in lines[-1] for e in END) and not alive(DRV):
                relaunches += 1; say(f"driver dead with no end marker, relaunch {relaunches}"); sp.run(["/opt/anaconda3/bin/python3", f"{HERE}/arm_e_launch.py"])
        time.sleep(30)
if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "start"
    if mode == "test":
        z = lambda t: time.strftime("%FT%TZ", time.gmtime(t)); n = time.time()
        L = [f"{z(n - 2000)} START pull", f"{z(n - 1000)} END pull rc=0"] + [f"{z(n - 960 + 60 * k)} lapgov wait before book-E" for k in range(16)]; print("expect book-E about 960:", stalled(L, n))
        print("expect None (a step ran after the waits):", stalled(L + [f"{z(n)} START book-E"], n)); print("expect None (quiet log):", stalled(L, n + 3000)); print("expect pull:", stalled([f"{z(n - 60)} lapgov wait before pull"], n)); print("expect None, empty:", stalled([], n))
        d = tempfile.mkdtemp(); print("tar done list", build_tar(f"{d}/t.tgz"), os.path.getsize(f"{d}/t.tgz")); print(sp.run(f"tar tzf {d}/t.tgz | sed 's#.*/##' | grep -c . ; tar tzf {d}/t.tgz | grep -c '/\\._'; tar tzf {d}/t.tgz | grep -c 'run_book.py\\|q_cmp.py\\|q_e21.py\\|hazards.json'", shell=True, capture_output=True, text=True).stdout.replace("\n", " ")); os.remove(f"{d}/t.tgz"); sys.exit()
    if os.path.exists(WPID) and alive(WPID): print("already running", open(WPID).read()); sys.exit()
    if os.fork(): os._exit(0)
    os.setsid(); signal.signal(signal.SIGHUP, signal.SIG_IGN)
    if os.fork(): os._exit(0)
    fd = os.open(f"{HERE}/results/arm_e_watch.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND); os.dup2(fd, 1); os.dup2(fd, 2); os.dup2(os.open(os.devnull, os.O_RDONLY), 0)
    open(WPID, "w").write(str(os.getpid())); say("watch up"); main()

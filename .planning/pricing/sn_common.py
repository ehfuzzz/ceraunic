# Arm SN: the same stations as arm S, re-read from NCEI's copy, which is current to 2026-10. Old cache and old results are left alone.
import os, subprocess, time
LAPGOV = os.path.expanduser("~/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh")
OUT = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/ghcn_ncei")
OLD = os.path.expanduser("~/Desktop/weather-insurance/data/cache/wxprice/ghcn")
ARM_E_HEAVY = r"run_book.py E|q1.py E|q_cmp.py|q_e21.py E"
def gate():
    """Waits while the laptop gate fails, and steps aside while arm E has a heavy step running. Finished cities stay on disk, so a kill loses at most one city."""
    while True:
        if subprocess.call([LAPGOV]) == 0 and subprocess.call(["pgrep", "-f", ARM_E_HEAVY], stdout=subprocess.DEVNULL) != 0: return
        print("GATE-WAIT", time.strftime("%H:%M:%SZ", time.gmtime()), flush=True); time.sleep(60)

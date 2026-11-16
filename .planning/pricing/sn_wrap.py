# Runs a frozen scoring script unchanged on arm SN or SN21. It only widens the arm-name checks that gate the 1961 start and range, so q1.py and q3.py stay untouched for the arm E driver.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); name, arm = sys.argv[1], sys.argv[2]; f = f"{HERE}/{name}.py"; src = open(f).read(); sys.path.insert(0, HERE)
if name == "q1":
    assert src.count('arm == "S"') == 2; src = src.replace('arm == "S"', 'arm in ("S", "SN")')
elif name == "q3":
    for a, b in (('arm in ("S", "S21")', 'arm in ("S", "S21", "SN", "SN21")'), ('arm in ("P21", "S21")', 'arm in ("P21", "S21", "SN21")')):
        assert src.count(a) == 1; src = src.replace(a, b)
else: raise SystemExit("q1 or q3 only")
sys.argv = [f, arm]; exec(compile(src, f, "exec"), {"__name__": "__main__", "__file__": f})

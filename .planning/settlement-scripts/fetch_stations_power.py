# Fetches the first settlement study's stations that are not fully on disk, once each, from NCEI's public by-station files.
# python3 -I fetch_stations_power.py <apps/demo-next/data/backtest.json (read only)> [--list]
# Streams each csv.gz, keeps TMAX, TMIN, PRCP, SNOW with an empty quality flag for 2015-01-01 to 2025-10-31 (raw values / 10,
# as the first study did), writes data/cache/wxprice/ghcn_station/<id>.npz. Skips stations already cached. 6 s between requests.
import datetime as dt, gzip, json, os, re, sys, time, urllib.request
import numpy as np
OLDF = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', 'data', 'cache', 'wxprice'))
OUT = f'{ROOT}/ghcn_station'
D0 = dt.date(2015, 1, 1); N = (dt.date(2025, 10, 31) - D0).days + 1
ELS = ('TMAX', 'TMIN', 'PRCP', 'SNOW')
URL = 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/by_station/{}.csv.gz'

def needed():
    old = json.load(open(OLDF))
    want = []
    for s in old['stations']:
        c = s['city']
        z = np.load(f'{ROOT}/ghcn_ncei/{c}.npz')
        full = str(z['st']) == str(z['sp'])  # one station holds all four elements on disk
        if s.get('sensitivity'):
            want.append((c, s['station_id'], 'airport sensitivity')); continue
        if not (full and str(z['st']) == s['station_id']): want.append((c, s['station_id'], 'main pick'))
        if s.get('second_station'): want.append((c, s['second_station']['id'], 'second station'))
    seen = set(); return [w for w in want if not (w[1] in seen or seen.add(w[1]))]

class Count:
    def __init__(self, r): self.r = r; self.n = 0
    def read(self, k=-1):
        b = self.r.read(k); self.n += len(b); return b

def fetch(sid):
    assert re.fullmatch(r'[A-Z0-9-]{11}', sid)
    out = {e: np.full(N, np.nan, dtype=np.float32) for e in ELS}
    with urllib.request.urlopen(URL.format(sid), timeout=180) as r:
        cr = Count(r)
        with gzip.open(cr, 'rt', errors='replace') as g:
            for line in g:
                a = line.rstrip('\n').split(',')
                if len(a) < 7 or a[2] not in out or a[5].strip() or not re.fullmatch(r'-?\d+', a[3]): continue
                d = a[1]
                if d < '20150101' or d > '20251031': continue
                out[a[2]][(dt.date(int(d[:4]), int(d[4:6]), int(d[6:8])) - D0).days] = int(a[3]) / 10
    return out, cr.n

if __name__ == '__main__':
    todo = needed()
    for c, sid, why in todo: print(c, sid, why, 'cached' if os.path.exists(f'{OUT}/{sid}.npz') else 'to fetch')
    if '--list' in sys.argv: sys.exit(0)
    os.makedirs(OUT, exist_ok=True); total = 0; first = True
    for c, sid, why in todo:
        f = f'{OUT}/{sid}.npz'
        if os.path.exists(f): continue
        if not first: time.sleep(6)
        first = False
        try:
            cols, n = fetch(sid)
        except Exception as e:
            print('FAIL', sid, repr(e)[:100], flush=True); continue
        total += n
        np.savez_compressed(f + '.tmp.npz', start='20150101', **cols); os.replace(f + '.tmp.npz', f)
        print('ok', c, sid, why, f'{n / 1e6:.2f} MB', {e: int(np.isfinite(cols[e]).sum()) for e in ELS}, flush=True)
    print(f'downloaded {total / 1e6:.2f} MB')

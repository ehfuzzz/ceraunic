#!/usr/bin/env python3
"""Bakes everything the front-page globe paints from. Sources: Natural Earth (public domain), and NOAA's ETOPO1 for heights.

    python3 tools/build_globe_map.py SRC_DIR [step]

Steps can run alone, so one change does not mean fetching everything again:
  borders   globe-lines-*.bin and globe-disputed.json, from the rivers and the three admin_0 geojson files below
  labels    globe-labels.json, from the geojson files below (reads tiles from the existing globe-labels.json)
  tint      globe-tint.webp, from NE1_50M_SR.zip and etopo5.nc, plus the relief and land files already baked
  rasters   globe-land, globe-relief and the relief tiles, from MSR_50M.zip, land-50m.json and ne_50m_lakes.geojson
  all       every step (the default)

SRC_DIR holds, from naturalearthdata.com (or the nvkelso/natural-earth-vector repo, tag v5.1.2, for the geojson):
  NE1_50M_SR.zip, MSR_50M.zip, land-50m.json (world-atlas@2.0.2), and ne_50m_{admin_0_countries,
  admin_0_boundary_lines_land, admin_0_breakaway_disputed_areas, rivers_lake_centerlines, lakes,
  geography_regions_polys, geography_marine_polys}.geojson
  etopo5.nc is NOAA's heights, 19 MB: coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude[(-90.0):5:(90.0)][(-180.0):5:(180.0)]

Writes to public/data/:
  globe-land.webp     distance to the coast (lakes count as water), 128 on the shore
  globe-lines-0.bin   borders, big rivers and dashed borders, simplified, for the whole-world view
  globe-lines-1.bin   all of them, fetched when zoomed in
  globe-disputed.json the areas a click does not name, plus the areas it names differently from the old country data
  globe-tint.webp     land cover and height, repainted like an old school atlas
  globe-relief.webp   hand-shaded relief, whole world
  globe-tiles/r_X_Y.webp  the same relief at full size, 45 degree tiles, fetched when zoomed in
  globe-labels.json   place names, and which tiles exist

Border choices live in the three sets just below, so changing one means running only the borders and labels steps.
"""
import io, json, math, pathlib, sys, zipfile
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'data'
RW, RH = 8192, 4096       # working raster for distances; written at half this
TW = 4096                 # width of the land colours
LAND_RANGE = 3.0          # degrees either side of the coast
TILE = 1350               # source pixels per 45 degree tile
FLAT = 205                # the relief raster's value for flat ground

# ---------- border choices ----------
# Natural Earth's own classes that are drawn dashed. Every other class is a plain border.
DASHED_CLASSES = ('Disputed', 'Line of control', 'Indefinite', 'Indeterminant')
# Natural Earth draws Crimea inside Russia. Here it belongs with Ukraine: the land line across the Perekop isthmus is dropped.
DROP_LINES = (('Crimea-Ukraine land line', (32.4, 45.6, 35.6, 46.5)),)  # west, south, east, north; only lines wholly inside
# Names left off the country layer. A click there still opens the sheet.
NO_COUNTRY_LABEL = {'Taiwan', 'Kosovo', 'Palestine', 'W. Sahara', 'N. Cyprus', 'Somaliland', 'Siachen Glacier', 'Falkland Is.', 'Br. Indian Ocean Ter.'}
# The old country data used for click names does not know these. Everything else in the disputed-areas layer gets no name.
CLICK_NAME = {'Crimea': 'Ukraine', 'Ukraine': 'Ukraine'}  # 'Ukraine' here is the Donetsk and Luhansk breakaway areas
# Countries the disputed-areas layer does not cover but that a click also leaves unnamed. Taken from the countries layer.
NO_CLICK_NAME_COUNTRIES = ('Taiwan', 'Kosovo', 'Palestine', 'W. Sahara', 'N. Cyprus', 'Somaliland', 'Siachen Glacier', 'Falkland Is.', 'Br. Indian Ocean Ter.')
# Names whose computed middle lands somewhere odd, because the area wraps over the pole.
LABEL_AT = {'Arctic Ocean': (86.0, 40.0)}


def load(name):
    return json.load(open(SRC / f'{name}.geojson'))


def save(img, path, q):
    path.parent.mkdir(exist_ok=True)
    tmp = path.with_name(path.name + '.tmp')
    img.save(tmp, 'WEBP', quality=q, method=6)
    tmp.replace(path)
    return path.stat().st_size


def xy(lon, lat):
    return ((lon + 180) / 360 * RW, (90 - lat) / 180 * RH)


def unwrap(pts):
    out = [tuple(pts[0][:2])]
    for p in pts[1:]:
        px = out[-1][0]
        out.append((px + ((p[0] - px + 180) % 360 - 180), p[1]))
    return out


def fill_ring(draw, pts, value):
    pts = unwrap(pts)
    if abs(pts[-1][0] - pts[0][0]) > 180:  # goes right round the world (Antarctica): closes by way of the pole
        pole = -90 if sum(p[1] for p in pts) < 0 else 90
        pts = pts + [(pts[-1][0], pole), (pts[0][0], pole)]
    for shift in (-360, 0, 360):
        draw.polygon([xy(x + shift, y) for x, y in pts], fill=value)


def land_mask():
    world = json.load(open(SRC / 'land-50m.json'))
    t = world['transform']
    arcs = []
    for arc in world['arcs']:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * t['scale'][0] + t['translate'][0], y * t['scale'][1] + t['translate'][1]))
        arcs.append(pts)

    def ring(idx):
        pts = []
        for a in idx:
            seg = arcs[a] if a >= 0 else arcs[~a][::-1]
            pts.extend(seg[1:] if pts else seg)
        return pts

    polys = []

    def collect(g):
        if g['type'] == 'GeometryCollection':
            for s in g['geometries']:
                collect(s)
        elif g['type'] == 'Polygon':
            polys.append(g['arcs'])
        elif g['type'] == 'MultiPolygon':
            polys.extend(g['arcs'])
    collect(world['objects']['land'])
    img = Image.new('L', (RW, RH), 0)
    d = ImageDraw.Draw(img)
    for p in polys:
        fill_ring(d, ring(p[0]), 255)
    for p in polys:
        for hole in p[1:]:
            fill_ring(d, ring(hole), 0)
    # Lakes are water too.
    for f in load('ne_50m_lakes')['features']:
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            fill_ring(d, poly[0], 0)
            for hole in poly[1:]:
                fill_ring(d, hole, 255)
    return np.asarray(img, dtype=np.uint8) > 127


def halve(v):
    return (v[0::2, 0::2] + v[1::2, 0::2] + v[0::2, 1::2] + v[1::2, 1::2]) / 4


def edt_wrapped(mask, pad_deg):
    pad = int(pad_deg / 360 * RW)
    wide = np.concatenate([mask[:, -pad:], mask, mask[:, :pad]], axis=1)
    return ndimage.distance_transform_edt(wide)[:, pad:-pad] * (360 / RW)


def simplify(pts, tol):
    """Douglas-Peucker, in degrees."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = pts[i][:2]
        bx, by = pts[j][:2]
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy) or 1e-9
        best, at = -1, None
        for k in range(i + 1, j):
            d = abs((pts[k][0] - ax) * dy - (pts[k][1] - ay) * dx) / n
            if d > best:
                best, at = d, k
        if best > tol:
            keep[at] = True
            stack += [(i, at), (at, j)]
    return [p for p, k in zip(pts, keep) if k]


def line_runs(features, keep=lambda f: True):
    for f in features:
        if not keep(f) or not f['geometry']:
            continue
        g = f['geometry']
        for line in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
            run = []
            for p in line:
                if run and abs(p[0] - run[-1][0]) > 180:
                    yield run
                    run = []
                run.append(p)
            if len(run) > 1:
                yield run


def write_lines(name, groups, tol):
    """Each group: Uint32 number of lines, then per line Uint16 points and Int16 lon, lat pairs. Group 0 borders, group 1 rivers, group 2 dashed borders."""
    buf = bytearray()
    segs = 0
    for runs in groups:
        kept = [simplify(r, tol) for r in runs]
        kept = [r for r in kept if len(r) > 1]
        buf += len(kept).to_bytes(4, 'little')
        for r in kept:
            buf += len(r).to_bytes(2, 'little')
            segs += len(r) - 1
            a = np.array([[round(p[0] / 180 * 32767), round(p[1] / 90 * 32767)] for p in r], dtype='<i2')
            buf += a.tobytes()
    (OUT / name).write_bytes(bytes(buf))
    print(f'{name}: {segs:,} segments, {len(buf):,} bytes')


def lines():
    def dashed(f):
        return f['properties']['FEATURECLA'].startswith(DASHED_CLASSES)

    def dropped(run):
        for _, (w, so, e, n) in DROP_LINES:
            if all(w <= p[0] <= e and so <= p[1] <= n for p in run):
                return True
        return False
    features = load('ne_50m_admin_0_boundary_lines_land')['features']
    solid = list(line_runs(features, lambda f: not dashed(f)))
    dash = list(line_runs(features, dashed))
    gone = [r for r in dash + solid if dropped(r)]
    print(f'  dropped {len(gone)} line(s):', [[tuple(round(c, 2) for c in r[0][:2]), tuple(round(c, 2) for c in r[-1][:2])] for r in gone])
    solid = [r for r in solid if not dropped(r)]
    dash = [r for r in dash if not dropped(r)]
    rivers = load('ne_50m_rivers_lake_centerlines')['features']
    is_river = lambda f: f['properties'].get('featurecla') == 'River'
    write_lines('globe-lines-1.bin', [solid, list(line_runs(rivers, is_river)), dash], 0.012)
    big = lambda f: is_river(f) and (f['properties'].get('scalerank') or 9) <= 3
    write_lines('globe-lines-0.bin', [solid, list(line_runs(rivers, big)), dash], 0.12)


def disputed_areas():
    """Where a click must not read a name from the old country data. Rings are simplified lon, lat lists."""
    def ring_list(g, tol):
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        def ring(r):  # a closed ring starts and ends on one point, so simplify it as two halves
            m = len(r) // 2
            return simplify(r[:m + 1], tol) + simplify(r[m:], tol)[1:]
        return [[[round(x, 2), round(y, 2)] for x, y, *_ in ring(p[0])] for p in polys]
    out = []
    print('  disputed-areas layer:')
    for f in load('ne_50m_admin_0_breakaway_disputed_areas')['features']:
        p = f['properties']
        name = p.get('NAME') or p.get('BRK_NAME') or p.get('ADMIN')
        rings_ = ring_list(f['geometry'], 0.03)
        first = rings_[0][0]
        print('   ', name, '| type', p.get('TYPE'), '| near', first, '| ->', repr(CLICK_NAME.get(name, '')))
        out.append({'name': name, 'country': CLICK_NAME.get(name, ''), 'rings': rings_})
    have = {a['name'] for a in out}
    for f in load('ne_50m_admin_0_countries')['features']:
        name = f['properties']['NAME']
        if name in NO_CLICK_NAME_COUNTRIES and name not in have:
            out.append({'name': name, 'country': '', 'rings': ring_list(f['geometry'], 0.03)})
    path = OUT / 'globe-disputed.json'
    path.write_text(json.dumps({'areas': out}, ensure_ascii=False, separators=(',', ':')))
    print(f'globe-disputed.json {len(out)} areas, {path.stat().st_size:,} bytes')


def rasters(mask):
    # Land distance.
    inside = edt_wrapped(mask, LAND_RANGE * 2)
    outside = edt_wrapped(~mask, LAND_RANGE * 2)
    v = halve(np.clip((inside - outside) / LAND_RANGE, -1, 1) * 127.5 + 128)
    print('globe-land.webp', f"{save(Image.fromarray(np.clip(np.rint(v), 0, 255).astype(np.uint8), 'L'), OUT / 'globe-land.webp', 95):,}")
    del inside, outside, v

    zf = zipfile.ZipFile(SRC / 'MSR_50M.zip')
    msr = Image.open(io.BytesIO(zf.read('MSR_50M/MSR_50M.tif'))).convert('L')
    # Sea goes dead flat, so it costs nothing to store. A little past the shore, so the coast never shows a hard step.
    land_big = Image.fromarray(ndimage.binary_dilation(mask[0::2, 0::2], iterations=3).astype(np.uint8) * 255, 'L').resize(msr.size, Image.BILINEAR)
    a = np.asarray(msr).astype(np.int16)
    k = np.asarray(land_big).astype(np.float32) / 255
    rel = np.clip(np.rint(FLAT + (a - FLAT) * k), 0, 255).astype(np.uint8)
    del a, k, land_big

    # Whole-world relief.
    world = Image.fromarray(rel, 'L').resize((4096, 2048), Image.BOX)
    print('globe-relief.webp', f"{save(world, OUT / 'globe-relief.webp', 86):,}")

    # Tiles for zooming in.
    total = 0
    tiles = []
    for ty in range(4):
        for tx in range(8):
            t = rel[ty * TILE:(ty + 1) * TILE, tx * TILE:(tx + 1) * TILE]
            if (np.abs(t.astype(np.int16) - FLAT) > 3).mean() < 0.002:
                continue
            total += save(Image.fromarray(t, 'L'), OUT / 'globe-tiles' / f'r_{tx}_{ty}.webp', 82)
            tiles.append([tx, ty])
    print(f'tiles: {len(tiles)} of 32, {total:,} bytes')

    return tiles


def raster_small(zipname, inner):
    """A big colour raster at the tint's size. Kept beside the zip, because reading the zip takes a while."""
    cached = SRC / f'{zipname}_{TW}.png'
    if cached.exists():
        return Image.open(cached).convert('RGB')
    img = Image.open(io.BytesIO(zipfile.ZipFile(SRC / f'{zipname}.zip').read(inner))).convert('RGB').resize((TW, TW // 2), Image.BOX)
    img.save(cached)
    return img


def tint():
    from scipy.io import netcdf_file
    size = (TW, TW // 2)
    relief = np.asarray(Image.open(OUT / 'globe-relief.webp').convert('L').resize(size, Image.BOX)).astype(np.float32)
    undo = np.maximum(relief[..., None] / FLAT, 0.55) ** 0.8  # the raster comes with the same shading baked in; the globe adds its own
    ne1 = np.clip(np.asarray(raster_small('NE1_50M_SR', 'NE1_50M_SR/NE1_50M_SR.tif')).astype(np.float32) / 255 / undo, 0, 1)
    with netcdf_file(SRC / 'etopo5.nc', 'r', mmap=False) as f:
        grid = np.array(f.variables['altitude'].data, dtype=np.float32)[::-1, :-1]  # north first; the last column repeats the first
    # Keep narrow crests: the grid only samples every 5 minutes.
    grid = 0.5 * grid + 0.5 * ndimage.grey_dilation(grid, size=3, mode='wrap')
    height = np.asarray(Image.fromarray(grid, 'F').resize(size, Image.BILINEAR))
    height = ndimage.gaussian_filter(height, TW / 4096, mode='wrap')
    out = palette(ne1, height)
    # Spread land colours over the sea so nothing bleeds in at the coast.
    land = np.asarray(Image.open(OUT / 'globe-land.webp').convert('L').resize(size, Image.BOX)) > 140
    idx = ndimage.distance_transform_edt(~land, return_distances=False, return_indices=True)
    out = out[idx[0], idx[1]]
    out = np.stack([ndimage.gaussian_filter(out[..., i], 0.7, mode='wrap') for i in range(3)], -1)
    img = Image.fromarray(np.clip(np.rint(out * 255), 0, 255).astype(np.uint8), 'RGB')
    print('globe-tint.webp', f"{save(img, OUT / 'globe-tint.webp', 84):,}")


def palette(c, height):
    """Natural Earth's land cover (c) and heights in metres, repainted in the muted colours of an old school atlas.
    Thresholds in c are measured from the raster: forest L .73 and green, crops L .87 green 20, desert green 3, ice bluish."""
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    L = 0.3 * r + 0.59 * g + 0.11 * b
    green = (g - (r + b) / 2) * 255
    sat = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), 1e-3)
    ss = lambda a, b_, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b_ - a), 0, 1))
    hx = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)
    rainforest, forest, boreal = hx('2f6240'), hx('5a8a52'), hx('4f7458')
    farmland, steppe, sand, ochre = hx('a9b56b'), hx('c9bd80'), hx('e6d5a8'), hx('d9b677')
    tundra, rock, snow = hx('aeb39a'), hx('9a8d7d'), hx('fbfbf8')
    rows = L.shape[0]
    lat = (90 - (np.arange(rows) + 0.5) / rows * 180)[:, None] * np.ones_like(L)
    alat = np.abs(lat)
    # Dry to wet: sand, a warm ochre edge, steppe, farmland.
    wet = ss(3, 21, green)
    out = sand + (ochre - sand) * ss(0.0, 0.25, wet)[..., None]
    out = out + (steppe - out) * ss(0.25, 0.55, wet)[..., None]
    out = out + (farmland - out) * ss(0.55, 1, wet)[..., None]
    # Forest: darker and wetter in the tropics, cooler in the far north.
    woods = ndimage.gaussian_filter(ss(0.85, 0.76, L) * ss(8, 18, green), TW / 2048, mode='wrap')  # washes, not speckle
    tree = forest + (rainforest - forest)[None, None, :] * (ss(0.79, 0.74, L) * ss(30, 18, alat))[..., None]
    tree = tree + (boreal - tree) * ss(46, 58, alat)[..., None]
    out = out + (tree - out) * woods[..., None]
    # Grey, cold ground.
    cold = ss(0.11, 0.03, sat) * ss(0.95, 0.90, L)
    out = out + (tundra - out) * (cold * 0.75)[..., None]
    out = out + (tundra - out) * (ss(60, 72, alat) * (1 - woods) * 0.8)[..., None]
    # High rock above the tree line, and snow above the snow line. Both fall with latitude.
    tree_line = np.interp(alat, [0, 30, 40, 46, 55, 62, 70, 90], [3500, 3300, 2500, 1800, 1200, 800, 400, 300])
    out = out + (rock - out) * (ss(tree_line, tree_line + 800, height) * 0.88)[..., None]
    snow_line = np.interp(alat, [0, 25, 33, 37, 42, 46, 50, 55, 60, 70, 90], [4700, 5000, 5350, 4900, 3400, 2250, 1900, 1500, 1200, 700, 400])
    out = out + (snow - out) * ss(snow_line, snow_line + 350, height)[..., None]
    # Ice sheets, as one clean sheet, not patches.
    icy = ss(1, 7, (b - r) * 255) * ss(0.88, 0.92, L)
    icy = ndimage.gaussian_filter(icy, TW / 680, mode='wrap')
    icy = np.maximum(icy, ss(-58, -64, lat))  # Antarctica is ice, all of it
    out = out + (snow - out) * icy[..., None]
    return out


# ---------- names ----------

def rings(g):
    if g['type'] == 'Polygon':
        return [g['coordinates'][0]]
    return [p[0] for p in g['coordinates']]


def area_rad2(r):
    r = unwrap(r)
    a = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        a += math.radians(x1 - x0) * (math.sin(math.radians(y0)) + math.sin(math.radians(y1))) / 2
    return abs(a)


def extent(rs):
    """Longest side of the biggest ring's box, in radians."""
    r = unwrap(max(rs, key=area_rad2))
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    mid = (min(ys) + max(ys)) / 2
    return max(math.radians(max(xs) - min(xs)) * math.cos(math.radians(mid)), math.radians(max(ys) - min(ys)))


def inner_point(rs):
    """The point deepest inside the biggest ring, so a name sits on the feature."""
    r = unwrap(max(rs, key=area_rad2))
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    cos = max(0.2, math.cos(math.radians((y0 + y1) / 2)))
    step = max((x1 - x0) * cos, y1 - y0) / 160 or 0.1
    w, h = max(3, int((x1 - x0) * cos / step) + 3), max(3, int((y1 - y0) / step) + 3)
    img = Image.new('L', (w, h), 0)
    ImageDraw.Draw(img).polygon([((p[0] - x0) * cos / step + 1, (y1 - p[1]) / step + 1) for p in r], fill=255)
    d = ndimage.distance_transform_edt(np.asarray(img) > 0)
    py, px = np.unravel_index(int(d.argmax()), d.shape)
    lon = (px - 1) * step / cos + x0
    return round(y1 - (py - 1) * step, 2), round(((lon + 180) % 360) - 180, 2)


def nice(name):
    name = name.strip()
    return name.title().replace('’S', '’s').replace("'S", "'s").replace(' Of ', ' of ').replace(' De ', ' de ').replace(' Del ', ' del ') if name.isupper() else name


# Natural Earth's upper-course or local names, which only confuse at this scale; and one 'range' that is really a region.
NOT_RIVER_NAMES = {'Damqogkanbab', 'Dihang', 'Za', 'Tongtian', 'Nmai', 'Nu', 'Nanpan', 'Hongshui'}
NOT_RANGES = {'Punjab', 'Caatingas'}


def labels(tiles):
    out = []
    for f in load('ne_50m_admin_0_countries')['features']:
        p = f['properties']
        rs = rings(f['geometry'])
        s = math.sqrt(max(area_rad2(r) for r in rs))
        rank = p.get('LABELRANK') or 7
        zmin = {1: 1, 2: 1, 3: 1, 4: 1.45, 5: 1.9}.get(rank, 2.6)
        if p['NAME'] in NO_COUNTRY_LABEL:
            continue
        out.append([0, p['NAME'], round(p['LABEL_Y'], 2), round(p['LABEL_X'], 2), round(s, 4), zmin])
    seen = {}
    for f in load('ne_50m_geography_marine_polys')['features']:
        p = f['properties']
        cla, rank, name = p.get('featurecla'), p.get('scalerank') or 9, p.get('name')
        if not name or cla not in ('ocean', 'sea', 'gulf', 'bay'):
            continue
        rs = rings(f['geometry'])
        lat, lon = inner_point(rs)
        s = extent(rs)
        kind = 1 if cla == 'ocean' else 2
        zmin = 1 if kind == 1 else (1.5 if rank <= 1 else 2.4 if rank <= 2 else 3.6 if rank <= 3 else 5.5)
        if name not in seen or s > seen[name][4]:
            seen[name] = [kind, nice(name), lat, lon, round(s, 4), zmin]
    for f in load('ne_50m_geography_regions_polys')['features']:
        p = f['properties']
        cla, rank, name = p.get('FEATURECLA'), p.get('SCALERANK') or 9, p.get('NAME')
        if not name or cla not in ('Range/mtn', 'Desert', 'Plateau'):
            continue
        if rank > (4 if cla == 'Range/mtn' else 3):
            continue
        rs = rings(f['geometry'])
        lat, lon = inner_point(rs)
        s = extent(rs)
        kind = 3 if cla == 'Range/mtn' else 4
        zmin = 1.25 if rank <= 1 else 1.9 if rank <= 2 else 3.2 if rank <= 3 else 5
        name = nice(name)
        if name in NOT_RANGES:
            continue
        if name not in seen or s > seen[name][4]:
            seen[name] = [kind, name, lat, lon, round(s, 4), zmin]
    for f in load('ne_50m_lakes')['features']:
        p = f['properties']
        rank, name = p.get('scalerank') or 9, p.get('name')
        if not name or rank > 4:
            continue
        rs = rings(f['geometry'])
        lat, lon = inner_point(rs)
        zmin = 2.2 if rank <= 1 else 3.2 if rank <= 2 else 5 if rank <= 3 else 7
        name = nice(name)
        if name not in seen:
            seen[name] = [5, name, lat, lon, round(extent(rs), 4), zmin]
    rivers = {}
    for f in load('ne_50m_rivers_lake_centerlines')['features']:
        p = f['properties']
        name, rank, g = p.get('name_en') or p.get('name'), p.get('scalerank') or 9, f['geometry']
        if not name or not g or p.get('featurecla') != 'River':
            continue
        for line in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
            n = sum(math.hypot((a[0] - b[0]) * math.cos(math.radians(a[1])), a[1] - b[1]) for a, b in zip(line, line[1:]))
            if name not in rivers or n > rivers[name][0]:
                mid = line[len(line) // 2]
                rivers[name] = (n, round(mid[1], 2), round(mid[0], 2), rank)
    # Only well-known rivers get a name: long and high-ranked, so upper-course names (Dihang, Za, Tongtian) stay off the map.
    print('  named rivers:', sorted((nm, round(v[0]), v[3]) for nm, v in rivers.items() if v[3] <= 3 and v[0] >= 7))
    for name, (n, lat, lon, rank) in rivers.items():
        if rank > 3 or n < 7 or name in NOT_RIVER_NAMES:
            continue
        seen.setdefault(name + ' ', [6, nice(name), lat, lon, round(math.radians(n), 4), 3.2 if rank <= 1 else 3.8 if rank <= 2 else 5])
    for name, (lat, lon) in LABEL_AT.items():
        seen[name][2:4] = [lat, lon]
    out += list(seen.values())
    path = OUT / 'globe-labels.json'
    path.write_text(json.dumps({'tiles': tiles, 'labels': out}, ensure_ascii=False, separators=(',', ':')))
    kinds = {}
    for l in out:
        kinds[l[0]] = kinds.get(l[0], 0) + 1
    print(f'globe-labels.json {path.stat().st_size:,} bytes; by kind (0 country 1 ocean 2 sea 3 range 4 desert/plateau 5 lake 6 river): {kinds}')


def disputes():
    """What Natural Earth's default view does in the disputed places, for the report."""
    d = load('ne_50m_admin_0_boundary_lines_land')['features']
    names = {}
    for f in d:
        cla = f['properties']['FEATURECLA']
        if not cla.startswith('International'):
            names.setdefault(cla, []).append(f['properties'].get('NAME'))
    for k, v in names.items():
        print(' ', k, sorted(set(x for x in v if x)))
    c = load('ne_50m_admin_0_countries')['features']
    print('  non-standard types:', [(f['properties']['NAME'], f['properties']['TYPE']) for f in c if f['properties']['TYPE'] in ('Disputed', 'Indeterminate')])

    def inside(pt, ring):
        x, y = pt
        hit = False
        for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
            if (y0 > y) != (y1 > y) and x < x0 + (y - y0) / (y1 - y0) * (x1 - x0):
                hit = not hit
        return hit
    probes = {'Crimea': (34.4, 45.3), 'Srinagar (Kashmir)': (74.8, 34.1), 'Gilgit (Kashmir)': (74.3, 35.9), 'Aksai Chin': (79.5, 35.2), 'Arunachal Pradesh': (94, 28), 'Western Sahara': (-13, 24), 'Golan Heights': (35.8, 33.0), 'West Bank': (35.25, 32), 'Gaza': (34.4, 31.4), 'Kosovo': (21, 42.6), 'Taiwan': (121, 23.8), 'Somaliland': (45, 9.5), 'N. Cyprus': (33.5, 35.25), 'Abkhazia': (41, 43), 'South Ossetia': (44, 42.3), 'Transnistria': (29.5, 47), 'Falklands': (-59, -51.7), 'Hala\'ib': (36, 22.3), 'Kuril south': (146.5, 44.2)}
    for name, pt in probes.items():
        who = [f['properties']['NAME'] for f in c if any(inside(pt, r) for r in rings(f['geometry']))]
        print(f'  {name}: {who}')


which = sys.argv[2] if len(sys.argv) > 2 else 'all'
if which in ('all', 'rasters'):
    mask = land_mask()
    print('land share', round(float(mask.mean()), 3))
    tiles = rasters(mask)
    (SRC / 'tiles.json').write_text(json.dumps(tiles))
    del mask
if which in ('all', 'tint'):
    tint()
if which in ('all', 'borders'):
    lines()
    disputed_areas()
if which in ('all', 'labels'):
    tiles_file = SRC / 'tiles.json'
    labels(json.load(open(tiles_file)) if tiles_file.exists() else json.load(open(OUT / 'globe-labels.json'))['tiles'])
    disputes()

# Builds the place-search file for the page from the GeoNames dump. No network: it reads the cached files only.
# python3 -I tools/build_gazetteer.py [cache dir] [out file]
#   cache dir defaults to ../../data/cache/geonames (cities15000.zip, countryInfo.txt, admin1CodesASCII.txt from
#   https://download.geonames.org/export/dump/). out file defaults to data/places.json; build.sh copies it to public/data.
# GeoNames is CC BY 4.0: the site must credit it (prices.html, "Data sources"). This file is a cut-down copy.
#
# Output, kept small because the page downloads it the first time someone types in the search box:
#   { "credit", "countries": [[code, name], ...], "regions": [name, ...], "zones": [tz, ...],
#     "rows": [[name, ascii or "", country index, region index or -1, lat, lon, zone index, population], ...] }
#   Rows are sorted by population, largest first, so the page can stop at the first 5 matches.
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "..", "data", "cache", "geonames"))
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "data", "places.json"))


def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip() and not line.startswith("#"):
                yield line.rstrip("\n").split("\t")


def main():
    country_name = {r[0]: r[4] for r in lines(os.path.join(CACHE, "countryInfo.txt"))}
    region_name = {r[0]: r[1] for r in lines(os.path.join(CACHE, "admin1CodesASCII.txt"))}
    rows = []
    with zipfile.ZipFile(os.path.join(CACHE, "cities15000.zip")) as z:
        with z.open("cities15000.txt") as f:
            for raw in f:
                c = raw.decode("utf-8").rstrip("\n").split("\t")
                # geonameid, name, asciiname, alternatenames, lat, lon, feature class, feature code, country code,
                # cc2, admin1 code, admin2, admin3, admin4, population, elevation, dem, timezone, modified
                name, ascii_name, cc, admin1, tz = c[1], c[2], c[8], c[10], c[17]
                if not name or not tz:
                    continue
                rows.append((name, ascii_name, cc, region_name.get(f"{cc}.{admin1}", ""), float(c[4]), float(c[5]), tz, int(c[14] or 0)))
    rows.sort(key=lambda r: (-r[7], r[0]))
    countries = sorted({r[2] for r in rows})
    regions = sorted({r[3] for r in rows if r[3]})
    zones = sorted({r[6] for r in rows})
    ci = {c: i for i, c in enumerate(countries)}
    ri = {r: i for i, r in enumerate(regions)}
    zi = {z: i for i, z in enumerate(zones)}
    out = {
        "credit": "GeoNames (geonames.org), CC BY 4.0. Cut down from cities15000, countryInfo and admin1CodesASCII.",
        "countries": [[c, country_name.get(c, c)] for c in countries],
        "regions": regions,
        "zones": zones,
        "rows": [[n, "" if a == n else a, ci[cc], ri.get(reg, -1), round(lat, 2), round(lon, 2), zi[tz], pop]
                 for n, a, cc, reg, lat, lon, tz, pop in rows],
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(rows)} places, {len(countries)} countries, {len(regions)} regions, {len(zones)} time zones -> {OUT} ({os.path.getsize(OUT) // 1024} KB)")


if __name__ == "__main__":
    main()

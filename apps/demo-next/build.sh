#!/bin/sh
# Copies the engine and data next to the page. Only public/ gets published.
cd "$(dirname "$0")" && cp engine.js public/engine.js && mkdir -p public/data && cp data/*.json public/data/ || exit 1
# The long era5 tables exist only after tools/pull-era5-tables.mjs has run.
if [ -d data/era5-long ]; then mkdir -p public/data/era5-long && cp data/era5-long/*.json public/data/era5-long/; fi

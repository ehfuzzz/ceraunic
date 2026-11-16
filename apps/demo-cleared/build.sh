#!/bin/sh
# Copies the engine and data next to the page. Only public/ gets published. This script publishes nothing.
# The city tables in data/power come from tools/build-power-tables.mjs, and data/places.json from
# tools/build_gazetteer.py. Both read local caches only; run them first if those files are missing.
cd "$(dirname "$0")" && cp engine.js public/engine.js && mkdir -p public/data/power && cp data/*.json public/data/ && cp data/power/*.json public/data/power/ || exit 1

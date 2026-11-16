#!/bin/sh
# Copies the engine and data next to the page. Only public/ gets published.
cd "$(dirname "$0")" && cp engine.js public/engine.js && mkdir -p public/data && cp data/*.json public/data/

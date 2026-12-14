#!/usr/bin/env bash
set -euo pipefail
out="${1:?output directory required}"
npm ci --prefix tools/html --ignore-scripts --no-fund --no-audit
python3 -m pip install --disable-pip-version-check 'Pillow==12.2.0'
node tools/html/build.mjs "$out"

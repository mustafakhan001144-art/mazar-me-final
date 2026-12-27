#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${MZ_PRIVATE_NETWORK:?Missing private Docker network}"
: "${MZ_AI_TOKEN:?Missing restricted Paperless-AI token}"
: "${MZ_GPT_TOKEN:?Missing restricted Paperless-GPT token}"
: "${MZ_AI_ADMIN_FILE:?Missing password file}"
python3 preflight.py
run() { docker compose --profile office -f compose.yaml "$@"; }
run config --quiet
run pull
run up --detach --wait
run ps

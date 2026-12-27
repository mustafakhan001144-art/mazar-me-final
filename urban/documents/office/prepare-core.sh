#!/bin/sh
# Run ONLY on the designated office server, before ingesting any review documents.
set -eu
cd "$(dirname "$0")"
: "${MZ_NEW_REVIEW_ARCHIVE:?Set YES only for a new isolated review archive}"
test "$MZ_NEW_REVIEW_ARCHIVE" = YES
: "${MZ_PRIVATE_NETWORK:?Set mazar-review-private}"
test "$MZ_PRIVATE_NETWORK" = mazar-review-private
: "${MZ_PAPERLESS_SECRET_FILE:?Absolute private secret file outside checkout}"
python3 - "$MZ_PAPERLESS_SECRET_FILE" <<'PY'
import os, stat, sys
from pathlib import Path
p=Path(sys.argv[1])
if not p.is_absolute() or p.is_symlink() or not p.is_file():
    raise SystemExit("Secret file must be a regular absolute path")
resolved=p.resolve()
checkout=Path.cwd().resolve().parents[2]
if checkout in resolved.parents or stat.S_IMODE(p.stat().st_mode) & 0o077:
    raise SystemExit("Secret must be outside checkout and restricted to owner")
if len(p.read_text().strip()) < 32:
    raise SystemExit("Paperless secret must contain at least 32 characters")
PY
docker compose version >/dev/null
docker info --format '{{.ServerVersion}}' >/dev/null
# Refuse to replace an existing stack. Reuse an empty, labelled network only.
if docker network inspect "$MZ_PRIVATE_NETWORK" >/dev/null 2>&1; then
    actual="$(docker network inspect --format '{{.Internal}} {{index .Labels "org.mazar.scope"}} {{len .Containers}}' "$MZ_PRIVATE_NETWORK")"
    test "$actual" = "true review-only 0" || { echo "Existing network is not an empty Mazar review network; stop." >&2; exit 1; }
else
    docker network create --internal --label org.mazar.scope=review-only "$MZ_PRIVATE_NETWORK" >/dev/null
fi
test -z "$(docker ps -aq --filter label=com.docker.compose.project=mazar-review-core)" || { echo "Core project exists; do not bootstrap again." >&2; exit 1; }
test -z "$(docker volume ls -q --filter label=com.docker.compose.project=mazar-review-core)" || { echo "Existing archive volumes; do not bootstrap again." >&2; exit 1; }
test -z "$(docker ps -aq --filter volume=mazar-review-models)" || { echo "Model volume already mounted; stop." >&2; exit 1; }
if docker volume inspect mazar-review-models >/dev/null 2>&1; then
    test "$(docker volume inspect --format '{{index .Labels "org.mazar.scope"}}' mazar-review-models)" = review-only
else
    docker volume create --label org.mazar.scope=review-only mazar-review-models >/dev/null
fi
run() { docker compose -f compose.core.yaml "$@"; }
run config --quiet
run pull broker ollama
run build paperless
# Download only public model weights into the model volume. This temporary
# container sees no document volumes, secrets, or published ports.
loader="$(docker run --detach --rm --network bridge --label org.mazar.scope=weights-only --mount type=volume,source=mazar-review-models,target=/root/.ollama -e OLLAMA_NO_CLOUD=1 ollama/ollama:0.40.24)"
cleanup() { if test -n "${loader:-}"; then docker stop "$loader" >/dev/null 2>&1 || true; fi; }
trap cleanup EXIT
is_ready=false
for attempt in $(seq 1 30); do
    if docker exec "$loader" ollama list >/dev/null 2>&1; then is_ready=true; break; fi
    sleep 2
done
test "$is_ready" = true || { echo "Local model loader not ready." >&2; exit 1; }
# Only known local models by default. Change these explicitly after capacity review.
docker exec "$loader" ollama pull qwen3:8b
docker exec "$loader" ollama pull minicpm-v
docker exec "$loader" ollama list
cleanup
loader=""
# No model pulls or apt downloads from the isolated runtime.
run up --detach --wait
run ps
run exec -T paperless tesseract --list-langs
run exec -T ollama ollama list
printf '%s\n' "Core up: open Paperless on office server at http://127.0.0.1:8190; create scoped service accounts before extension start."

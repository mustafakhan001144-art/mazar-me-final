# Office-side document review pilot — not production data
Use this only on the designated existing office server. The existing extension compose file expects an already isolated Paperless-ngx and Ollama stack. If you have those services running, do **not** create a second archive: verify isolation and run the extension preflight instead. Do not copy real documents or database credentials until local synthetic acceptance succeeds. Never expose the UI publicly; Paperless-GPT has no built-in authentication.

## New review archive (Linux Docker host only)
Prerequisites: Docker Engine/Compose plugin with `--wait`, Python 3, sufficient disk and memory for the local models and OCR. Review host capacity before pulling weights. This pilot uses SQLite and dedicated Docker volumes, not a production database. Use PostgreSQL and a reviewed backup/restore plan before scaling.

1. In a private shell inside this directory, create a strong private key outside the checkout. Do not overwrite an existing key. Set restrictive permissions and keep secrets out of Git and chat.

```sh
umask 077
mkdir -p "$HOME/.config/mazar-review"
export MZ_PAPERLESS_SECRET_FILE="$HOME/.config/mazar-review/paperless-key"
test ! -e "$MZ_PAPERLESS_SECRET_FILE" && python3 -c 'import secrets; print(secrets.token_hex(48))' > "$MZ_PAPERLESS_SECRET_FILE"
export MZ_PRIVATE_NETWORK=mazar-review-private MZ_NEW_REVIEW_ARCHIVE=YES
sh prepare-core.sh
```
The setup refuses an existing archive, downloads only public software and model weights, then starts the local services without Internet access. The only published port is loopback `127.0.0.1:8190`. Keep Docker updated and enforce the office firewall. There is no public domain, tunnel or proxy configured. If a partial setup leaves existing volumes, inspect them and recover explicitly; never delete archive volumes automatically.

2. Open Paperless at `http://127.0.0.1:8190` on the office machine. Complete first-admin setup, create separate dedicated non-superuser accounts for AI/GPT and give only the required object and API permissions in this **review-only** archive. Keep official originals and master registers elsewhere. Set object ownership and visibility before ingesting real letters; tag permissions alone are not document permissions.
3. Create distinct service API tokens, an extension admin password file outside the repo (0600), and tags `mz-ai-review`, `mz-gpt-review`, `mz-gpt-approved-queue`, `mz-ocr-approved-queue`. Set `MZ_AI_TOKEN`, `MZ_GPT_TOKEN`, `MZ_AI_ADMIN_FILE` locally through the office secret handling mechanism; never print them. The manager must confirm archive isolation and token scope before setting `MZ_REVIEW_SCOPE_CONFIRMED=YES`.
4. Run:

```sh
python3 preflight.py
sh start.sh
```

The preflight verifies internal-only service networks, loopback-only ports, OCR languages, two distinct tokens against the tag API, and local model availability; it does not fetch document content or modify records. Access AI at `http://127.0.0.1:3100`, GPT at `http://127.0.0.1:8180`. Service UI setup may still be necessary. Local software/model health does not prove extraction accuracy or that current tokens are correctly scoped; the manager must verify permissions.

## Acceptance and rollback
Upload only a synthetic Dari/Pashto/English administrative letter with known reference, date, recipient, source text and two separate tasks. Verify full original text remains available, check extracted fields and tasks against ground truth, and check that unclear values remain unconfirmed. Keep automatic processing disabled in AI. In GPT, apply the specific approved-queue tag only after review and avoid applying both engines to the same copy. Verify model calls are local, no production writes occur, and ordinary users cannot access other documents. Test duplicate ingestion and backup/restore before any rollout. Manager review of suggestions is mandatory: these open-source tools alone do not link tasks to MAZAR ASI or write official records.

Stop extensions with `docker compose --profile office -f compose.yaml stop`; stop the pilot core with `docker compose -f compose.core.yaml stop`. Do not use `down -v`, delete volumes, or change live records. Preserve an encrypted office backup and follow the Paperless backup/export guidance.

Upstream: [Paperless v3.6.3 compose](https://github.com/paperless-ngx/paperless-ngx/blob/v3.6.3/docker/compose/docker-compose.sqlite.yml), [configuration](https://docs.paperless-ngx.com/configuration/), [permissions](https://docs.paperless-ngx.com/permissions/), [Ollama Docker](https://docs.ollama.com/docker), [Paperless-AI releases](https://github.com/clusterzx/paperless-ai/releases), [Paperless-GPT releases](https://github.com/icereed/paperless-gpt/releases).

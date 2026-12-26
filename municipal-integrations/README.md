# Municipal workspace integrations

This directory contains an overlay for the private, frozen RC3 checkout. The older public recovery tree is insufficient for a deployment. No municipal source snapshot, records, identifiers, credentials or deployment settings are included.

## Assemble in isolation

Use Node 26, npm, Python with Playwright and Chromium, an intact private RC3 directory and a separate disposable copy of that directory. Keep both directories outside this public repository. Run the following from this folder in PowerShell, setting the two variables to the private directories first.

```powershell
npm.cmd ci --ignore-scripts --no-fund
npm.cmd audit
node assemble.mjs $OriginalRC3 $ScratchRC4
if ($LASTEXITCODE -ne 0) { throw 'Assembly failed' }
$Tests = Join-Path $PWD 'server.test.mjs'
python browser.py $ScratchRC4
if ($LASTEXITCODE -ne 0) { throw 'Browser test failed' }
Push-Location $ScratchRC4
try {
    node scripts/validate-freeze.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Validation failed' }
    node --test $Tests
    if ($LASTEXITCODE -ne 0) { throw 'Server test failed' }
} finally { Pop-Location }
```

Assembly verifies the original manifest and all 74 source hashes. It rewrites only the scratch checkout, resets all acceptance gates to pending and binds the existing rollout and rollback procedure to the new manifest. The private rollout still requires review, authorized live checks and approval. Never deploy the public repository directly. The browser test uses synthetic records and writes screenshots to a private sibling directory.

## Existing screens

* Command centre offers Fuse.js suggestions on the current visible records after a query of three or more characters. Suggestions do not create links.
* The relationship panel draws explicit edges with Mermaid and uses a numbered record key. Record text never becomes diagram syntax.
* MapLibre renders existing GeoJSON over a plain background. Select a feature for its recorded source. No remote tiles or inferred positions are used.
* Evidence review reads a selected local PDF page through PDF.js or runs Tesseract on that page or an image. The language selector offers Persian, Pashto and English. Ajv validates the draft envelope. Check every extraction against the original before using the existing follow-up flow.
* Browser builds are SHA-256 checked after the existing staff RPC. npm lock integrity covers the downloaded packages. The build writes THIRD-PARTY.txt and packs the notices with the assets. Workers and language models use in-memory URLs. The host needs HTTPS, WebAssembly, blob workers, DecompressionStream and WebGL for MapLibre.

## Optional office reads

Only a native signed-in manager can open Office sources in evidence review. Use Apps Script server properties in the authorized private deployment. Leave both switches absent until the service owner approves a least-privilege read account, the accessible document scope and the endpoint. Use only reviewed HTTPS endpoints reachable from Apps Script. Do not publish tokens, expose internal servers or enable automatic processing.

| Property | Meaning |
| --- | --- |
| MZ_PAPERLESS_URL | Paperless-ngx root without /api |
| MZ_PAPERLESS_TOKEN | Dedicated read-only token restricted to the manager-visible collection |
| MZ_PAPERLESS_ENABLED | Set to yes after approval |
| MZ_PAPERLESS_AI_FIELD_ID | Optional numeric custom field receiving precomputed Paperless-AI suggestions |
| MZ_N8N_URL | Exact production GET webhook URL without a query string |
| MZ_N8N_TOKEN | Dedicated bearer token for the read-only workflow |
| MZ_N8N_ENABLED | Set to yes after approval |

A manual lookup sends only the numeric reference to its configured source. The archive adapter uses GET /api/documents/{id}/ with Token authentication. The optional AI field is displayed as an unverified suggestion, never as evidence or an instruction to run inference. The n8n adapter requires a read-only GET webhook with Header Auth using Authorization and a Bearer value. It receives the id query parameter and returns a single JSON object containing the matching id and a content string. Redirects, ID mismatches and oversized or empty content fail closed. No upload, task write or paid inference is performed. Remove the switches to disable access.

See the [Paperless API](https://docs.paperless-ngx.com/api/), [Paperless-AI project](https://github.com/clusterzx/paperless-ai) and [n8n webhook reference](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/).

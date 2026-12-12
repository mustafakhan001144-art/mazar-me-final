# Municipal intelligence • staging guide

Base revision 56be749. No migration, deploy or production writes. The root StaffWorkflow fragment is embedded verbatim in both root pages and mirrored in client/. The Workflow mirror also catches up to the existing root staff UI. Edit the fragment and update all copies together.

## Authorized rollout

The configured Mazar script project defaults to local desk and field tools. The city bulletin stays off unless configured. Existing explicit registry settings override these defaults. Set MZ_INTEL to 0 for an immediate server-side disable and reload clients. Removing that override restores project defaults. Other projects remain disabled unless explicitly enabled.

## Testing on an isolated copy

1. Export the full Apps Script project including live-only Code.gs, deployment version, script properties and workbook with its permissions to restricted backup storage. Verify restore on a copy. Use a separate script, synthetic workbook and isolated Drive folders. Confirm all IDs, triggers, mail and notifications point to test resources. Do not run the production deployment action.
2. Overlay StaffWorkflow.gs, UnifiedCenter.html and Workflow.html in the copy with the existing geo helper. Set script property MZ_INTEL to 1. An admin opens جارویس in the work list and enables desk, field or bulletin. MZ_SERVICES_BACKUP holds the previous settings. UI flags take effect after reload. They do not revoke data already loaded. Existing server permissions still govern every read and submission.
3. Optional MZ_CITY_WEATHER is an operator-verified city bulletin with today's application date, for example
   `{"date":"2026-12-12","source":"Synthetic station","observation":"Test only"}`.
   Check health in the admin dialog. No external transport, URLs, API keys or billable calls. Shared five-minute cache, ten cache misses per minute best effort via Apps Script CacheService. Eviction can reset counters. The gateway rejects all other services. No continuous uptime monitor.
4. Test assigned and denied forms, cross-unit visibility, permission revocation, concurrent replay, restricted leadership, iframe GPS/download support and actual mobile devices. Compare printed draft pages, receipt, QR, logos and signatures with approved A4 and PDF samples. The optional draft action adds text to the existing print engine. It cannot issue correspondence, approve or publish. Only the existing manager action can turn a proposed discrepancy into a corrective instruction. Keep drafts under review. No new approval register.
5. Disable by setting MZ_INTEL to 0 and reloading. Restore the previous configuration from MZ_SERVICES_BACKUP if needed. Roll back code with the saved version. Do not roll back canonical records or overwrite subsequent work. Delete synthetic copies per retention policy.

## Field use

Load an assigned form online first. GPS and manually observed weather append editable notes, not authenticated sensor readings. The Unified page uses its embedded approximate polygons and reports all intersections. No street address, legal attribution or boundary changes. Workflow without polygons returns unknown. Route order uses nearest neighbor for up to twelve matching geocoded projects, excluding missing points. Review access, traffic, safety and deadlines separately. JARVIS searches the authorized bootstrap snapshot, including at most 100 recent forms. Refresh for changes.

Save a password-encrypted .mzd file on an approved device before closing. Reopen the same form under the same account and template, restore, review, reattach evidence and explicitly submit online. The existing nonce and fingerprint guard retries. No background uploads or cold offline startup. Files use AES-GCM with random salt and IV and PBKDF2-SHA256, 600000 rounds. Protect passwords separately and remove local copies after verified receipt.

## Local documents

On a restricted, patched offline workstation install Tesseract with fas and eng data and Poppler tools. Run
`python3 scripts/municipal-ocr.py input.pdf > draft.json`
inside a private folder. PNG, JPEG and UTF-8 text also work. The JSON contains sensitive text. Review page and OCR line references against the original. Import locally under field evidence. Only explicitly confirmed equal-unit BOQ or dimension candidates fill measurement inputs. The hash identifies source bytes and does not attest authenticity. Review actual and reference values before submission. No handwriting, drawing geometry, full table reconstruction or legal interpretation. Test local Dari orthography and decimal conventions on approved samples before use.

## Provider decisions

Discovery source [public-apis](https://github.com/public-apis/public-apis). No remote service approved. Catalog entries alone cannot establish Afghan availability, contractual terms, local accuracy or network reachability.

|Candidate|Operational assessment and remaining gates|
|---|---|
|[Nominatim](https://operations.osmfoundation.org/policies/nominatim/)|Worldwide OSM data under ODbL with attribution. Public endpoint has no key, strict usage limits including 1 request/s and identification requirements. Shared Apps Script egress, location disclosure and unknown Mazar address completeness preclude use. Evaluate self-hosting and compare against surveyed points.|
|[Open-Meteo](https://open-meteo.com/en/terms)|Catalog lists keyless free noncommercial weather. Verify municipal eligibility, attribution, paid terms and authentication, Afghanistan reachability from Apps Script, station bias and forecast resolution. HTTPS JSON is technically plausible. Model output cannot establish site conditions.|
|[OSRM](https://github.com/Project-OSRM/osrm-backend)|BSD-2-Clause engine with separate OSM data obligations. Self-hosting needs compute, private authentication and validated road restrictions. Public demo would disclose routes. No Apps Script native engine.|
|[Tesseract](https://github.com/tesseract-ocr/tesseract) and [Poppler](https://poppler.freedesktop.org/)|Apache-2.0 OCR and GPL PDF utilities run as separate local executables. No API account or per-call fee. Check model and binary distribution licenses locally. No Apps Script binaries required. Persian models require Dari accuracy validation. No documents sent to an OCR provider.|

## Reproduce

Run node --test tests/*.mjs and python scripts/test-intelligence.py with Playwright and system Chromium. Run scripts/test-task-center.py with TASK_CENTER_CHROME and scripts/test-district-drafts.py with CHROMIUM_PATH set to the browser executable. All browser RPCs are synthetic. Authenticated live Apps Script acceptance remains pending.

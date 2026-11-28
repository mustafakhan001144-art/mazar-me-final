# Daily staff workflow

Released as version 69 on 2026-11-28, on the existing deployment. The main implementation was read back from the editor and matched the local source checksums. The final release includes a persistent toolbar with retry and reuses the current official-static-mast header for printing.

This extends the existing application. No replacement database, schema reset, new Sheet tabs, open registration or paid AI dependency is introduced.

## Daily actions

1. **چاپ فورم**: choose one of five categories, the target, relevant sections and optional period. The server saves the exact ordered question snapshot, serial and authorised QR link before printing. The existing official header is reused. The detachable receipt repeats the serial, department and QR, with a field for the actual visit date and recipient signature.
2. **ثبت معلومات**: enter the serial or paste its QR link. Enter answers in printed order. Yes/no answers and planned/actual figures are scored on the server. Not-applicable questions are excluded from the denominator. Zero plans require not-applicable; actual figures above plan are retained while the score is capped at 100%. Findings and corrective recommendations are proposals until the manager issues an instruction.
3. **تعقیب و پیگیری**: one visible task per source record. Staff append canonical `checks` history with evidence. Only the manager may issue corrective instructions, change templates or approve closure. Existing record editing and deletion remain in the existing administrative interface.

Printed question snapshots survive later template edits. The form, answers, inspection, computed summary and audit entries are saved in one Sheets batch. Repeated form preparation and submission do not create duplicates. Manager instructions reuse the existing findings-to-tasks connection. Follow-up writes use revision checks and canonical command idempotency.

## Files and installation

- Add `StaffWorkflow.gs` as a server file.
- Replace `UnifiedCenter.html` and `Workflow.html` with these full files. Their daily interface is already embedded; **do not add StaffWorkflow.html as another include**. The standalone HTML is retained for source maintenance.
- Preserve `Code.gs`, `WorkflowHubServer.gs`, all other live server files, appsscript.json, script properties, spreadsheet IDs and deployment access settings.
- Deploy a new version of the existing web-app deployment; keep its URL and permissions.
- No setup or data-migration function is required. The existing workflow hub tables must already be configured.

The manual GitHub workflow pulls the complete live project first, overlays the application files plus StaffWorkflow.gs, and runs `clasp push` without `--force`. Do not run a full clasp push from this partial repository alone.

## Validation

`node --test tests/*.mjs`: 33 tests passed, including existing regression checks and new workflow tests. These exercise question ordering, selected sections, server scoring, NA exclusion, zero denominators, duplicate prevention, atomic write construction, source-based task folding, role denial, and append-only follow-up writes.

The read-only mazarStaffBootstrap function completed successfully in the live Apps Script editor. The development page was checked using the signed-in manager account. The original dashboard and navigation loaded with the daily actions, all five categories, existing calendar controls, the form-number entry screen and the unified follow-up table. An existing form was retrieved in the published app and its ordered questions were displayed. Generated print content was checked with that same form in development: both official logos, the four saved questions, two QR canvases and the detachable receipt were present. Production-data save and physical printer output must be checked with the first genuine visit; no artificial inspection or finding was inserted into the operational database for testing. A second signed-in staff account was not available for live role testing; server permission denials were tested locally.

## Maintenance

Keep the embedded StaffWorkflow.html block identical in both pages and the standalone HTML source. Keep root/client page copies identical. Future changes to templates apply only to newly prepared forms. Existing snapshots and history must not be overwritten.

# Unified forms and manager template control

Status: source update for the existing application; not yet deployed by this session.

## Staff workflow
The existing top daily-action buttons remain in place. The old checklist tab, old field-form page, print buttons and QR lookup now use the same implementation. There is one preparation wizard, one entry screen and the existing linked follow-up mechanism.

Before printing choose the template, relevant visit type and target. Date defaults to today. Period is shown where useful; precise location is required for buildings. The server rejects questions belonging to another visit type. The question snapshot is saved before printing and is reused for entry in the same order.

The existing official header, question table, serial, QR and detachable receipt layout are preserved. The PDF attachment could not be opened because the executor is unavailable; the print implementation was retained rather than redesigned.

Default templates cover projects (road/canal/building), districts, urban services (buildings, cleaning, drainage, greenery, market/public way), employee evaluation, department performance and procurement documents.

## Manager authority
Only the authenticated manager can save templates. Settings now supports creating/copying/renaming/removing forms and visit types; adding/copying/editing/reordering/removing questions; choosing entity and answer types, weights, units, evidence guidance, mandatory evidence references and optional questions.

The entire catalogue saves once with a revision check. It uses a versioned JSON setting in the existing System_Settings sheet. No new spreadsheet tabs or columns are introduced. Existing printed and completed forms preserve their saved questions and answers. Old custom wording is preserved during read-only catalogue migration.

At least one template and one question per template must remain; more can be created within the documented validation bounds. Leadership read-only viewing is retained; template writing, corrective instruction and final closure remain manager-only.

## Evidence and scoring
Documents record reviewed/copied/requested/missing status, reference and paper/digital/both copy type. Measurements record design/reference value where available, observed value, unit, sample location and source reference. Reconciliation records reported and documented figures for the same period.

Unverified, not-applicable and record-only answers are excluded from performance scoring. Performance ratios are capped at 100% while preserving actual figures. Numerical differences and missing documents are proposed review items, not automatically confirmed violations. No legal thickness, setback or technical threshold is invented. Use the approved project, permit or departmental source.

Physical-copy references can be entered without uploading another copy; optional scans use the existing protected attachments path.

## Validation
The source and all embedded browser scripts were syntax checked. In-memory backend and client interaction tests covered subtype filtering, evidence requirements, score exclusions, template CRUD/order, stale revisions, role denial and immutable printed snapshots. The GitHub Staff workflow checks job runs the full Node regression suite after push, and deployment repeats those checks before pushing live.

Live browser access and a usable execution environment were unavailable in this session. Live save/print, physical printer output and a separate staff login must be verified after deployment.

## Publish the update
Open Actions -> Deploy Apps Script -> Run workflow -> main. CLASPRC_JSON must already be configured in repository secrets. The workflow pulls the complete live project, verifies Code.gs/Code.js exists, overlays only UnifiedCenter.html, Workflow.html and StaffWorkflow.gs, then updates the existing deployment. It does not force-push, replace unrelated scripts or change access settings.

Manual alternative: replace those three full files in the existing script and update its existing deployment to a new version. StaffWorkflow.html is the maintained shared source already embedded in both pages; do not add it again. Preserve all other script files, properties and spreadsheet IDs. No setup/migration function is required.

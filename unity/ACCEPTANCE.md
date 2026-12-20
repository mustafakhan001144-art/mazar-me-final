# UNITY ASI integration and acceptance

Production blocked pending live acceptance. Base 1f8cf08 includes main f0832e4. Earlier overlay regression baseline 134 passed.

## 1. PROJECT INTELLIGENCE — دوسیه جامع پروژه‌ها
- [x] VERIFIED · Clickable individual dossiers for all 32 existing projects and future projects.
- [ ] PARTIAL · Project details, contractor, responsible engineer, location and contract documents.
- [ ] PARTIAL · Historical field visits with dates, photographs and technical measurements.
- [x] VERIFIED · Comparison between previous and current inspections.
- [x] VERIFIED · Planned, reported and verified physical progress.
- [x] VERIFIED · Contract price, approved budget, BOQ, payments and financial balances.
- [x] VERIFIED · Contract deadlines, extensions, delays and upcoming visits.
- [x] VERIFIED · Findings, corrective actions, evidence and project risk analysis.
- [ ] PARTIAL · Integration with GIS, QR and official project reports.
## 2. MASTER DATABASE & SYNCHRONIZATION — دیتابیس مرکزی
- [ ] BLOCKED · Connect and verify all 33 departmental Google Sheets.
- [ ] BLOCKED · Integrate Book1 and استعلام ۸۲۴.
- [ ] BLOCKED · Create or complete the verified source registry.
- [ ] PARTIAL · Automatic incremental synchronization.
- [x] VERIFIED · Detect missing, duplicate and inconsistent records.
- [x] VERIFIED · Preserve original records and source references.
- [x] VERIFIED · Synchronization history, failure alerts and retry mechanisms.
- [ ] PARTIAL · Data freshness and completeness indicators.
## 3. NAHIA & DEPARTMENT INTELLIGENCE — دوسیه نواحی و مراجع
- [x] VERIFIED · Twelve clickable Nahia dossiers.
- [ ] PARTIAL · Individual dossiers for municipal departments.
- [x] VERIFIED · Administrative, financial, sanitation and construction statistics.
- [x] VERIFIED · Revenue, صفایی, arrears and collection comparisons.
- [ ] PARTIAL · Building permits, violations and unauthorized construction.
- [ ] PARTIAL · District-level projects, inspections and findings.
- [x] VERIFIED · Historical comparison with استعلام ۸۲۴.
- [ ] PARTIAL · Departmental performance and missing-information analysis.
## 4. MONITORING & EVALUATION WORKFLOW — چرخه نظارت و ارزیابی
- [x] VERIFIED · Official information requests and response deadlines.
- [ ] PARTIAL · Information verification and analysis.
- [x] VERIFIED · Field inspection and evidence registration.
- [x] VERIFIED · Classification and severity of findings.
- [x] VERIFIED · Corrective actions with assigned responsibilities.
- [ ] PARTIAL · Follow-up visits and overdue escalation.
- [x] VERIFIED · Manager approval and verified closure.
- [x] VERIFIED · Traceable history of all operational stages.
## 5. FORMS & OFFICIAL DOCUMENTS — فورم‌ها و اسناد رسمی
- [x] VERIFIED · Manager-controlled form and question editor.
- [x] VERIFIED · Essential numerical district assessment questions.
- [x] VERIFIED · Technical road, canal and construction checklists.
- [ ] PARTIAL · Print → field visit → QR retrieval → data entry → analysis.
- [x] VERIFIED · Detachable inspection receipt.
- [ ] PARTIAL · Editable Word export and official PDF printing.
- [ ] PARTIAL · Preserve approved letterhead, logos, signatures and stamps.
- [x] VERIFIED · Document archive and printing history.
## 6. OFFICE & TASK MANAGEMENT — مدیریت دفتر و وظایف
- [ ] PARTIAL · Complete existing list, Kanban, calendar, timeline and workload views.
- [ ] PARTIAL · Staff assignment and responsibility tracking.
- [ ] PARTIAL · Official letters and meeting decisions.
- [ ] PARTIAL · Follow-up of mayoral instructions.
- [ ] BLOCKED · Task deadlines and notifications.
- [x] VERIFIED · Shamsi, Qamari and Gregorian calendars.
- [x] VERIFIED · Manager approvals and staff access controls.
## 7. UNIFIED ASI INTERFACE — محیط واحد کاری
- [ ] PARTIAL · Extend the approved ASI design across every page.
- [x] VERIFIED · Remove duplicate workspace entry points after verifying dependencies.
- [x] VERIFIED · Eliminate old startup interface flash.
- [x] VERIFIED · Keep all modules within one operational workspace.
- [x] VERIFIED · Fix mobile blank screens and responsive layouts.
- [ ] PARTIAL · Consistent sidebar, search, filters and navigation.
- [ ] PARTIAL · Dari, Pashto and English interface consistency.
- [ ] PARTIAL · Preserve existing official printing layouts.
- [ ] PARTIAL · Ensure all buttons, menus, filters, links and operational actions function correctly.
## 8. UNITY SENTINEL — هوشمندی معلومات بیرونی
- [ ] BLOCKED · Register verified public information sources.
- [ ] BLOCKED · Monitor procurement invitations and contract awards.
- [ ] BLOCKED · Monitor project launches and milestone announcements.
- [ ] BLOCKED · Monitor municipal lease and auction announcements.
- [ ] BLOCKED · Collect available satellite and GIS change indicators.
- [x] VERIFIED · Compare external information with internal records.
- [x] VERIFIED · Detect discrepancies and generate review alerts.
- [x] VERIFIED · Require human verification before accepting external findings.
## 9. EXECUTIVE INTELLIGENCE — هوشمندی مدیریتی
- [ ] PARTIAL · Mayor's executive dashboard.
- [ ] PARTIAL · Weekly and monthly M&E reports.
- [x] VERIFIED · Project progress and financial discrepancy analysis.
- [ ] PARTIAL · Departmental and district performance indicators.
- [x] VERIFIED · Risk scoring and overdue corrective actions.
- [ ] PARTIAL · Annual plan 1405 implementation monitoring.
- [ ] PARTIAL · Evidence-supported management recommendations.
- [x] VERIFIED · Official report generation after manager approval.
- [ ] PARTIAL · Clickable dashboard indicators connected to underlying records.
## 10. SECURITY, PERFORMANCE & RELIABILITY — امنیت و پایداری
- [ ] BLOCKED · Verify admin and staff authentication.
- [x] VERIFIED · Enforce staff add-only and manager editing permissions.
- [ ] BLOCKED · Fix database permission errors.
- [ ] PARTIAL · Optimize Apps Script execution and Google Sheets reads.
- [ ] PARTIAL · Protect sensitive records and credentials.
- [ ] BLOCKED · Automated backups and recovery.
- [x] VERIFIED · Offline retry and duplicate prevention.
- [ ] PARTIAL · GitHub Actions and guarded CLASP synchronization.
- [x] VERIFIED · Enforce authorization on server-side operations, not only the interface.
- [x] VERIFIED · Preserve existing audit history and record relationships.
## 11. FINAL INTEGRATION & PRODUCTION ACCEPTANCE
- [x] VERIFIED · Integrate all completed functionality into the existing canonical source.
- [x] VERIFIED · Remove verified obsolete and duplicate code.
- [ ] BLOCKED · Run complete regression and acceptance tests.
- [ ] BLOCKED · Verify live data, QR, GIS and official printing.
- [x] VERIFIED · Verify desktop and mobile operation.
- [ ] BLOCKED · Verify all authorized staff workflows.
- [ ] BLOCKED · Prepare production version and rollback version.
- [x] VERIFIED · Synchronize actual implemented source to GitHub.
- [ ] BLOCKED · Deploy to production only after mandatory acceptance tests pass.

## Evidence and resumption

VERIFIED denotes isolated checks. PARTIAL denotes covered code with remaining integration or manual checks. BLOCKED denotes an unavailable external dependency. No municipal data writes, trigger installations, role changes or deployments were performed.

* Recovery 1f8cf08 directly includes main f0832e4. Reviewed older reporting, project comparison, field history and district retry changes. Use recovery/apps-script-editor as the complete Apps Script tree. Older root overlays have their own regression tests and must never be pushed over this tree.
* Read-only Sheets review found 32 unique project IDs, 17 open and 15 drafts. Only one project had a verified progress value. The contracts register contained headers only. Keep missing figures unknown. The active register listed one admin and three experts. Core table headers matched. This did not validate app identity or write access.
* Both registries reconcile 18 U workbooks and 12 N workbooks. All 30 metadata reads succeeded after retry. D links are intake endpoints. The U rows had blank unit IDs in the correspondence sheet. No access to reviewed Script Properties. Need the other three authorized IDs, a confirmed native Book1 sheet and unit, and verified public feeds. The supplied 824 extract covers nine districts.
* The configured Apps Script ID returned Drive 404 and no CLASP login was available. Editor drift, deployed version and rollback number remain unknown. Do not promote until an owner verifies those, runs runPreLaunchDiagnostics, validates master permissions, rehearses private backup recovery, checks all 33 sources and compares output in a signed-in staging deployment.
* Run an actual request through response, import, evidenced inspection, findings, corrective follow-up, separated review and approval, verified closure and publication. Exercise both experts, admin and leadership, staff OAuth expiry, retry after lost responses, GIS pins, existing QR links, receipt scan, Word and PDF layout, all menus and languages on devices. Compare dashboard figures with approved reports for the same period. Verify trigger failures and alerts. A passing local test does not authorize production.

## Local validation record

* The 134 repository tests passed. The 16 integration tests in unity/acceptance.test.mjs exercise the combined editor runtime, register mutations, a case through approved reporting, numbered forms, staff and manager separation, sheet conflicts, signed job progress, public feed quarantine, backup validation and isolated copy recovery.
* Browser runs exercised the ASI shell in English at 1440 px, Dari at 390 px and Pashto at 360 px. These used synthetic RPC responses. The checks include project drilldown, district entry points, module mounting, QR form retrieval, both QR canvases, editable Word download, header presence and print invocation. They do not attest every control or a physical printout. Existing task, district offline retry, mobile intelligence and optimized dashboard parity tests passed separately.
* PowerShell 7.4 installed the candidate over a local copy of 1f8cf08. Rollback restored the original inventory. The GitHub integration branch is integration/unity-asi-final-20261221. Check manifest.json for the exact revision. Never use a local rollback as evidence of a successful live database restore.
* On resumption, retain verified outputs and begin with remaining PARTIAL or BLOCKED lines. Re-run affected isolated checks after any change. For live acceptance, capture the deployed version, test book identity, successful source totals, approval history, report counts, print samples and a restore comparison in a private acceptance record.

## Release-tool correction (2026-12-21)

Owner-side inventory observations: V127 is the active ASI endpoint; V123 is a distinct rollback deployment. The live editor has 65 recovered files; V127 and V128 each have 52, including 15 files not matching the recovered baseline or final candidate. These are not yet reviewed. Historical snapshots are now reported separately from editor inventory, not automatically approved. The guard requires an exact reviewed historical hash lock and exact current editor inventory for any opt-in editor synchronization. No historical source review, live login check, HEAD change, or deployment is claimed by this correction. A public source repository must not receive the private pulled source or credentials without separate review. Existing live acceptance blockers remain.

Source discovery update: native metadata reads succeeded for the three previously missing separately issued annexes: 33 (مدیریت عمومی کنترول و ویزه اسناد), 34 (مدیریت عمومی انضباط شهری), and 35 (مدیریت عمومی استملاک). Together with the 30 existing verified workbook references this identifies 33 accessible workbooks, but the three annexes are not in the current central/correspondence registries. The supplemental-source adapter accepts only owner-attested private configuration and requires a signed, active canonical unit mapping before import. Connection, mapping, synchronization and live acceptance remain pending; no production data changed. Book1 is still not confirmed as a separate workbook.

Book1 reconciliation: located the user's saved Book1(2).xlsx (2026-12-07), tab “districts answer for istelam”. The nine source rows' 63 historical measurement cells, including blank and text cells, and all issue/receipt dates match the embedded UNITY824_SOURCE_ values exactly after normalizing numeric text and whitespace. This file is another copy of the historical district extract, not a confirmed independent department feed. Preserve the existing source extract and additional supplied notes; do not import it again as a new source, which would double count observations. Districts 04, 06 and 11 remain without historical values in Book1. Live acceptance and historical completeness remain separate.

# UNITY ASI installation

Use PowerShell 7.2+, Node 22+, Python 3.10+ with Playwright and Chromium. Install a compatible browser with `python -m playwright install chromium` if needed. Use a private working directory. Keep the extracted installer, private backups and credentials outside the repository.

Run `./Apply.ps1` from the extracted package or pass `-Target` with a separate source directory. The default target is MAZAR-ASI under the current working directory. The installer validates package files, checks existing source against known hashes, tests a staged copy, preserves the previous directory and verifies the installed copy. Unknown changes stop the operation. A first install records the prior absence of a directory. Use `./Rollback.ps1 -Backup <path printed by Apply>` to recover the prior local state. Rollback preserves the candidate and stops on local drift.

## Editor only

The local installation makes no network changes. For a separately authorized editor comparison, use an owner session in @google/clasp 3.4.1. Run `./Sync.ps1 -ProductionVersion <verified current version>` from outside the source tree. Both the editor and deployed sources are saved privately. A missing file, unknown revision or changed deployment blocks the operation. Resolve drift manually on the integration branch. With a reconciled copy, `-PushEditor` opts into editor synchronization with a second pull and readback. This can affect installed triggers. No deploy or version promotion is performed. The same options are available to Apply via `-CompareProductionVersion` and `-PushEditor`. Preserve the pinned live version for rollback. Avoid legacy root overlays.

## Source review

Use a separate acceptance book and the existing owner configuration. In Script Properties set UNITY_STAGE_BOOK to the demo book ID and UNITY_IMPORT_ENABLED to yes only after confirming the book isolation. Use the manager source panel to review unit mappings and preview the named tab, header row and unique key column. For a confirmed native Book1 source, UNITY_BOOK1 is a JSON object with sheetId and unit. Each department receipt is unverified until a manager reviews it with evidence. Changed rows, moved keys and deleted IDs require manual reconciliation. A scheduled job rechecks one 25-row page per turn. The report shows the most recent completed scan. Do not set UNITY_ACCEPTED_IMPORT_BOOK before full production acceptance.

For public information, UNITY_PUBLIC_FEEDS accepts an array of owner-verified entries with id, exact public HTTPS JSON url and verifiedOn (ISO date). Only use public endpoints with no query parameters or access tokens. The endpoint must return an items array of up to 100 observations with stable id, title, date and category (invitation, award, launch, milestone, lease, auction, gis or satellite). Optional fields are project (canonical ID), progress (percent) and amount with currency AFN. Differences are review signals. Manager decisions are recorded separately from findings. No feed was assumed trustworthy by default.

Only an owner who is the registered manager may run unityInstallClock_ in the editor. It installs a 15-minute trigger shared by sheet jobs and six-hour feed checks. Review errors and stop individual jobs in the source panel. The clock retries without updating existing source records. Disable the clock via Apps Script triggers during recovery.

## Interpretation

Project risk is a count of five observable flags. These cover an elapsed active deadline, an overdue action, a reported versus verified mismatch, a shortfall against plan and an excess of payment, expenditure or contract value against its corresponding limit. Missing inputs do not establish low risk. Payments are a manager-entered cumulative amount, distinct from expenditure. A BOQ reference links to the supporting documents attached to the record. Statistics compare verified, nonoverlapping receipt periods for a single unit. The Word download is editable HTML in a .doc file. Print history records output requests, including requests followed by a cancelled print dialog.

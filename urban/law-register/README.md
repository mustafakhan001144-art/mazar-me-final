# Municipal laws and decrees register — review candidate

This is an **additive** overlay for the existing authenticated MAZAR ASI V165+ shell. It introduces a separate “قوانین و فرامین” route and a shortcut from the dashboard and “فرمان و سفارش”. It deliberately does not reinterpret the correspondence/individual directions register as a legal register and does not touch existing authority data.

## Data contract (private existing master workbook; no municipal rows in source control)

The existing configured private master workbook supplies all three tables. The overlay never creates, deletes or edits source rows. Missing source tabs produce an explicit "not imported" state inside the module. Empty header-only tabs are valid. Exact headers:

- `MZ_Law_Register`: Law_ID, Document_Type, Official_Number, Issue_Date, Issuer, Title, Source_URLs, Source_Pages, Source_Review, Legal_Status, Review_Note
- `MZ_Law_Clauses`: Clause_ID, Law_ID, Clause_Label, Original_Text, Reading_Status, Summary, Proposed_Scope, Proposed_Unit, Proposed_Task, Evidence_Required, Source_URL, Page_Reference, Notes
- `MZ_Law_Actions`: Action_ID, Clause_ID, Kind, Occurred_At, Actor_ID, Note, Reference, Due_Date, Evidence_URL, Prior_Action_ID, Request_ID, Scope, Responsible_Unit, Task_ID

Use stable ASCII identifiers. Source URLs are newline-separated HTTPS URLs (or a JSON array), selected page and original wording stay distinct from analysis. No missing number/date is invented. Source_Review is SOURCE_REVIEWED or SOURCE_REVIEW_PENDING; Legal_Status is UNVERIFIED, IN_FORCE_CONFIRMED, SUPERSEDED, or REPEALED. Reading_Status is VERIFIED_TEXT, PARTIAL, or UNREADABLE. A confirmed force label requires an authoritative current-status reference and review note; do not infer legal effect from a scan, OCR, publication alone, or a manager's internal task. Distinguish proposed municipal scope, unit and action from an actual approved assignment. Do not store private citizen identities or disciplinary allegations in this register.

## Operational controls

- The existing verified M&E manager/expert identities gate all routes and RPCs server-side. Public, departmental, leadership or inactive sessions cannot read private records here. Source links preserve existing permissions; no file is made public and nothing is fetched automatically.
- Source register and clause list are reviewed independently. Unconfirmed law or partial text stays explicitly unresolved. Staff may record source verification follow-ups, replies and evidence; the manager may assign a real existing municipal unit to a verification follow-up without implying execution of a decree. Missing due dates remain undated. One active follow-up per clause.
- Only a manager can approve a defined administrative scope or non-applicability, with official reference/evidence, after original wording and current force are separately verified. A manually linked task must exist in that same responsible unit. Linking a task never proves compliance.
- Approval is only evidence-based **execution within the named reviewed scope**; it requires a recorded evidence document after scope review. A change in the underlying source snapshot invalidates prior scope approvals until reviewed again. No global compliance percentage, no automatic legal interpretation, no sanctions, no citizen liability decisions.
- Append-only signed log with idempotent retries, expected previous event guard, actor identity, private key and chain anchor. Only manager can initialize the empty log. Read-only route uses no global write lock; writes are serialized. A tampered or deleted history fails closed within this module.
- Due alerts and counts appear inside the law route; shortcuts do not load a new dashboard RPC or create extra lock contention. Existing task creation, staff assignments and notification rules remain unchanged; a law follow-up is an internal logged verification/administrative task, not an automatically issued external order.

## Verification and promotion boundary

`node --test urban/law-register/law-register.test.mjs` covers source schemas, private roles, pending legal status, scope/evidence approvals, assignment, stale source, idempotency, tamper detection, JS syntax and idempotent guarded overlay with a synthetic candidate.

After the private immutable production source is pinned and independently inspected, run the overlay on a *separate* candidate copy using `node urban/law-register/overlay.mjs /private/candidate`. It verifies the expected script target, prerequisite V165 shell markers and exact integration anchors; compilation runs before writing a candidate. A mismatch stops before changes. Run previous regression suites, compare source hashes and verify exactly the six expected files changed. Run `V139_CANDIDATE=/private/candidate python urban/law-register/browser.py` with the synthetic authenticated fixture and desktop/mobile Chromium/WebKit. Do not perform live write tests against real municipal rows. Only after authorized production promotion should an authenticated read-only test confirm the imported records and manager/expert permissions. Production version and merge remain separate approval/reconciliation steps. No workflow or release branch created by this candidate automatically deploys anything.

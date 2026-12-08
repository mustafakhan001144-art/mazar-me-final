# Mazar M&E release verification register

Production: **Version 95**. Immediate rollback: **Version 94**. Version 92 remains a preserved checkpoint.

| Scope | Implemented | Tested | Live verified | Incomplete or awaiting authorization |
|---|---|---|---|---|
| P0–P6 | Existing operational registers, forms and organizational hierarchy | Baseline regressions | Existing dashboard and chart smoke checks | Original P0–P6 acceptance specification still needs reconciliation |
| P7 | Canonical task board, list, calendar, timeline, workload and manager review | Regression and browser tests | Task center opened on production | Recurrence, dependencies and subtasks |
| P8 | Existing Sheets register and Drive-backed evidence | Existing register checks | Canonical workbook access | Google Tasks, Gmail, Calendar and WhatsApp authorization and end-to-end adapters |
| P9 | Evidence suggestions and revision-linked verification tasks | Duplicate, revision and permissions tests | Manager task controls in Version 92 | Broader event rules and delivery automation |
| P10 | Staff inspection and district evidence workflows | Targeted form tests | District intake and verification controls | Remaining field workflows and device acceptance |
| P11 | Compact executive dashboard, overdue and record-type drilldowns, deferred map and analytics | Dashboard regression | Compact dashboard and overdue summary verified on production | Startup latency investigation, broader management KPIs and external integration health |
| P12 | Shared opt-in theme for five Apps Script interfaces | Theme smoke test | Five candidate routes accepted; live dark-mode task center and graphical chart verified | Global search, navigation redesign, evidence galleries and drawers |
| P13 | Account- and district-scoped IndexedDB drafts with stale-version checks | Offline, reconnect, reload, new-tab and concurrent-draft simulations | Browser-persistent draft controls verified in production | Explicit submit remains; persistent submission queue, attachments and background synchronization pending |
| P14 | Node, browser and prior Lighthouse coverage | Targeted tests | Read-only smoke acceptance per release | Full route, permission, print and slow-network acceptance |
| P15 | Backup verification, pinned promotion and initial task-integrity health view | Release workflow checks | Version 95 promotion confirmed; health entry visible in production | Integration diagnostics and recovery exercise |
| P16 | Master letter, annexes, QR tracker | QR payload verification | 18 original sheets retained | Complete correspondence-to-evaluation integration |
| P17 | Focal-point fields and production register | Read-back verified | All 18 original departmental sheets | Staffing assignments and replacement workflows |
| P18 | All 12 districts and nine source replies preserved | Read-back and source reconciliation | All 12 QR routes | Four ambiguous numeric fields require source clarification |
| P19 | Missing evidence and discrepancy suggestions | Server and UI checks | Manager review controls | Full reported-versus-verified comparison |
| P20 | Correspondence package, canonical registers and tracking dashboard | Document and register checks | Workbook and forms live | Remaining cross-system integration |

Release only an accepted candidate. Confirm the latest private backup and live version first. The CLASP promotion workflow accepts the expected live version and a validated target; restoring the preceding version changes the deployed code while leaving the production workbook in place.


[Version 95 release](https://github.com/mustafakhan001144-art/mazar-me-final/actions/runs/47986865888). A production dashboard readiness probe did not resolve within its wait window; the dashboard subsequently loaded. A measured speedup is not yet established.

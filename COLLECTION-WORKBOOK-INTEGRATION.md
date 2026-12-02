# APP V2 — collection workbook connection

Source: the existing private 1405 collection workbook, not the existing operational M&E spreadsheet. The manager-only dashboard and system administration panels read the intake register and the latest committed snapshot on demand. No data, permissions, triggers, or operational records are written by this bridge. All submission content remains unverified. Only 18 departments are included in phase-one totals. The 12 postponed districts are available in a separately labelled internal view, not distributed or authorized by this change.

## Contract
- `درخواست‌ها`: 30 unique sources, count and last snapshot pointer.
- `فرهنگ فیلدها`: authorized dataset names and column labels.
- `بانک معلومات`: append-only snapshots, selected by exact committed pointer, source and dataset. Old snapshots are excluded from display. A mismatched record count, source file, schema or pointer fails closed. Maximum 20 rows per page; very large snapshots above 50,000 rows must be reviewed in the master.
- The server checks the existing V2 manager gate on every request. It returns no departmental account email, source file ID, archive ID or snapshot token. Browser rendering uses textContent. No identity assumptions based on the deployment owner.
- No automatic promotion into findings, finance, procurement, project or HR organization records. No HR hierarchy is inferred from an unverified submission. Approval and mapping of submitted rows to operational entities are a distinct future workflow.
- Collection synchronization and access approvals remain in the collection workbook's already-installed script. This bridge reads the latest completed transfer; the dashboard refresh does not trigger a transfer.

## Release
This branch is based on the V2 changes in PR #5, not the previous main version. Merge this integration into the V2 branch first; review and test V2 as a combined release. Use the existing deployment and approved release process, never replace Code.gs and do not create a new public deployment. The Apps Script executing account must be able to open the private collection workbook; do not make it public to fix a permission error. If needed, grant only the verified execution account minimal access, subject to the collection owner's access policy. Do not share the master with submitting departments.
 
After the combined version is deployed, sign in as the manager, open the V2 dashboard, select «تازه‌سازی معلومات» in «مرکز جمع‌آوری معلومات ادارات», verify 18 departments and a separately labelled 12-district view. With a controlled test submission, verify the record appears after collection synchronization and that an expert or unknown account cannot invoke the server endpoints. Check the existing operational records remain unchanged. The live master schema and empty register were inspected; mocked adapter assertions and syntax checks passed, but signed-in deployment and full repository CI are required before production certification.

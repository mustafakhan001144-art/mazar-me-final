# Private Manager Intelligence — isolated, flag-off

Audited main `f297459` (2027-01-01). Nothing merged, deployed, or changed live.
Canonical deployment URL and all records preserved. Production wiring needs
verified owner/expert/leadership account tests + explicit owner approval.

## Findings (verified in repo code)
1. `mzExecutiveAnalytics_` (`server/MazarGeoMaps.gs` + recovery copy) allowed
   `admin`, `expert`, and `leadership`. Finance/HR names were admin-only inside,
   but comparative/risk analytics reached expert and Mayor browsers.
2. `mazarCommandBoard` (`server/OfficeOps.gs`, root + recovery copies) required
   only sign-in, then returned ALL tasks, projects **with budget**, last audit
   rows, and people — direct-RPC leak to any signed-in role.
3. OpenAI setup/analytics already admin-gated. Org evaluation and demographic
   routes are staff-performance/comparative class and must stay admin-only.
4. Live `Code.gs`/manifest absent from repo: live auth, served version, and
   alternate live-only routes remain unverified until owner account tests.

## Layer in this PR (not wired live)
- `policy.mjs` — owner/admin-only confidential categories (financial, audit,
  risk, staff-performance, comparative, AI), deep confidential-key stripping,
  expert assigned-only command-board scoping, Mayor approved-report-only.
- `overlay.mjs` — idempotent, fail-closed transforms: executive analytics
  admin-only; command board admin-full / expert-assigned / leadership-aggregate.
- Synthetic direct-RPC tests for owner, expert, leadership, department, anon.

## Production gate
Apply overlay in a reviewed deploy workflow, diff only target files, run suites,
promote the SAME canonical deployment, then test owner/expert/leadership
accounts including direct RPC before calling it live. Rollback: previous version
to same deployment.

# Municipal organization chart — staging and release

## What is added

The organization chart is a separate page inside the existing Apps Script web app:
- Open it from the new **چارت تشکیلاتی** link in the M&E navigation, or use the existing /exec?organization=1 route.
- The page reuses the official municipality and Emirate logos from the existing M&E shell.
- It provides a clickable hierarchy, unit directory, positions, employee register, evidence-based evaluation drafts, policy approval, final evaluation approval and print reports.
- Full organization chart prints on A4 landscape. Unit, employee and evaluation reports print on A4 portrait.

## Data protection and initial setup

The module does not write to the existing canonical M&E registers. The manager-only setup creates these additional tabs after making a copy of the operational spreadsheet in the configured backup folder:

- MZ_Org_Units
- MZ_Org_Positions
- MZ_Org_Employees
- MZ_Org_Indicators
- MZ_Org_Evaluations
- MZ_Org_Evaluation_Scores
- MZ_Org_Audit

The initial directory includes the municipal root, known central management offices and 12 districts. Seeded reporting relationships and establishment status are marked proposed / awaiting verification. The setup does not invent employee names, approved grades, filled positions or legal reporting lines.

Before staff use:
1. Confirm the current Apps Script project and deployment identity against the existing staff web app.
2. Use the existing staging/rehearsal process and separate test workbook/accounts.
3. As the authorized manager, open the chart and run **ایجاد دفتر تشکیلات و شاخص‌ها** once.
4. Match every unit, reporting line, position and job description against the approved Tashkeel, official organizational chart, appointment documents and ToRs. Change verification and relationship status only when the source document is recorded.
5. Add real positions and employees from approved personnel records. Do not treat system-user accounts as a complete personnel roster.
6. Review and adjust indicator weights. Each active indicator group (department and district) must total 100 before the manager can approve the policy.
7. Test a draft evaluation with evidence, approve it as manager, and verify its printed report and audit record.

## Release safeguards

- The deployment workflow remains workflow_dispatch only. A push or merge does not publish the web app.
- The workflow pulls the live Apps Script project first, verifies that canonical server files are present, overlays the selected release files and updates the existing deployment ID.
- Do not create a second web app or replace Code.gs.
- Production rollout must follow the existing release rehearsal, backup, identity, permission and rollback procedure in RELEASE.md.
- No production spreadsheet, live deployment, or operational record is modified by this pull request.

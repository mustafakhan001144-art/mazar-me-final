# APP V2 executive dashboard

This change extends the existing dashboard. It does not import departmental submissions, edit spreadsheet data, configure a trigger, grant spreadsheet sharing, or create a separate deployment.

## Metric definitions
- The period selector switches the 30, 90 or 180 days through today (Kabul), compared with a prior period of equal length. Each chart has six equally sized windows. Open/overdue figures use today's snapshot, not historical estimates.
- Inspections are counted by the saved visit date, excluding drafts/cancelled records. Project coverage divides distinct currently active projects with at least one linked inspection in the interval by currently active visible projects. District counts use the explicit district or a linked project with exactly one district. A visit with no reliable district is still counted in the total.
- Plan compliance uses activities due in the selected window and counts completion by the planned date. A zero denominator shows no percentage. Findings closures use the canonical closure timestamp; an undated closed record does not count in a time series.
- Project gaps compare verified against planned progress in percentage points on projects with both values. The late flag uses the effective contractual due date, respecting approved extensions.
- The budget panel is admin-only. Both totals refer to the same projects with both the approved budget and recorded spending, in AFN. Coverage is shown; missing values are not zero.
- Operational charts apply the existing APP V2 visibility rules. Staff with departmental-only access do not receive executive analytics; experts and leadership can see their allowed operational aggregates. The web app never serves the HR names or positions to those roles.

## HR organization chart
Keep granting departments access only to their own submission sheets. From the master intake workbook, copy **approved records only** into an optional tab named **HR_Org_Positions** in the existing **private Apps Script application workbook**. Do not share that workbook with departments or publish the HR tab. This is a read-only dashboard adapter: it does not automatically sync the intake workbook, create login accounts, or infer managers from role names.

| Position_ID | Reports_To_ID | Unit_ID | Position_Title | Status | Incumbent_Name |
|---|---|---|---|---|---|
| POS-01 | | existing unit ID | official Dari position title | filled | optional |
| POS-02 | POS-01 | existing unit ID | official Dari position title | vacant | |

Keep those six headings in A1:F1. Position identifiers are stable text IDs, with a blank manager only for true roots. Use existing registered unit IDs. Use `filled` or `vacant`. Do not include phone numbers, emails, salaries or assessments. Up to 2,000 position rows; bad IDs, duplicate positions, orphans and loops are excluded and reported. Without an approved HR roster, the chart displays only saved unit relationships and says so. Once the approved tab is added, reload the dashboard as admin.

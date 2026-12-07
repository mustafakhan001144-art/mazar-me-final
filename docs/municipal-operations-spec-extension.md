# Municipal operations specification extension

P16–P20 extend the approved P0–P15 specification. Version 88 and work based on task center commit `a5e6c9f` remain the baseline. Each phase has its own acceptance and deployment gate.

| Requirement | Acceptance |
| --- | --- |
| P16 | One Dari RTL master letter with a seven-day response period and unsigned recipient annexes. Original spreadsheet IDs and QR payloads are fixed. Append focal-point and collection capabilities to the existing sheets only after backing up and reconciling each destination. Track letter, recipient, deadline, submission status and validated canonical record IDs. |
| P17 | Require the eight fields in «مشخصات مسئول ارتباطی» in every annex and collection sheet. Maintain one current focal point per recipient and preserve replacement history. Only use authorized contacts for correspondence and reminders. |
| P18 | Maintain all 12 districts in the canonical workbook, with source rows and original dates, remarks and blanks preserved. Import the original nine responses once available. Districts 4, 6 and 11 show «جواب ثبت نشده». New district QR links require approved collection destinations. |
| P19 | Compare source figures with evidence-backed field observations. Preserve reported and verified values. Suggest clarification, documentary checks, field inspections and follow-up. Statistical gaps require evidence and human review before they can become confirmed findings. |
| P20 | Supply editable and printable letters and annexes, CSV/Excel and live QR tracking, updated departmental sheets, focal-point and district registers, and authorized web-app reporting linked to canonical correspondence, evaluations and actions. |

Production acceptance requires verified QR destinations, backed-up source sheets, exact source-row reconciliation, permission checks, preserved production records and a rollback path.

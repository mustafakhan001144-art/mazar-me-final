# Version 58 audit — client repairs

Live deployment read: 23 Nov 2026. Production rows were not modified.
Logos, letterhead, and the existing screens were not redesigned.

## Verdict

| ID | Result | Evidence |
|---|---|---|
| MAP-01 | PASS | Map button calls `__mzOpen` without putting record text into `onclick`. |
| SEC-01 | PASS | Map and dossier popups escape HTML. Hostile sample becomes entities. |
| UI-01 | PASS | Stray CJK glyph removed. Official logos and layout left as they were. |
| QR-01 | PASS | Scan search accepts an array or `{rows}`. |
| PRT-01 | PASS | `@page { size: A4 }` on both pages. Print lock no longer hides the sheet header. |
| CAL-01 | PASS | 1404/01/01 = 2025-03-21. Leap day 1403/12/30 = 2025-03-20. |
| WF-01 | PASS on isolated data | Field form submit stores answers, opens a linked inspection, and manager approve then archive updates the form through ختم شده. |
| WF-02 | PASS on isolated data | Authority clause stays linked to its follow-up task and closes only with a manager note. |
| WF-03 | PASS on isolated data | Citizen message converted to CAPA keeps `Linked_CAPA_ID`. |
| SRV-01 | FAIL | Live Apps Script guards for delete and restore were not visible in the deployed HTML, so they are not certified. |
| OPS-01 | FAIL | No write was run against the live spreadsheet. Staff production stays on the previous deployment until these HTML files are pasted and the web app is republished. |

Nine node tests pass, including one that drives the office engine from entry through closure on sample rows only.

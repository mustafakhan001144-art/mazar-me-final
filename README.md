# Mazar-ME-Final

Current staff workflow release: see [STAFF_WORKFLOW_RELEASE.md](STAFF_WORKFLOW_RELEASE.md). It adds StaffWorkflow.gs and embeds the three daily actions in the existing pages.

These files are the final client and office layer for the existing Mazar Municipality M&E web app.
They are not a new application. Logos, letterhead, and the existing screens are unchanged.
The operational spreadsheet is maintained privately by the project owner. Its link and identifier are intentionally not published in this repository; authorized maintainers should obtain them through the municipality's private records.

`OfficeOps` opens that book by id. After the first deploy, run `finalizeMazarOffice` once from the Apps Script editor.
That confirms the sheets, creates `inbox` and `form_questions` if they are missing, and installs the 08:00 notice.
Do not replace `Code.gs`. Do not create a second web app.

## Manual deployment

Deployment is manual through `.github/workflows/deploy-apps-script.yml` (workflow_dispatch). A push to main alone does not deploy.
The action pulls the live project, overlays those four files plus StaffWorkflow.gs, and updates the existing staff deployment (its identifier is intentionally not published here).
The existing staff link stays the same; it is shared privately with authorized staff and is intentionally not published in this repository.

The action refuses to push if the live project does not return its own server files. GitHub does not contain `Code.gs`, so a full replace from this repository would delete it.

One secret is required, once. Enable the Apps Script API at https://script.google.com/home/usersettings, then on a machine signed in as the script owner:

```
npm install -g @google/clasp@3.4.1
clasp login
gh secret set CLASPRC_JSON < ~/.clasprc.json --repo mustafakhan001144-art/mazar-me-final
```

Then re-run the failed workflow from the Actions tab. Run the manual workflow for later releases.

Paste `UnifiedCenter.html`, `Workflow.html`, `server/OfficeOps.gs` as `OfficeOps`, and `server/Cipher.gs` as `Cipher` only if the action cannot log in.
Do not replace `Code.gs`. Run `finalizeMazarOffice` once. That also installs the 08:00 Kabul digest.
`unifiedCenterUpdate` in that file is what the in-page Edit button calls.
The same file sends the daily overdue list to the saved WhatsApp number.
`server/OfficeInbox.gs` is optional and only for receiving a webhook. Add it only when the project has no `doPost`.

In مدیریت سیستم, save the report number with country code, the CallMeBot key or a channel webhook, and the OpenAI key.
Keys stay in Script Properties and are not written back into the page.
A new record, an approval, a field result, and the 08:00 list then go to that number.
Messages received on the second number are pasted into صندوق ورودی, which is the `inbox` sheet.


Then republish the existing web app only when the action did not run: Deploy → Manage deployments → New version.
Do not create a second deployment. The staff `/exec` link stays the same.

The local preview only fills in when `google.script.run` is absent. It keeps sample rows on
this browser and does not write the operational spreadsheet.

## Workflow repairs

- The dashboard follow-up list shows one row when a task repeats the same letter or decision and the same due date.
- Edit stays on this page. It no longer opens the old `index=1` screen in a new tab.
- Internal links stay in the same tab.
- A project print includes linked visits, findings, and follow-ups. مقایسه سوابق puts them beside the project.
- The dashboard adds a bar chart from the counts already on the page. The letterhead is unchanged.
- Only an email already stored in users can pass the access screen. Unknown Google accounts are not offered an open sign-up.
- A submitted field form keeps its answers and opens a linked inspection for the manager to approve, return, or archive. Closure updates the form status.
- An authority bundle keeps each clause, opens a linked follow-up task, and only closes when the manager records a closure note.
- A citizen message converted to a corrective action keeps the link back to that message.
- Map dossier text is escaped, the map button opens the dossier, search keeps its query, QR accepts either result shape, and A4 print no longer hides the official header.


# Targeted mock improvement package

Preview only, not production. From repository root on this branch run `python -m http.server 8765` and open http://localhost:8765/client/UnifiedCenter.html. The existing styles and official header are retained. New mock-only local storage key keeps test records separate. Select the mock role at the top. In مدیریت سیستم open تنظیم سوالات فورم‌ها; choose category, add/edit/remove questions and save. In a project dossier use فورم ساحوی همین پروژه, submit a low-scoring answer, and inspect the related records and A4 print. Use sample data only. QR matrices are illustrative.

- Mock permission checks on edits and template settings; staff cannot edit existing records; leadership cannot create field forms. Protected fields and archived records cannot be edited via the mock update route.
- Four editable templates with stable IDs and immutable question snapshots; existing issued forms are not retroactively edited.
- Exact project ID links, including indirect inspection → finding → task → check; prefilled project form; project print includes linked descriptions without a 12-row cap.
- Scores below 60% propose draft findings and draft corrective tasks, deduplicated on resubmission. The threshold is a mock assumption, not municipal policy; manager approval and official deadlines are not automated.
- Root Apps Script source, database, deployment workflow and staff URL untouched. Production must use authenticated server-side authorization rather than these simulated roles. Full backend, backups, live regression and deployment ID correction remain required. 

Both actual preview adapters were syntax checked and their integration scenarios run with fake browser storage. Re-run with `node --test tests/targeted-mock.test.mjs`. The existing full regression suite and browser print rendering were not run here. Do not deploy this mock branch.

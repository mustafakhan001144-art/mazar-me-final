# Department evaluation release and recovery

Base: 9ea192a864664b6e09b777eeb1d7915b73625f5d. Operational baseline supplied by the office: Apps Script Version 69. The repository pull request contains source changes. Merging runs regression tests. Production release is a separate owner action.

## Reproduce on Windows

Use an empty working folder and the office's original MazarME_VERIFIED_20261129_012925.zip. Use Python 3 and Node 22 or newer. From this branch execute the following, stopping on any error. The output directory must be new.

```powershell
python scripts/build-review.py MazarME_VERIFIED_20261129_012925.zip candidate
if ($LASTEXITCODE) { throw "Build failed" }
node --test (Get-ChildItem tests/*.mjs).FullName
if ($LASTEXITCODE) { throw "Regression failed" }
node scripts/test-runtime.mjs candidate endpoints.json
if ($LASTEXITCODE) { throw "Runtime rehearsal failed" }
```

The builder checks the recovery archive hash and verifies HEAD against Version 69 before applying eight runtime replacements. The resulting 39 files contain no clasp binding. Keep test evidence outside the Apps Script root. The original recovery ZIP remains the baseline for comparing a fresh pull.

## Staff and manager acceptance in the isolated project

1. Use a separately owned test script and a disposable workbook in demo mode. Confirm the workbook, backup and evidence folder IDs in Script Properties point to the test resources. Use distinct test accounts for manager and expert. Keep production credentials, webhook URLs, provider tokens, Form bindings and installed triggers out of this project. Enable the advanced Sheets and Drive services declared in the supplied manifest. Build into the staging script's source directory and push the full candidate using its staging binding.
2. Verify the admin can open the app. In the editor run mazarSetupEvaluationRegister as that manager. In تنظیم سوالات set the desk weight and indicate desk or field applicability where appropriate. Templates without stage restrictions apply to either stage. Use the directory to issue a desk form and field form for the same unit and dates. Include a missing document in one trial. Its absence should be accepted and the composite withheld. In a separate complete trial verify the weighted result and report serials.
3. Verify each authorized test account in a separate browser profile. Test an uninvited account in another profile. Under the expert account create a form and append a follow-up. Try a manager operation through the published UI. Confirm the server denies it. Scan an actual staging print on a staff handset under its own invited account and confirm the serial, order of questions, both logos and three-calendar display.
4. Run a field form to completion, link the second observation to the same open finding, and check the existing task. The assigned expert records the recheck and evidence. The manager closes it. Open the originating form, the second form, the department dossier and the executive report and compare their source IDs and states.
5. Run createTestRecoveryBackup in staging. In staging only, set MZ_RESTORE_FILE to that manifest and run restoreIntoNew_ from the editor. Inspect the returned review workbook and copied files. Compare header rows, counts, a form serial, its answer order, a follow-up and document bytes. A manifest preview from restoreFromBackup(id,false) alone does not exercise a restore. Keep the production book binding intact.
6. From each known installer account inspect Apps Script Triggers and Executions. Compare the counts with mazarOfficeHealth under the manager. Record source, schedule, timezone, last result and owner for the daily office notice, daily refresh, deadline alerts, queue worker and each bound Form. Project-trigger enumeration only covers the current installer. For an ambiguous daily delivery compare the attempt/completion date with sent mail before clearing any marker. Keep all real recipients disabled in rehearsal.

## Release after specific production authorization

1. In Apps Script open Deploy → Manage deployments. Record the existing staff deployment ID, URL, selected version and execution/access settings. Verify the active staff version is 69. Export trigger and property configuration privately. Record the backup manifest and evidence copy location. Complete a restore rehearsal and resolve the outstanding acceptance items above before staff cutover.
2. Pause staff entry for the release window. Pull the current production project into an empty directory using its existing owner-authenticated clasp binding. Run `python scripts/verify-pull.py MazarME_VERIFIED_20261129_012925.zip PATH_TO_CLEAN_PULL`. Stop on drift. Keep this pull separately as the HEAD rollback source. Confirm the binding's scriptId in Project Settings. For an independent deployment folder use rootDir "." and a fresh copy of only that binding and the complete candidate runtime. The binding must not point to the checkout or a parent folder.
3. Run `clasp status` in that folder. Verify it tracks the manifest and all 38 source files. Run `clasp push` without force. Pull to another clean folder, then run `python scripts/verify-pull.py candidate PATH_TO_NEW_PULL`. A successful upload alone does not verify the remote file set. Triggers use saved project code, so supervise executions from the first HEAD update.
4. As manager run mazarSetupEvaluationRegister once. Validate its seven headers before issuing period forms. In Manage deployments edit the existing staff deployment, choose New version, record the release commit in the description and deploy with the existing settings. Inspect from signed-in manager and expert accounts and confirm an existing serial still opens. Configure the approved weights before issuing a scored period. Record deployment ID, version and verified source commit.

## Rollback

Pause staff entry. Edit the same staff deployment, select Version 69 and deploy. Also restore HEAD for editor actions and installed triggers. Compare a fresh pull with the released candidate first. In a clean folder use the previously verified pre-release HEAD and its binding to run clasp status, then clasp push without force. Verify another pull against the original recovery archive. Keep the operational workbook and evidence folders in place. Preserve new evaluation rows, settings, serials and appended evidence. Reconcile records written during the release window by serial before resuming staff entry. A code rollback does not reverse data or deliveries.

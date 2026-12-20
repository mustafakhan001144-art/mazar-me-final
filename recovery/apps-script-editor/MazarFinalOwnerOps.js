/**
 * Mazar M&E final database verification.
 * Read-only except for the explicitly named, owner-only rename function.
 * Never changes MZ_BOOK, MZ_MODE, records, sharing, or schema.
 */
function MZ_Final_RequireOwner_() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const owner = String(p.MZ_OWNER || '').trim().toLowerCase();
  const active = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  const effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  if (!owner || active !== owner || effective !== owner) throw new Error('Only the registered system owner can perform this operation.');
  return p;
}

function MZ_Final_ReadOnlyStatus() {
  const p = MZ_Final_RequireOwner_();
  const bookId = String(p.MZ_BOOK || '').trim();
  if (!bookId) throw new Error('MZ_BOOK is missing. No operational database can be confirmed.');
  const file = DriveApp.getFileById(bookId);
  if (file.getMimeType() !== MimeType.GOOGLE_SHEETS) throw new Error('MZ_BOOK is not a Google Sheets workbook.');
  const spreadsheet = SpreadsheetApp.openById(bookId);
  const sheetTitles = spreadsheet.getSheets().map(sheet => sheet.getName());
  if (!sheetTitles.includes('users') || !sheetTitles.includes('tasks') || !sheetTitles.includes('audit')) {
    throw new Error('The linked workbook is missing required M&E registers.');
  }
  const report = {
    linkedDatabaseId: bookId,
    title: file.getName(),
    tabCount: sheetTitles.length,
    mode: String(p.MZ_MODE || 'demo'),
    usesActiveScriptProperty: true,
    warning: 'Display name does not change MZ_MODE. Verify staff access and database recovery before live deployment.'
  };
  console.log(JSON.stringify(report));
  return report;
}

/**
 * The user selected the existing 27-tab workbook as the operational database.
 * This function is intentionally a no-op when MZ_BOOK points elsewhere.
 * Never renames a backup into a second operational database.
 */
function MZ_Final_RenameLinkedDatabase() {
  const p = MZ_Final_RequireOwner_();
  const report = MZ_Final_ReadOnlyStatus();
  const chosenId = '1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI';
  if (report.linkedDatabaseId !== chosenId) {
    throw new Error('MZ_BOOK points to a DIFFERENT workbook. Stop: do not rename or switch databases without a separate data reconciliation.');
  }
  const target = 'Mazar M&E — Operational Database | شاروالی مزارشریف';
  if (report.title === target) return { changed: false, title: target, databaseId: chosenId, mode: report.mode };
  const allowedNames = ['Mazar Municipal M&E — demo', 'Mazar M&E — Operational Database (PROTECTED)'];
  if (!allowedNames.includes(report.title)) throw new Error('Unexpected database title; rename cancelled.');
  DriveApp.getFileById(chosenId).setName(target);
  return { changed: true, title: target, databaseId: chosenId, mode: report.mode };
}

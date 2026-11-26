
function testMazar47Connection() {
  requireOwner_(config_());
  // Test database — Mazar ME — Backup Before
  const id = '1s4aJtYKuFS-NasKFwvE34P-1MOmb1_D0YjNIF6do8GM';

  const ss = SpreadsheetApp.openById(id);

  const required = [
    'users', 'units', 'projects',
    'letters', 'tasks', 'inspections',
    'findings', 'audit'
  ];

  const missing = required.filter(
    name => !ss.getSheetByName(name)
  );

  const report = {
    database: ss.getName(),
    spreadsheetId: ss.getId(),
    schema: PropertiesService
      .getScriptProperties()
      .getProperty('MZ_SCHEMA'),
    missingSheets: missing,
    status: missing.length ? 'INCOMPLETE' : 'CONNECTED'
  };

  console.log(JSON.stringify(report, null, 2));

  return report;
}

function diagnoseMazarSheetsAPI() {
  requireOwner_(config_());
  const id = PropertiesService
    .getScriptProperties()
    .getProperty('MZ_BOOK');

  const ss = SpreadsheetApp.openById(id);

  console.log('Database: ' + ss.getName());
  console.log('ID: ' + ss.getId());
  console.log('Sheets: ' +
    ss.getSheets().map(s => s.getName()).join(', '));

  try {
    const result = Sheets.Spreadsheets.Values.batchGet(id, {
      ranges: ["'users'!A1:A2"]
    });
    console.log('Sheets API: CONNECTED');
  } catch (error) {
    console.error('Sheets API ERROR: ' + error.message);
  }
}


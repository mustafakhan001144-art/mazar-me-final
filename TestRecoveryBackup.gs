/**
 * Mazar M&E — Test / Recovery helpers (production-safe)
 * Uses the hardened backup & restore from MazarProductionCore.js
 */

function repairTestBackupFolder() {
  requireOwner_(config_());
  const EXPECTED_SCRIPT = '1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww';
  const EXPECTED_BOOK = '1s4aJtYKuFS-NasKFwvE34P-1MOmb1_D0YjNIF6do8GM';

  if (ScriptApp.getScriptId() !== EXPECTED_SCRIPT) {
    throw new Error('STOP: wrong Apps Script project.');
  }

  const ss = SpreadsheetApp.openById(EXPECTED_BOOK);
  if (ss.getName() !== 'Mazar ME — Backup Before') {
    throw new Error('STOP: wrong test database.');
  }

  const folder = DriveApp.createFolder(
    'Mazar ME — TEST BACKUPS — ' +
    Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd HHmmss')
  );

  PropertiesService.getScriptProperties()
    .setProperty('MZ_BACKUPS', folder.getId());

  console.log('Test backup folder configured: ' + folder.getId());
  return { database: ss.getId(), backupFolder: folder.getId() };
}

function createTestRecoveryBackup() {
  return backupNow_();
}

/** Production restore entry — admin only, always takes a safety snapshot first. */
function testRestoreFromBackup(backupFileId, activate) {
  return restoreFromBackup(backupFileId, !!activate);
}

/** Full production readiness suite. */
function testProductionReadiness() {
  return runProductionReadinessTest();
}

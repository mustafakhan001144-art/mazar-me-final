/**
 * Mazar M&E database read-only health check.
 * Requires the existing Code.gs and the advanced Sheets service.
 * This does NOT create records, repair schema, install triggers or deploy.
 */
function checkMazarDatabase() {
  try {
    const cfg = config_();
    requireOwner_(cfg);
    const required = ['users','units','projects','inspections','findings',
      'letters','requests','receipts','tasks','reports','audit'];
    const result = readDb_(cfg.book, required);
    const db = result.db;
    const counts = Object.fromEntries(required.map(kind => [kind, db[kind].length]));
    const summary = {ok:true, mode:cfg.mode, schema:VERSION_, tablesChecked:required.length, counts};
    console.log('MAZAR M&E READ-ONLY DATABASE CHECK OK: ' + JSON.stringify(summary));
    return summary;
  } catch (error) {
    console.error('MAZAR M&E DATABASE CHECK FAILED: ' + (error.stack || String(error)));
    throw error;
  }
}

// Report capabilities only. Never log the pulled project, identifiers or property values.
import fs from 'node:fs';
const sources=fs.readdirSync('.').filter(f=>/\.(gs|js)$/.test(f)).map(f=>fs.readFileSync(f,'utf8'));
for(const symbol of ['MZ_BACKUPS','MZ_BACKUP_ERROR','MZ_LAST_BACKUP','MZ_EVIDENCE','MZ_FILES_FOLDER','createBackup_','backupNow_','validateBackup_','getActiveUser','getEffectiveUser','mzRequireStaff_']){
  console.log('Runtime references',symbol,sources.reduce((sum,s)=>sum+s.split(symbol).length-1,0));
}

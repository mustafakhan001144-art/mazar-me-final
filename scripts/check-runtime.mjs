// Report capabilities only. Never log the pulled project, identifiers or property values.
import fs from 'node:fs';
const sources=fs.readdirSync('.').filter(f=>/\.(gs|js)$/.test(f)).map(f=>fs.readFileSync(f,'utf8'));
for(const symbol of ['MZ_BACKUPS','MZ_BACKUP_ERROR','MZ_LAST_BACKUP','MZ_EVIDENCE','MZ_FILES_FOLDER','createBackup_','backupNow_','validateBackup_','getActiveUser','getEffectiveUser','mzRequireStaff_']){
  console.log('Runtime references',symbol,sources.reduce((sum,s)=>sum+s.split(symbol).length-1,0));
}

const authSymbols=['getActiveUser','getEffectiveUser','getTemporaryActiveUserKey','tokeninfo','openidconnect.googleapis.com','oauth2.googleapis.com/token','MAZAR_OAUTH','verifyIdToken','id_token'];
for(const name of authSymbols){
 console.log('Identity audit',name,sources.reduce((n,s)=>n+s.split(name).length-1,0));
}
for(const s of sources){
 for(const name of ['ucContext_','mzRequireStaff_','requireOwner_']){
   const i=s.indexOf('function '+name+'(');
   if(i<0)continue;
   const next=s.indexOf('\nfunction ',i+1);
   const code=s.slice(i,next<0?undefined:next);
   console.log('Identity function',name,'active',code.includes('getActiveUser'),'effective',code.includes('getEffectiveUser'),'fallback',/getActiveUser[^;]{0,130}getEffectiveUser/.test(code));
 }
}

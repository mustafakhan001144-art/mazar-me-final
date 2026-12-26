// Private Apps Script helper. The only entry point is the existing manager RPC.
function mzOfficeRead_(q) {
  const props = props_();
  function config(prefix) {
    const get = k => props.getProperty('MZ_' + prefix + '_' + k) || '';
    if (get('ENABLED') !== 'yes') return null;
    const url = get('URL').replace(/\/$/, ''), token = get('TOKEN');
    if (!/^https:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:\/[a-z0-9._~-]+)*$/i.test(url) ||
        !token || /[\r\n]/.test(token)) return null;
    return {url,token};
  }
  const archive = config('PAPERLESS'), inbox = config('N8N');
  const field = props.getProperty('MZ_PAPERLESS_AI_FIELD_ID') || '';
  const ai = !!archive && /^[1-9]\d{0,8}$/.test(field);
  if (q.op === 'mzSources') return {archive:!!archive,ai,inbox:!!inbox};
  const fromArchive = q.source === 'archive';
  const src = fromArchive ? archive : q.source === 'inbox' ? inbox : null;
  if (!src || typeof q.id !== 'string' || !/^[1-9]\d{0,9}$/.test(q.id)) return {error:'unavailable'};
  try {
    const endpoint = src.url + (fromArchive ? '/api/documents/'+q.id+'/' : '?id='+q.id);
    const res = UrlFetchApp.fetch(endpoint,{
      method:'get', followRedirects:false, validateHttpsCertificates:true, muteHttpExceptions:true,
      headers:{Accept:'application/json', Authorization:(fromArchive?'Token ':'Bearer ')+src.token}
    });
    if (res.getResponseCode() !== 200) return {error:'unavailable'};
    const raw = res.getContentText('UTF-8');
    if (raw.length > 2000000) return {error:'oversize'};
    const doc = JSON.parse(raw);
    if (String(doc.id) !== q.id || typeof doc.content !== 'string' || !doc.content.trim() ||
        doc.content.length > 1000000) return {error:'invalid'};
    const result = {id:q.id,source:q.source,source_pages:[{text:doc.content}]};
    if (fromArchive && ai && Array.isArray(doc.custom_fields)) {
      const suggestion = doc.custom_fields.find(item => String(item?.field) === field)?.value;
      if (typeof suggestion === 'string') result.suggestion = suggestion.slice(0,2000);
    }
    return result;
  } catch (_) {return {error:'unavailable'}}
}

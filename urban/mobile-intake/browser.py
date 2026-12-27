"""Run actual bundled Uppy with synthetic files; never use Apps Script or customer data."""
import os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(os.environ['V139_CANDIDATE'])
work=(base/'Workflow.html').read_text()
scripts=re.findall(r'<script>([\s\S]*?)</script>',work)
bundle=next(s for s in scripts if 'MZMobileQueue164' in s)
helper=re.search(r'(async function files\(e\)\{.*?\})async function open',work,re.S)[1]
for name in ['Workflow.html','UnifiedCenter.html']:
 s=(base/name).read_text()
 assert 'window.MZMobileQueue?.mount(s);' in s
 assert 'n.manager===true&&window.MZMobileQueue' in s
 assert 'a.Status==="چاپ شده"&&!n.readOnly' in s
 assert "serial:t.form.Form_Serial,date:i.value,answers:e,notes:r.value,files:await files(s)" in s
 assert s.count('MZMobileQueue164')==1
with sync_playwright() as pw:
 for engine in ('chromium','webkit'):
  b=getattr(pw,engine).launch(headless=True)
  for width in (390,1440):
   p=b.new_page(viewport={'width':width,'height':900})
   requests=[];errors=[]
   p.on('request',lambda r:requests.append(r.url));p.on('pageerror',lambda e:errors.append(str(e)))
   p.route('**/*',lambda route:route.abort())
   p.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><div><input id="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png"></div><div><input id="fallback" type="file" multiple></div>')
   p.add_script_tag(content=bundle);p.add_script_tag(content=helper+';window.testFiles=files;')
   p.evaluate("MZMobileQueue.mount(document.querySelector('#files'))")
   assert p.locator('.mz-upload-local').count()==1
   f=p.locator('#files')
   f.set_input_files({'name':'test.JPG','mimeType':'image/jpeg','buffer':b'\xff\xd8\xffsynthetic'})
   assert p.locator('.mz-upload-local li').count()==1
   f.set_input_files({'name':'test.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.0 synthetic'})
   assert p.locator('.mz-upload-local li').count()==2
   data=p.evaluate("testFiles(document.querySelector('#files'))")
   again=p.evaluate("testFiles(document.querySelector('#files'))")
   assert data==again and [x['name'] for x in data]==['test.JPG','test.pdf']
   f.set_input_files({'name':'third.png','mimeType':'image/png','buffer':b'\x89PNG\r\n\x1a\nsynthetic'})
   assert p.locator('.mz-upload-local li').count()==2 and 'پذیرفته نشد' in p.locator('[role=status]').inner_text()
   p.get_by_role('button',name='برداشتن test.pdf').click()
   f.set_input_files({'name':'photo.heic','mimeType':'image/heic','buffer':b'invalid'})
   assert p.locator('.mz-upload-local li').count()==1
   f.set_input_files({'name':'large.jpg','mimeType':'image/jpeg','buffer':b'\xff\xd8\xff'+b'x'*(10*1024*1024-2)})
   assert p.locator('.mz-upload-local li').count()==1
   p.evaluate("delete window.MZLocalUppy;MZMobileQueue.mount(document.querySelector('#fallback'))")
   p.locator('#fallback').set_input_files({'name':'fallback.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.0'})
   assert p.evaluate("testFiles(document.querySelector('#fallback'))")[0]['name']=='fallback.pdf'
   assert not [u for u in requests if u.startswith(('http://','https://'))],requests
   assert not errors,errors
   assert p.evaluate("MZMobileQueue.exportDraft({manager:false})") is False
   # JSON is a local download only; a non-manager cannot export.
   with p.expect_download() as downloaded:
    assert p.evaluate("MZMobileQueue.exportDraft({manager:true,form:{Form_Serial:'FRM-1405-0000',Status:'چاپ شده',privateField:'synthetic-secret'},template:{questions:[{id:'Q1',text:'Approved synthetic question',type:'text'}]},unrelated:'synthetic-secret'})") is True
   data=json.loads(Path(downloaded.value.path()).read_text())
   assert data['form']=={'Form_Serial':'FRM-1405-0000','Status':'چاپ شده'} and 'unrelated' not in data and len(data['template']['questions'])==1
   p.close()
  b.close()
print('PASS: real Uppy Core; cumulative native selection, duplicate-safe same payload retries, remove, two-file and byte caps, HEIC rejection, fallback, no network in Chromium/WebKit mobile and desktop')

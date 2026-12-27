#!/usr/bin/env python3
"""Build a private XLSForm from the exact authorized MAZAR staff form snapshot.
Never connects to Central, Google Sheets, or any production record. No automatic import.
"""
import argparse, hashlib, json, re
from pathlib import Path
from openpyxl import Workbook

KINDS={'score','text','number','yesno','check','metric','measurement','reconcile','document'}
STATES=[('answered','قابل بررسی'),('na','قابل تطبیق نیست'),('unverified','نیازمند تثبیت'),('skipped','رد شد (اختیاری)')]
DOC=[('reviewed','بررسی شد'),('copied','کاپی گرفتیم'),('missing','ارائه نشد'),('requested','درخواست شد')]
COPIES=[('paper','کاغذی'),('digital','دیجیتال'),('both','هردو')]
CHECK=[('full','مطابق / انجام شده'),('half','قسمی / ناقص'),('zero','عدم مطابقت / انجام نشده')]
YES=[('full','بلی'),('zero','نخیر')]
HEADER=['type','name','label','hint','required','relevant','constraint','constraint_message','default','readonly']
def form_source(snapshot):
 f=snapshot['form']; q=snapshot['template']['questions']; serial=f['Form_Serial']
 if snapshot.get('readOnly') or f.get('Status')!='چاپ شده': raise ValueError('Only a printed, authorized, incomplete form may be staged')
 if not isinstance(serial,str) or not re.fullmatch(r'FRM-[A-Za-z0-9-]{1,60}',serial): raise ValueError('Invalid form serial')
 if not isinstance(q,list) or not q or len(q)>150: raise ValueError('Invalid question bank')
 ids=set()
 for x in q:
  if not isinstance(x,dict) or not isinstance(x.get('id'),str) or not x['id'] or x['id'] in ids or not isinstance(x.get('text'),str) or not x['text'].strip():
   raise ValueError('Invalid/duplicate approved question')
  ids.add(x['id'])
  if x.get('type','score') not in KINDS:raise ValueError('Unrecognized type: manager approval required')
  if not isinstance(x.get('max',5),(int,float)) or not 0<x.get('max',5)<=1000:raise ValueError('Invalid approved maximum')
  limit=x.get('limit')
  if limit is not None and (not isinstance(limit,(int,float)) or not 0<limit<=1e15):raise ValueError('Invalid approved limit')
 return f,q,serial
def build(snapshot,out):
 f,questions,serial=form_source(snapshot)
 payload=json.dumps(questions,ensure_ascii=False,sort_keys=True,separators=(',',':'))
 digest=hashlib.sha256(payload.encode()).hexdigest()
 wb=Workbook();survey=wb.active;survey.title='survey';survey.append(HEADER)
 choices=wb.create_sheet('choices');choices.append(['list_name','name','label'])
 settings=wb.create_sheet('settings');settings.append(['form_title','form_id','version'])
 settings.append(['بازدید ساحوی • پیش‌نویس '+serial,'mazar_'+serial.lower().replace('-','_')+'_'+digest[:10],digest[:20]])
 def add(kind,name,label='',hint='',req='',rel='',constraint='',message='',default='',readonly=''):
  survey.append([kind,name,label,hint,req,rel,constraint,message,default,readonly])
 for name,rows in [('st_required',STATES[:3]),('st_optional',STATES),('doc',DOC),('copies',COPIES),('check',CHECK),('yes',YES)]:
  for key,label in rows:choices.append([name,key,label])
 add('text','form_serial','شماره فورم اصلی','فقط برای تطبیق، نه ثبت رسمی','yes',default=serial,readonly='yes')
 add('text','template_sha','نسخۀ سوالات','از سوالات منظورشده','yes',default=digest,readonly='yes')
 add('date','visit_date','تاریخ واقعی بازدید','','yes')
 add('geopoint','visit_gps','موقعیت ثبت‌شده در ساحه','اختیاری؛ دقت موقعیت نیز ثبت شود')
 add('text','notes','ملاحظات عمومی','پیش‌نویس؛ بررسی آمر الزامی',constraint='string-length(.) <= 1800')
 mapping=[]
 for ix,q in enumerate(questions,1):
  base='q_%03d'%ix; kind=q.get('type','score')
  rel=f"${{{base}_state}} = 'answered'"; pref=base+'_'
  add('begin_group',base,str(q['text']),hint=q.get('hint',''))
  add('select_one '+('st_optional' if q.get('optional') else 'st_required'),pref+'state','وضعیت بررسی','','yes')
  vmax=q.get('max',5);limit=q.get('limit',100 if q['id']=='p-plan' else 1e15)
  cap=f'. >= 0 and . <= {limit}'
  if kind=='document':
   add('select_one doc',pref+'doc','وضعیت سند','','yes',rel)
   add('select_one copies',pref+'copies','نوع کاپی گرفته‌شده','','yes',rel+f" and ${{{pref}doc}} = 'copied'")
  elif kind in ('metric','measurement','reconcile'):
   add('decimal',pref+'planned','مقدار پلان / مبنا','','' if kind=='measurement' else 'yes',rel,cap+(' and . > 0' if kind=='metric' else ''))
   add('decimal',pref+'actual','مقدار واقعی','','yes',rel,cap)
   add('text',pref+'unit','واحد مقدار','', 'yes' if q.get('unit')=='واحد کار' else '',rel,'string-length(.) <= 40',default=q.get('unit',''))
  elif kind in ('check','yesno'):
   add('select_one '+('check' if kind=='check' else 'yes'),pref+'value','نتیجه بررسی','','yes',rel)
  elif kind in ('score','number'):
   add('decimal',pref+'value','نمره / رقم','','yes',rel,f'. >= 0 and . <= {vmax}' if kind=='score' else cap)
  else:add('text',pref+'value','معلومات','','yes',rel,'string-length(.) <= 1200')
  refrel=rel
  # The canonical application validates mandatory references and the exact signed question bank at manager review.
  mandatory='yes' if q.get('evidenceRequired') else ''
  if kind=='document':
   refrel=rel+f" and (${{{pref}doc}} = 'reviewed' or ${{{pref}doc}} = 'copied')";mandatory='yes'
  elif kind in ('measurement','reconcile'):
   refrel=rel+f" and string-length(${{{pref}planned}}) > 0";mandatory='yes'
  add('text',pref+'reference','مرجع شاهد / سند','شماره، تاریخ یا مرجع',mandatory,refrel,'string-length(.) <= 1200')
  add('text',pref+'note','ملاحظات سوال','',constraint='string-length(.) <= 1200')
  add('end_group','')
  mapping.append({'prefix':pref,'questionId':q['id'],'type':kind,'max':vmax,'unit':q.get('unit',''),'optional':q.get('optional',False),'evidenceRequired':q.get('evidenceRequired',False)})
 add('image','photo_1','تصویر اول (اختیاری)','اصل عکس برای بررسی؛ حداکثر دو شاهد، ثبت رسمی جداگانه')
 add('image','photo_2','تصویر دوم (اختیاری)','اصل عکس برای بررسی')
 add('note','review','این فقط پیش‌نویس بررسی ساحوی است؛ ثبت در ODK به معنای ثبت رسمی، تأیید تخطی یا تکمیل بازدید MAZAR ASI نیست.')
 out=Path(out)
 if out.suffix.lower()!='.xlsx':raise ValueError('Output must be XLSX')
 for sheet in wb:
  for row in sheet.iter_rows():
   for cell in row:
    if isinstance(cell.value,str) and cell.value.startswith(('=','+','-','@')):cell.data_type='s'
 wb.save(out)
 manifest={'draft':True,'serial':serial,'templateSha256':digest,'fields':mapping,
           'reviewRequired':True,'source':'Exact authorized printed MAZAR form snapshot; no external connector'}
 out.with_suffix('.mapping.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
 return manifest
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('snapshot',help='Private authorized staff-form JSON');p.add_argument('output',help='Private XLSX output path');a=p.parse_args()
 build(json.loads(Path(a.snapshot).read_text(encoding='utf-8')),a.output)

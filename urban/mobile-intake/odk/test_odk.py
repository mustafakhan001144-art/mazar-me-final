import json,tempfile,unittest,sys
from pathlib import Path
from openpyxl import load_workbook
from odk import build
class Draft(unittest.TestCase):
 def test_mapping(self):
  with tempfile.TemporaryDirectory() as d:
   out=Path(d)/'draft.xlsx';src={'form':{'Form_Serial':'FRM-1405-0000','Status':'چاپ شده'},'template':{'questions':[
    {'id':'Q1','text':'هدف مصوب','type':'metric','max':5,'unit':'متر','evidenceRequired':True},
    {'id':'Q2','text':'اندازه','type':'measurement','max':5},
    {'id':'Q3','text':'سند','type':'document','max':5},
    {'id':'Q4','text':'=not formula','type':'check','max':5,'optional':True},
    {'id':'Q5','text':'توضیح','type':'text','max':5},
   ]}}
   m=build(src,out);w=load_workbook(out);q=list(w['survey'].values)
   self.assertEqual(w.sheetnames,['survey','choices','settings'])
   self.assertEqual([x['questionId'] for x in m['fields']],['Q1','Q2','Q3','Q4','Q5'])
   self.assertEqual(json.loads(out.with_suffix('.mapping.json').read_text())['templateSha256'],m['templateSha256'])
   self.assertTrue(any(x[1]=='visit_gps' and x[0]=='geopoint' for x in q))
   self.assertEqual(sum(x[0]=='image' for x in q),2)
   self.assertTrue(any(x[1]=='q_001_planned' and 'and . > 0' in x[6] for x in q))
   self.assertTrue(any(x[1]=='q_003_reference' and "'reviewed'" in x[5] for x in q))
   self.assertTrue(any(x[1]=='q_004_state' and x[0]=='select_one st_optional' for x in q))
   self.assertTrue(all(c.data_type!='f' for row in w['survey'] for c in row))
   self.assertTrue(m['reviewRequired'])
 def test_refuses_unapproved(self):
  with tempfile.TemporaryDirectory() as d:
   src={'form':{'Form_Serial':'FRM-1405-0000','Status':'نتیجه ثبت شد'},'template':{'questions':[]}}
   with self.assertRaises(ValueError):build(src,Path(d)/'no.xlsx')
if __name__=='__main__':unittest.main()

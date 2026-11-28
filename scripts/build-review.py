"""Usage: python scripts/build-review.py VERIFIED.zip NEW_DIRECTORY"""
from pathlib import Path
import hashlib, json, sys, zipfile

archive, output = map(Path, sys.argv[1:])
repo = Path(__file__).resolve().parents[1]
assert hashlib.sha256(archive.read_bytes()).hexdigest() == '054b9ccbd5f6a6085cf04d4077ea62cbfd536a42334695d147687485308b3843', 'Unexpected recovery archive'
output.mkdir(exist_ok=False, parents=True)
with zipfile.ZipFile(archive) as z:
    for name in z.namelist():
        folder, filename = name.split(chr(92))
        if folder != 'HEAD' or filename.startswith('.'):
            continue
        data = z.read(name)
        assert data == z.read('VERSION_69'+chr(92)+filename)
        (output/filename).write_bytes(data)
for src, dest in [('StaffWorkflow.gs','StaffWorkflow.js'),('OfficeOps.gs','OfficeOps.js'),('UnifiedCenter.html','UnifiedCenter.html'),('Workflow.html','Workflow.html')]:
    (output/dest).write_bytes((repo/src).read_bytes())
for filename, pairs in {
    'MazarProductionCore.js':[("out('WorkflowHub'", "out('Workflow'")],
    'WorkflowHubServer.js':[("ctx.user.role === 'leadership' || workflowHubCanCompleteForm_(ctx,form)", "ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx,form)"),("workflowHubCanCompleteForm_(ctx, form) || ctx.user.role === 'leadership'", "ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx, form)")]
}.items():
    p=output/filename
    s=p.read_text(encoding='utf-8')
    for old,new in pairs:
        assert s.count(old)==1, 'Recovered source drift'
        s=s.replace(old,new)
    p.write_bytes(s.encode())

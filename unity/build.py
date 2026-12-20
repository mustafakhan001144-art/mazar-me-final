"""Build the one installable archive from a clean, committed integration tree."""
from pathlib import Path
from hashlib import sha256
import json, subprocess, zipfile

root=Path(__file__).resolve().parents[1]
src='recovery/apps-script-editor/'
base='1f8cf085ce44f7459811aa84f0be0999d55bf4b5'
def git(*args):
    return subprocess.check_output(['git',*args],cwd=root)
def digest(data):
    return sha256(data).hexdigest()
files=git('ls-files',src,'unity').decode().splitlines()
assert not git('status','--porcelain','--',src,'unity'), 'Commit the tested source and checklist first'
payload={p.removeprefix('unity/') if p.endswith(('.ps1','.md')) else p:(root/p).read_bytes() for p in files if p!='unity/build.py'}
baseline={p[len(src):]:digest(git('show',base+':'+p).replace(b'\r\n',b'\n')) for p in git('ls-tree','-r','--name-only',base,src).decode().splitlines()}
manifest=dict(version='UNITY-ASI-FINAL-1',source=git('rev-parse','HEAD').decode().strip(),base=base,
              productionApproved=False,sourceDirectory=src,baseline=baseline,
              dependencies=['PowerShell 7.2+','Node 22+','Python 3.10+ with Playwright and Chromium','Optional authenticated @google/clasp 3.4.1 for guarded source sync'],
              sha256={path:digest(data) for path,data in payload.items()})
payload['manifest.json']=json.dumps(manifest,indent=2,sort_keys=True).encode()
out=root.parent/'UNITY-ASI-FINAL-IMPLEMENTED.zip'
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED) as z:
    for k,v in sorted(payload.items()):
        z.writestr(zipfile.ZipInfo(k,(2026,12,21,0,0,0)),v,compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(out) as z:
    assert not z.testzip()
    assert all(digest(z.read(k))==h for k,h in json.loads(z.read('manifest.json'))['sha256'].items())
print(out, digest(out.read_bytes()))

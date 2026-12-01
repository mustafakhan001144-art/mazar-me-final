"""Usage: python scripts/build-review.py VERIFIED.zip NEW_DIRECTORY"""
from pathlib import Path
import hashlib, json, sys, zipfile

if not __debug__:
    raise RuntimeError("Run with Python checks enabled")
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
overlays = {
    'StaffWorkflow.gs': 'StaffWorkflow.js',
    'OfficeOps.gs': 'OfficeOps.js',
    'UnifiedCenter.html': 'UnifiedCenter.html',
    'Workflow.html': 'Workflow.html',
    **{f'server/{name}.gs': f'{name}.js' for name in (
        'MazarProductionCore', 'WorkflowHubServer', 'MazarGeoMaps', 'MazarNotifySpatial'
    )},
}
for src, dest in overlays.items():
    if not (output / dest).is_file():
        raise ValueError('Missing recovered source ' + dest)
    (output / dest).write_bytes((repo / src).read_bytes())

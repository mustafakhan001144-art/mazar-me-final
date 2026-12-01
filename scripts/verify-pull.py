"""Compare a clean clasp pull to either recovered HEAD or the assembled candidate."""
import hashlib
import sys
import zipfile
from pathlib import Path

expected, pulled = map(Path, sys.argv[1:])
def tree(items):
    result = {}
    for name, data in items:
        path = Path(name)
        if path.name.startswith('.') or path.suffix not in {'.html','.js','.gs','.json'}:
            continue
        key = str(path.with_suffix('.js') if path.suffix == '.gs' else path)
        if key in result:
            raise ValueError('Duplicate Apps Script filename ' + key)
        result[key] = data
    return result

def directory(path):
    return tree((str(f.relative_to(path)), f.read_bytes()) for f in path.rglob('*') if f.is_file())

if expected.suffix == '.zip':
    if hashlib.sha256(expected.read_bytes()).hexdigest() != '054b9ccbd5f6a6085cf04d4077ea62cbfd536a42334695d147687485308b3843':
        sys.exit('Unexpected recovery archive')
    with zipfile.ZipFile(expected) as z:
        baseline = tree((n.split(chr(92),1)[1],z.read(n)) for n in z.namelist() if n.startswith('HEAD'+chr(92)))
else:
    baseline = directory(expected)
actual = directory(pulled)
changes = sorted(k for k in baseline.keys() | actual.keys() if baseline.get(k) != actual.get(k))
if not baseline or changes:
    sys.exit('Runtime mismatch: ' + ', '.join(changes))
print('Verified',len(actual),'runtime files')

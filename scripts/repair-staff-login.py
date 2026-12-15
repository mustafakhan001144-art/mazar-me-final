from pathlib import Path
from sys import argv

def script(name):
    candidates = [Path(name + suffix) for suffix in (".js", ".gs")]
    matching = [p for p in candidates if p.is_file()]
    if len(matching) != 1:
        raise SystemExit(f"Expected exactly one {name}")
    return matching[0]

core = script("MazarProductionCore")
login = script("StaffGoogleSignIn")
source = core.read_text(encoding="utf-8")
old = """if (params.staffLogin === '1') return mzStaffOAuthStart_();
    if (params.state && (params.code || params.error)) return mzStaffOAuthCallback_(params);"""
new = """if (params.staffLogin === '1' || (params.state && (params.code || params.error))) return mzStaffOAuthPage_(params);"""
if source.count(old) != 1 or "function mzStaffOAuthPage_(" in login.read_text(encoding="utf-8"):
    raise SystemExit("Unexpected OAuth route")
login.write_bytes((Path(argv[1]) / "server/StaffGoogleSignIn.gs").read_bytes())
core.write_text(source.replace(old, new), encoding="utf-8")

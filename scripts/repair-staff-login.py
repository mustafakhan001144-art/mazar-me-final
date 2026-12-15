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
source = login.read_text(encoding="utf-8")
if "return mzStaffOAuthPage_(params);" not in core.read_text(encoding="utf-8"):
    raise SystemExit("Expected the V112 OAuth route")
old = "  mzStaffOAuthCheck_(clientId && clientSecret, 'CONFIG');"
old_help = "      CONFIG:'تنظیمات ورود گوگل در Apps Script کامل نیست.',"
if source.count(old) != 1 or source.count(old_help) != 1:
    raise SystemExit("Expected the V112 configuration diagnostic")
new = (Path(argv[1]) / "server/StaffGoogleSignIn.gs").read_text(encoding="utf-8")
start = new.index("  mzStaffOAuthCheck_(clientId || clientSecret,")
end = new.index("  mzStaffOAuthCheck_(/", start)
help_start = new.index("      'CONFIG-BOTH':")
help_end = new.index("      'CLIENT-ID':", help_start)
patched = source.replace(old, new[start:end].rstrip()).replace(old_help, new[help_start:help_end].rstrip())
if patched != new:
    raise SystemExit("Live and reviewed staff sign-in sources differ beyond the expected diagnostic change")
login.write_text(patched, encoding="utf-8")

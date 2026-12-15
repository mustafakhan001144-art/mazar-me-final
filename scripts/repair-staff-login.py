from pathlib import Path
from sys import argv

def script(name):
    matching = [p for p in (Path(name + ".js"), Path(name + ".gs")) if p.is_file()]
    if len(matching) != 1:
        raise SystemExit(f"Expected exactly one {name}")
    return matching[0]

login = script("StaffGoogleSignIn")
source = login.read_text(encoding="utf-8")
reviewed = (Path(argv[1]) / "server/StaffGoogleSignIn.gs").read_text(encoding="utf-8")
old_id = "  const clientId = String(properties.getProperty('MZ_STAFF_OAUTH_CLIENT_ID') || '').trim();"
start = reviewed.index("  const configuredClientId =")
end = reviewed.index("  const clientSecret =", start)
if source.count(old_id) != 1 or "'CONFIG-ID':" not in source:
    raise SystemExit("Expected the V113 staff OAuth configuration")
updated = source.replace(old_id, reviewed[start:end].rstrip())
updated = "".join(line for line in updated.splitlines(keepends=True)
                  if "'CONFIG-BOTH'" not in line and "'CONFIG-ID'" not in line)
if updated != reviewed:
    raise SystemExit("Live and reviewed staff sign-in sources differ beyond the expected Client ID change")
login.write_text(updated, encoding="utf-8")

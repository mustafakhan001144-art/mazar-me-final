"""Read-only local health/scope gate. Never print tokens or letter content."""
import os
import ipaddress
import json
import subprocess
from pathlib import Path


def docker(*args, secret_input=None):
    result = subprocess.run(["docker", *args], input=secret_input, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise ValueError("Docker readiness command failed")
    return result.stdout.strip()


def check_ports(ports):
    for bindings in (ports or {}).values():
        for binding in bindings or []:
            if not ipaddress.ip_address(binding["HostIp"]).is_loopback:
                raise ValueError("Non-loopback service port")


def service(network, alias, ids):
    matches = []
    for cid in ids:
        nets = json.loads(docker("inspect", "--format", "{{json .NetworkSettings.Networks}}", cid))
        if alias in (nets.get(network, {}).get("Aliases") or []):
            if list(nets) != [network]:
                raise ValueError("Service is attached to another network")
            check_ports(json.loads(docker("inspect", "--format", "{{json .NetworkSettings.Ports}}", cid)))
            matches.append(cid)
    if len(matches) != 1:
        raise ValueError("Expected exactly one isolated " + alias + " service")
    return matches[0]


PROBE = r"""
import json, sys, urllib.request
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
payload = json.load(sys.stdin)
for token in payload["tokens"]:
    req = urllib.request.Request("http://paperless:8000/api/tags/?page_size=1",
                                 headers={"Authorization": "Token " + token})
    try:
        with opener.open(req, timeout=15) as result:
            data = json.load(result)
        assert isinstance(data.get("results"), list)
    except Exception:
        sys.exit("Paperless restricted token or API readiness failed")
try:
    with opener.open("http://ollama:11434/api/tags", timeout=15) as result:
        names = {m["name"] for m in json.load(result)["models"]}
    assert {"qwen3:8b", "minicpm-v:latest"} <= names
except Exception:
    sys.exit("Required local models not available")
print("Read-only API and model checks passed")
"""


def main():
    network = os.environ.get("MZ_PRIVATE_NETWORK", "")
    tokens = [os.environ.get(k, "") for k in ("MZ_AI_TOKEN", "MZ_GPT_TOKEN")]
    if os.environ.get("MZ_REVIEW_SCOPE_CONFIRMED") != "YES":
        raise ValueError("Manager must confirm isolated review-only archive and least-privilege tokens")
    if not network or not all(tokens) or tokens[0] == tokens[1]:
        raise ValueError("Missing or identical service credentials")
    p = Path(os.environ.get("MZ_AI_ADMIN_FILE", ""))
    if not p.is_absolute() or p.is_symlink() or not p.is_file() or p.stat().st_mode & 0o077:
        raise ValueError("Admin password file must be private")
    if docker("network", "inspect", "--format", "{{.Internal}}", network) != "true":
        raise ValueError("Network is not internal")
    ids = docker("ps", "-q", "--filter", "network=" + network).splitlines()
    paperless = service(network, "paperless", ids)
    service(network, "ollama", ids)
    langs = docker("exec", paperless, "tesseract", "--list-langs").splitlines()
    if not {"fas", "pus", "eng"} <= set(langs):
        raise ValueError("Dari/Pashto/English OCR data not installed")
    print(docker("exec", "-i", paperless, "python3", "-c", PROBE,
                 secret_input=json.dumps({"tokens": tokens})))
    print("Network, loopback ports and OCR checks passed; no records changed.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError):
        # A generic failure prevents accidental disclosure from unexpected exception text.
        raise SystemExit("Preflight failed: verify review scope, private ports/network, tokens, OCR and models.")

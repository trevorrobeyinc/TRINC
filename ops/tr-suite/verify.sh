#!/usr/bin/env bash
#
# verify.sh — checks that every TR-suite component in ops/tr-suite/manifest.json
# is wired to this monorepo: source present, deployed build == source build,
# MCP registrations resolve, no nested repos, no secrets tracked, and the three
# bridges' Unix-socket pieces in step (bridges-uds, 2026-11-24): helper and
# client-block copies identical, one socket path rule in every client, a
# bridges-uds build of the vault bridge, an executable deployed stdio proxy;
# and SearXNG's socket pieces (2026-12-01): a launcher that binds only AF_UNIX,
# a unit that runs it, staged and live copies equal to the repo, no TCP proxy.
#
# Read-only. Safe to run any time, from any directory:
#   bash /Users/myhome/TRINC/ops/tr-suite/verify.sh
#
# Env overrides: VAULT (default "$HOME/My Digital Garden").
# Exit 0 = no FAIL (WARN/SKIP allowed), 1 = at least one FAIL.

set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export REPO
export VAULT="${VAULT:-$HOME/My Digital Garden}"

exec python3 - "$@" <<'PY'
import hashlib, json, os, re, subprocess, sys

repo = os.environ["REPO"]
vault = os.environ["VAULT"]
home = os.path.expanduser("~")
fails = warns = 0

def say(level, msg):
    global fails, warns
    if level == "FAIL": fails += 1
    if level == "WARN": warns += 1
    print(f"[{level}] {msg}")

def expand(p):
    return p.replace("$HOME", home).replace("${HOME}", home).replace("$VAULT", vault)

def sha(p):
    with open(p, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()

def git(*args):
    return subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True)

CANON_REPO = "/Users/myhome/TRINC"
on_mac = sys.platform == "darwin"
m = json.load(open(os.path.join(repo, "ops/tr-suite/manifest.json")))
plugins_dir = os.path.join(vault, ".obsidian/plugins")
vault_ok = os.path.isdir(plugins_dir)
if not vault_ok:
    say("SKIP", f"vault plugins dir not reachable ({plugins_dir}); deploy-drift checks skipped")

print("== Obsidian plugins")
for p in m["obsidian_plugins"]:
    pid = p["id"]
    if "external" in p:
        loc = expand(p["external"])
        say("PASS" if os.path.isdir(loc) else "WARN", f"{pid}: external by design at {loc}")
        continue
    src = os.path.join(repo, p["source"])
    if not os.path.isdir(src):
        hint = p.get("external_until_absorbed")
        say("WARN" if hint else "FAIL", f"{pid}: source missing at {p['source']}" + (f" (still at {expand(hint)})" if hint else ""))
        continue
    try:
        mid = json.load(open(os.path.join(src, "manifest.json")))["id"]
        say("PASS" if mid == pid else "FAIL", f"{pid}: manifest id = {mid}")
    except Exception as e:
        say("FAIL", f"{pid}: unreadable manifest.json ({e})")
    if not vault_ok or p.get("deployed") is False:
        continue
    dep = os.path.join(plugins_dir, pid)
    if not os.path.exists(dep):
        say("WARN", f"{pid}: not installed in vault")
        continue
    # Production deploy model (manifest.json "deploy_model"): a deploy target is a real copy,
    # or at most a link back INTO this repo. A link anywhere else is a second source of truth.
    if os.path.islink(dep) and not os.path.realpath(dep).startswith(os.path.realpath(repo) + os.sep):
        say("FAIL", f"{pid}: vault entry is a symlink OUTSIDE the repo ({os.path.realpath(dep)}) — redeploy from source")
    if os.path.isdir(os.path.join(dep, ".git")):
        say("FAIL", f"{pid}: deploy target holds a dev .git — history belongs in the monorepo")
    build = os.path.join(src, p["build"])
    live = os.path.join(dep, p["build"])
    if not os.path.isfile(build):
        say("WARN", f"{pid}: no local build at {p['source']}/{p['build']} (run npm run build)")
    elif os.path.realpath(build) == os.path.realpath(live):
        say("PASS", f"{pid}: vault entry links to repo source")
    elif os.path.isfile(live) and sha(build) == sha(live):
        say("PASS", f"{pid}: deployed build matches source build")
    else:
        say("FAIL", f"{pid}: deployed build DRIFTED from source — redeploy")
    for f in p.get("deploy_files", []):
        if f == p["build"]:
            continue
        a, b = os.path.join(src, f), os.path.join(dep, f)
        if os.path.isfile(a) and os.path.isfile(b) and sha(a) != sha(b):
            say("FAIL", f"{pid}: deployed {f} DRIFTED from source — redeploy")
    for x in p.get("extra_deploy", []):
        a, b = os.path.join(repo, x["from"]), os.path.join(dep, x["to"])
        if os.path.isfile(a) and os.path.isfile(b):
            say("PASS" if sha(a) == sha(b) else "FAIL", f"{pid}: {x['to']} {'matches' if sha(a) == sha(b) else 'DRIFTED from'} {x['from']}")

print("== Retired plugins")
# Tombstones (manifest "retired_plugins", 2026-12-01): a retired id must not come back as a registered plugin or
# as a source folder, and a copy still installed in the vault is reported with the reason it may still be there.
active_ids = {p["id"] for p in m["obsidian_plugins"]}
for r in m.get("retired_plugins", []):
    rid = r["id"]
    if rid in active_ids:
        say("FAIL", f"{rid}: retired {r['retired']} (merged into {r['merged_into']}) but listed again under obsidian_plugins")
    elif os.path.isdir(os.path.join(repo, r["former_source"])):
        say("FAIL", f"{rid}: retired {r['retired']}, but its old source folder {r['former_source']} is back")
    elif vault_ok and os.path.exists(os.path.join(plugins_dir, rid)):
        say("WARN", f"{rid}: retired {r['retired']} (merged into {r['merged_into']}), still installed in the vault: {r['until']}")
    else:
        say("PASS", f"{rid}: retired {r['retired']} (merged into {r['merged_into']}), absent")

print("== Bridges")
for b in m["bridges"]:
    src = os.path.join(repo, b["source"])
    ok = os.path.isdir(src) and (not b.get("entry") or os.path.isfile(os.path.join(src, b["entry"])))
    say("PASS" if ok else "FAIL", f"{b['id']}: {b['source']}")
    for lo in b.get("local_only", []):
        r = git("check-ignore", "-q", os.path.join(b["source"], lo))
        say("PASS" if r.returncode == 0 else "FAIL", f"{b['id']}: {lo} is git-ignored")

print("== Bridge browser guard")
# The three bridges (vault-bridge.sock, command-center.sock, viz-studio.sock) refuse browser-originated
# requests before auth with one helper, kept as three byte-identical copies (each bridge is its own
# deployable). Added 2026-10-24; the messages named :8798/:8799/:8800 until bridges-uds (2026-11-24).
guards = [
    "Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/browserGuard.ts",
    "Claude/obsidian-command-center/src/bridge/browser-guard.ts",
    "Claude/obsidian-viz-studio/src/bridge/browser-guard.ts",
]
missing = [g for g in guards if not os.path.isfile(os.path.join(repo, g))]
for g in missing:
    say("FAIL", f"browser guard missing: {g}")
if not missing:
    same = len({sha(os.path.join(repo, g)) for g in guards}) == 1
    say("PASS" if same else "FAIL",
        "browser guard copies are byte-identical" if same else "browser guard copies DIFFER — keep the three in step")
for path_, label in [
    ("Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/httpCommon.ts", "vault bridge (vault-bridge.sock)"),
    ("Claude/obsidian-command-center/src/bridge/mcp-bridge-server.ts", "Command Center bridge (command-center.sock)"),
    ("Claude/obsidian-viz-studio/src/bridge/bridge-server.ts", "Viz Studio bridge (viz-studio.sock)"),
]:
    full = os.path.join(repo, path_)
    text = open(full).read() if os.path.isfile(full) else ""
    wired = "refuseBrowserRequest(req.headers" in text and "Access-Control-Allow-Origin" not in text
    say("PASS" if wired else "FAIL", f"{label} runs the browser guard and sends no CORS headers")

print("== Bridge sockets (bridges-uds)")
# Since 2026-11-24 the three bridges serve plain HTTP/1.1 on Unix sockets in <home>/.local/state/trinc/run and
# listen on no TCP port. The pieces below must stay in step; nothing here reads the run directory.
# (a) The server helper: one file, three byte-identical copies (the same pattern as the browser guard).
helpers = [
    "Claude/obsidian-command-center/src/bridge/uds-listener.ts",
    "Claude/obsidian-viz-studio/src/bridge/uds-listener.ts",
    "Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/udsListener.ts",
]
missing = [h for h in helpers if not os.path.isfile(os.path.join(repo, h))]
for h in missing:
    say("FAIL", f"socket helper missing: {h}")
if not missing:
    same = len({sha(os.path.join(repo, h)) for h in helpers}) == 1
    say("PASS" if same else "FAIL",
        "socket helper copies are byte-identical" if same else "socket helper copies DIFFER — keep the three in step")

# (b) The JavaScript clients carry one block, "bridges-uds client v1": the text between its BEGIN and END lines
# must be byte-identical in every file below. A file without the block is named. The SearXNG connector joined on
# 2026-12-01 as the fifth copy; the block's own header still names the first four (it changes, in every copy at
# once, only when the block itself changes), so this list is the authority.
BLOCK_BEGIN, BLOCK_END = b"// BEGIN bridges-uds client v1", b"// END bridges-uds client v1"
block_files = [
    "Copilot-Everything/bridges/openclaw-stdio-proxy/index.mjs",
    "Copilot-Everything/bridges/obsidian-stdio-adapter/index.mjs",
    "Trevor Robey Intelligence Network Citations/openclaw-bridge/mcp/base-mcp.js",
    "Copilot-Everything/scripts/mcp-health-check.js",
    "Claude/searxng-search-mcp/src/searxng-socket.js",
]
blocks = {}
for rel in block_files:
    full = os.path.join(repo, rel)
    if not os.path.isfile(full):
        say("FAIL", f"client v1 block: {rel} is missing"); continue
    lines = open(full, "rb").read().split(b"\n")
    begins = [i for i, line in enumerate(lines) if line == BLOCK_BEGIN]
    ends = [i for i, line in enumerate(lines) if line == BLOCK_END]
    if not begins and not ends:
        say("FAIL", f"client v1 block: {rel} lacks the block (paste it verbatim between its BEGIN and END lines)")
    elif len(begins) != 1 or len(ends) != 1 or ends[0] < begins[0]:
        say("FAIL", f"client v1 block: {rel} has {len(begins)} BEGIN and {len(ends)} END line(s); want one of each, BEGIN first")
    else:
        blocks[rel] = b"\n".join(lines[begins[0] + 1:ends[0]])
if len(blocks) > 1:
    digests = {rel: hashlib.sha256(text).hexdigest()[:12] for rel, text in blocks.items()}
    same = len(set(digests.values())) == 1
    say("PASS" if same else "FAIL",
        f"client v1 block is byte-identical in the {len(blocks)} files that carry it" if same
        else "client v1 block DIFFERS (" + ", ".join(f"{rel} {d}" for rel, d in digests.items()) + ") — paste it verbatim")

# (c) One socket path rule in every client: <home>/.local/state/trinc/run/<name>. Each client spells the four
# path segments and its socket names as string literals; the adapter (Claude's door to Command Center and Viz
# Studio) must not name the vault bridge's socket at all. The engine's name may sit in base-mcp.js or in its
# caller obsidian-bridge-mcp/index.js; the launcher's in any of its src/ files.
SEGMENTS = [".local", "state", "trinc", "run"]
def literal(text, word):
    return re.search(r"([\"'])" + re.escape(word) + r"\1", text) is not None
launcher_src = "Claude/obsidian-bridge-launcher/src"
launcher_files = sorted(
    os.path.relpath(os.path.join(d, fn), repo)
    for d, _, files in os.walk(os.path.join(repo, launcher_src))
    for fn in files
    if fn.endswith(".ts") and not fn.endswith((".test.ts", ".spec.ts"))
)
engine_mcp = "Trevor Robey Intelligence Network Citations/openclaw-bridge/mcp"
path_rule = [
    ("stdio adapter", ["Copilot-Everything/bridges/obsidian-stdio-adapter/index.mjs"],
     ["command-center.sock", "viz-studio.sock"], ["vault-bridge.sock"]),
    ("stdio proxy", ["Copilot-Everything/bridges/openclaw-stdio-proxy/index.mjs"],
     ["command-center.sock", "viz-studio.sock"], []),
    ("Copilot fork udsClient.ts", ["Copilot-Everything/repos/obsidian-copilot-mcp-v4/src/mcp/udsClient.ts"],
     ["vault-bridge.sock", "command-center.sock", "viz-studio.sock"], []),
    ("engine base-mcp.js", [f"{engine_mcp}/base-mcp.js", f"{engine_mcp}/obsidian-bridge-mcp/index.js"],
     ["vault-bridge.sock"], []),
    (f"bridge launcher ({launcher_src})", launcher_files, ["vault-bridge.sock"], []),
    ("SearXNG connector", ["Claude/searxng-search-mcp/src/searxng-socket.js"],
     ["searxng.sock"], ["vault-bridge.sock", "command-center.sock", "viz-studio.sock"]),
]
for label, rels, names, forbidden in path_rule:
    present = [r for r in rels if os.path.isfile(os.path.join(repo, r))]
    if not present:
        say("FAIL", f"socket path rule: {label}: source missing"); continue
    text = "\n".join(open(os.path.join(repo, r), encoding="utf-8", errors="replace").read() for r in present)
    problems = []
    lacking = [w for w in SEGMENTS + names if not literal(text, w)]
    if lacking:
        problems.append("lacks the literal(s) " + ", ".join(f'"{w}"' for w in lacking))
    named = [w for w in forbidden if w in text]
    if named:
        problems.append("names " + ", ".join(named) + ", which it must never reach")
    say("FAIL" if problems else "PASS",
        f"socket path rule: {label}: " + ("; ".join(problems) if problems else "run-dir segments and " + ", ".join(names)))

# (d) The vault bridge runs from its dist, built in place in its package (deploy.sh does not deploy it). A dist
# from before bridges-uds still carries the TCP listener and the old socket path: the launcher refuses it.
vb = next((b for b in m["bridges"] if b["id"] == "obsidian-copilot-bridge"), None)
if vb is None:
    say("FAIL", "manifest.json has no obsidian-copilot-bridge bridge entry")
else:
    pkg = os.path.join(repo, vb["source"])
    dist = os.path.join(pkg, "dist")
    problems = []
    if not os.path.isfile(os.path.join(dist, "server", "udsListener.js")):
        problems.append("dist lacks server/udsListener.js")
    if os.path.lexists(os.path.join(dist, "server", "httpTransport.js")):
        problems.append("dist still holds server/httpTransport.js (the removed TCP listener)")
    built, src_index = os.path.join(dist, "index.js"), os.path.join(pkg, "src", "index.ts")
    if not os.path.isfile(built):
        problems.append("dist has no index.js")
    elif os.path.isfile(src_index) and os.path.getmtime(built) < os.path.getmtime(src_index):
        problems.append("dist/index.js is older than src/index.ts")
    say("FAIL" if problems else "PASS", "obsidian-copilot-bridge: " + (
        "; ".join(problems) + f" — run `rm -rf dist && npm run build` in {vb['source']}" if problems
        else "dist is a bridges-uds build (server/udsListener.js, no server/httpTransport.js, index.js newer than src/index.ts)"))

# (e) opencode execs the deployed stdio proxy directly, so it must stay executable. deploy.sh keeps a source's
# executable bit since bridges-uds; before that it wrote every file 0644.
PROXY_SRC = "Copilot-Everything/bridges/openclaw-stdio-proxy/index.mjs"
cp = next((p for p in m["obsidian_plugins"] if p["id"] == "copilot"), {})
xd = next((x for x in cp.get("extra_deploy", []) if x["from"] == PROXY_SRC), None)
if xd is None:
    say("FAIL", f"manifest.json: copilot has no extra_deploy entry for {PROXY_SRC}")
elif not vault_ok:
    say("SKIP", "deployed stdio proxy not checked (vault plugins dir not reachable)")
else:
    live = os.path.join(plugins_dir, cp["id"], xd["to"])
    if not os.path.isfile(live):
        say("WARN", f"copilot: {xd['to']} is not deployed")
    else:
        mode = os.stat(live).st_mode & 0o777
        src = os.path.join(repo, PROXY_SRC)
        src_mode = f"{os.stat(src).st_mode & 0o777:04o}" if os.path.isfile(src) else "missing"
        ok = bool(mode & 0o100)
        say("PASS" if ok else "FAIL", f"copilot: deployed {xd['to']} " + (
            f"is executable ({mode:04o})" if ok
            else f"is NOT executable ({mode:04o}; source {src_mode}): opencode execs it directly — redeploy with deploy.sh, which keeps the source's executable bit"))

print("== SearXNG socket (2026-12-01)")
# SearXNG answers only on <home>/.local/state/trinc/run/searxng.sock (record: ops/security/searxng-uds-2026-12-01.md).
# launchd runs searxng-uds.py, which binds AF_UNIX and nothing else; the TCP upstream (8890) and its HTTPS proxy
# (8891) are retired. Live health is `node ops/tr-suite/uds-health.mjs searxng`; nothing here reads the run directory.
import plistlib
sx = "Claude/searxng-search-mcp/searxng"
launcher = os.path.join(repo, sx, "searxng-uds.py")
if not os.path.isfile(launcher):
    say("FAIL", f"SearXNG launcher missing: {sx}/searxng-uds.py")
else:
    text = open(launcher, encoding="utf-8").read()
    problems = []
    if "socket.AF_UNIX" not in text:
        problems.append("does not bind socket.AF_UNIX")
    if "AF_INET" in text:
        problems.append("names AF_INET")
    lacking = [w for w in SEGMENTS + ["searxng.sock"] if not literal(text, w)]
    if lacking:
        problems.append("lacks the literal(s) " + ", ".join(f'"{w}"' for w in lacking))
    if "fd=" not in text or "make_server(" not in text:
        problems.append("does not hand its bound socket to make_server(fd=...)")
    say("FAIL" if problems else "PASS",
        "SearXNG launcher: " + ("; ".join(problems) if problems else "binds only AF_UNIX at <run>/searxng.sock and hands Werkzeug the bound socket"))
tpl = os.path.join(repo, sx, "com.trevorrobey.searxng.plist.template")
try:
    unit = plistlib.loads(open(tpl, "rb").read())
    want = ["__HOME__/.local/share/searxng/venv/bin/python", "-I", "-u", "__HOME__/.local/share/searxng/searxng-uds.py"]
    ok = unit.get("ProgramArguments") == want and unit.get("Umask") == 63
    say("PASS" if ok else "FAIL", "SearXNG unit template " + (
        "runs the staged launcher (-I -u) with Umask 63" if ok
        else f"is not the socket launcher: ProgramArguments={unit.get('ProgramArguments')} Umask={unit.get('Umask')}"))
except Exception as e:
    unit = None
    say("FAIL", f"SearXNG unit template unreadable: {e}")
ex = open(os.path.join(repo, sx, "settings.example.yml"), encoding="utf-8").read()
server = re.search(r"^server:\n((?:[ #].*\n|\n)+)", ex, re.M)
block = server.group(1) if server else ""
ok = re.search(r'^  bind_address: "unix://__HOME__/\.local/state/trinc/run/searxng\.sock"$', block, re.M) and not re.search(r"^  port:", block, re.M)
say("PASS" if ok else "FAIL", "settings.example.yml " + ("binds the socket and names no port" if ok else "server block is not socket-only (bind_address unix://…/searxng.sock, no port)"))
gone = [p for p in ("Copilot-Everything/scripts/searxng-tls-proxy.mjs", "Copilot-Everything/scripts/install-tls-proxies.sh")
        if os.path.exists(os.path.join(repo, p))]
say("FAIL" if gone else "PASS", "retired SearXNG TCP proxy " + (f"is back: {', '.join(gone)}" if gone else "and its installer are gone from the repo"))
stale = []
for d, _, files in os.walk(os.path.join(repo, "Claude/searxng-search-mcp/src")):
    for fn in files:
        t = open(os.path.join(d, fn), encoding="utf-8", errors="replace").read()
        if re.search(r"searxngBaseUrl|127\.0\.0\.1:889[01]|localhost:889[01]", t):
            stale.append(fn)
say("FAIL" if stale else "PASS", "SearXNG connector src " + (f"still names a TCP address: {', '.join(stale)}" if stale else "names no TCP address (socket client only)"))
if not on_mac:
    say("SKIP", "SearXNG staged launcher and live unit not checked (run on the Mac)")
else:
    staged = os.path.join(home, ".local/share/searxng/searxng-uds.py")
    if os.path.isfile(launcher):
        same = os.path.isfile(staged) and sha(staged) == sha(launcher)
        say("PASS" if same else "FAIL", "SearXNG staged launcher " + ("matches the repo" if same else f"DRIFTED or missing at {staged} — re-run {sx}/install-service.sh"))
    live = os.path.join(home, "Library/LaunchAgents/com.trevorrobey.searxng.plist")
    if unit is not None and os.path.isfile(live):
        rendered = open(tpl, encoding="utf-8").read().replace("__HOME__", home)
        same = open(live, encoding="utf-8").read() == rendered
        say("PASS" if same else "FAIL", "SearXNG live unit " + ("matches the rendered template" if same else f"DRIFTED from the template — re-run {sx}/install-service.sh"))
    left = [p for p in (os.path.join(home, "Library/LaunchAgents/com.trevorrobey.searxng-tls-proxy.plist"),
                        os.path.join(home, ".local/share/trevclaw-tls-proxies/searxng-tls-proxy.mjs")) if os.path.lexists(p)]
    say("FAIL" if left else "PASS", "SearXNG TLS proxy " + (f"left behind on this Mac: {', '.join(left)}" if left else "unit and staged script are gone from this Mac"))

print("== MCP registrations")
for cfg in [".mcp.json", "Copilot-Everything/.mcp.json"]:
    try:
        servers = json.load(open(os.path.join(repo, cfg)))["mcpServers"]
    except Exception as e:
        say("FAIL", f"{cfg}: unreadable ({e})"); continue
    for name, s in servers.items():
        paths = [s.get("command", "")] + [a for a in s.get("args", []) if a.startswith(("/", "$"))]
        for raw in paths:
            if raw.startswith(CANON_REPO + "/"):
                rel = raw[len(CANON_REPO) + 1:]
                say("PASS" if os.path.exists(os.path.join(repo, rel)) else "FAIL", f"{cfg}:{name}: <repo>/{rel}")
                continue
            if not on_mac:
                say("SKIP", f"{cfg}:{name}: {raw} (machine path; run on the Mac)"); continue
            pth = expand(raw)
            if pth.startswith("/"):
                say("PASS" if os.path.exists(pth) else "FAIL", f"{cfg}:{name}: {pth}")

print("== MCP server sources and staged copies")
for s in m["mcp_servers"]:
    if "external" in s:
        say("PASS" if os.path.exists(expand(s["external"])) else "WARN", f"{s['id']}: external by design at {expand(s['external'])}")
        continue
    src = os.path.join(repo, s["source"])
    say("PASS" if os.path.isdir(src) else "FAIL", f"{s['id']}: source at {s['source']}")
    if "staged_copy" not in s or not os.path.isdir(src):
        continue
    staged = expand(s["staged_copy"])
    if not os.path.isdir(staged):
        say("WARN" if not on_mac else "FAIL", f"{s['id']}: staged copy missing at {staged} (run {s.get('install', 'the installer')})")
        continue
    if os.path.isdir(os.path.join(staged, ".git")):
        say("FAIL", f"{s['id']}: staged copy holds a dev .git — history belongs in the monorepo")
    drift = []
    for d, _, files in os.walk(os.path.join(src, "src")):
        for fn in files:
            a = os.path.join(d, fn)
            b = os.path.join(staged, os.path.relpath(a, src))
            if not os.path.isfile(b) or sha(a) != sha(b):
                drift.append(os.path.relpath(a, src))
    say("FAIL" if drift else "PASS",
        f"{s['id']}: staged src/ " + (f"DRIFTED ({', '.join(drift[:5])}) — re-run {s.get('install')}" if drift else "matches repo source"))

print("== Raycast (retired 2026-11-21)")
# Raycast left the stack by operator decision. Nothing here is built or registered for it any more, so the
# only check left is the reminder: warn while a leftover the operator still has to remove exists. One of
# them, providers.yaml, holds the Copilot Plus licence key, so its mode is still checked while it is there.
rc = m["raycast"]
left = [p for p in map(expand, rc.get("leftovers", [])) if os.path.lexists(p)]
say("WARN" if left else "PASS",
    "Raycast leftovers still present: " + ", ".join(left) + " (the operator removes them with Raycast)" if left
    else "no Raycast leftovers")
for p in left:
    if os.path.isfile(p) and p.endswith("providers.yaml"):
        mode = oct(os.stat(p).st_mode & 0o777)
        say("PASS" if mode == "0o600" else "WARN", f"leftover providers.yaml (licence key) mode {mode} (want 0o600)")

print("== Xcode")
# The buyer app's Xcode project and Swift package (business). The Xcode setup's security checks (the rules for
# Xcode's built-in Claude Agent, TRINC's MCP approvals as that agent sees them, Xcode's unsafe modes, and the buyer
# app's sandbox, entitlement and networking-API scan) moved to Security Everything on 2026-11-05:
#   bash "/Users/myhome/Security Everything/xcode-agent/check-trinc-xcode.sh"
xc = m.get("xcode")
if not xc:
    say("FAIL", "manifest.json has no xcode entry")
else:
    say("PASS" if os.path.isfile(os.path.join(repo, xc["project"], "project.pbxproj")) else "FAIL",
        f"Xcode project: {xc['project']}")
    say("PASS" if os.path.isfile(os.path.join(repo, xc["package"], "Package.swift")) else "FAIL",
        f"Swift package: {xc['package']}")

print("== Repo hygiene")
nested = [d for d, subs, _ in os.walk(repo) if ".git" in subs and d != repo
          and "/node_modules" not in d and "/vendor/" not in d + "/"]
for d in nested:
    say("FAIL", f"nested git repo: {os.path.relpath(d, repo)}")
if not nested:
    say("PASS", "no nested git repos outside vendor/")
tracked = git("ls-files").stdout.splitlines()
bad = [f for f in tracked if re.search(r"(^|/)(\.env(\.local)?|providers\.yaml|.*\.pem|.*\.key|obsidian-cli-mcp\.local\.json)$", f)]
for f in bad:
    say("FAIL", f"secret-shaped file is tracked: {f}")
if not bad:
    say("PASS", "no secret-shaped files tracked")
r = git("check-ignore", "-q", "Copilot-Everything/CLAUDE.md")
say("PASS" if r.returncode != 0 else "FAIL", "Copilot-Everything is tracked by the monorepo (not ignored)")

print(f"\n{fails} FAIL, {warns} WARN")
sys.exit(1 if fails else 0)
PY

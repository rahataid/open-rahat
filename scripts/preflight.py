#!/usr/bin/env python3
"""Read-only preflight: run before starting work on a task.

Detects what this project needs and what is missing, then lists each gap with the
install command. It never writes, installs, pushes or prints credentials unless you
pass --ask and answer y. Exit 1 only on blockers (FAIL); WARN is advisory.

What is checked
  tools    .claude/requirements.json (git, python3, gh, ...) plus the stack detected from
           project files: node/.nvmrc/package.json, pnpm/yarn/npm, uv/poetry, go, cargo, docker
  plugins  every plugin enabled in .claude/settings.json or settings.local.json
           (`claude plugin list --json`, falling back to ~/.claude/plugins/installed_plugins.json)
  git/gh   branch, uncommitted changes, remote, gh install/auth/repo/labels
  project  STATUS.md, strategy, feedback, Docker files once docker_required, active .claude/HANDOFF.md

  python3 scripts/preflight.py              # full check; gh calls reach GitHub
  python3 scripts/preflight.py --offline    # skip gh calls that reach GitHub
  python3 scripts/preflight.py --brief      # fast: offline, no docker/plugin CLI calls (SessionStart hook)
  python3 scripts/preflight.py --json       # machine-readable result
  python3 scripts/preflight.py --require-gh # gh problems are FAIL, not WARN
  python3 scripts/preflight.py --ask        # in a terminal, offer y/N per missing tool or plugin
"""
import argparse, json, os, pathlib, re, shlex, shutil, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[1]
try:
    REQUIRED_LABELS = [l["name"] for l in json.loads((root / ".github" / "labels.json").read_text())]
except (OSError, ValueError):
    REQUIRED_LABELS = []
results = []  # (level, message)
missing = []  # name, level (required|recommended), what, hint, cmds: list of (argv, optional)
BREW = shutil.which("brew")


def add(level, msg):
    results.append((level, msg))


def run(cmd, timeout=20):
    """Return (code, stdout) or (None, reason) if the tool is missing or times out."""
    try:
        p = subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout.strip()
    except FileNotFoundError:
        return None, "not installed"
    except subprocess.TimeoutExpired:
        return None, "timed out"


def ver(s):
    m = re.search(r"(\d+)(?:\.(\d+))?(?:\.(\d+))?", s or "")
    return tuple(int(x or 0) for x in m.groups()) if m else None


def vstr(v):
    return ".".join(map(str, v))


def read_json(rel):
    p = root / rel
    if not p.is_file():
        return {}
    try:
        return json.loads(p.read_text())
    except ValueError:
        add("WARN", f"{rel} is not valid JSON; ignored")
        return {}


def need(name, level, what, hint, cmds=None):
    """Record a missing tool. cmds are fixed, reviewed install commands, only run after a y."""
    missing.append({"name": name, "level": level, "what": what, "hint": hint, "cmds": cmds or []})
    add("FAIL" if level == "required" else "WARN", f"{name} missing: {what}")


def brew(pkg):
    return [(["brew", "install", pkg], False)] if BREW and pkg else None


# ---------------------------------------------------------------- tools

def docker_required():
    return bool(read_json("scripts/verify.config.json").get("docker_required"))


def detect_stack():
    """Tool specs inferred from project files, so a new project needs no extra configuration."""
    f = lambda n: (root / n).is_file()
    required = docker_required()
    docker = {"name": "docker", "check": ["docker", "--version"], "level": "required" if required else "recommended", "daemon": True,
              "hint": "install Docker Desktop: https://docs.docker.com/get-docker/"}
    if required:
        add("OK", "app toolchain (Node, Go, ...) comes from the Docker image; not checked on this machine")
        return [docker]
    tools = []
    pkg = read_json("package.json") if f("package.json") else None
    if pkg is not None or f(".node-version") or f(".nvmrc"):
        want, pinned = None, False
        for n in (".node-version", ".nvmrc"):
            if f(n) and ver((root / n).read_text()):
                want, pinned = vstr(ver((root / n).read_text())), True
                break
        if want is None and pkg:
            m = re.search(r">=\s*(\d+(?:\.\d+){0,2})", (pkg.get("engines") or {}).get("node", ""))
            want = m.group(1) if m else None
        w = want or "LTS"
        tools.append({"name": "node", "check": ["node", "--version"], "level": "required", "min_version": want, "same_major": pinned,
                      "hint": f"install Node {w} with your version manager (nvm install {w}, fnm install {w} or volta install node@{w})"})
        pm = (pkg or {}).get("packageManager", "")
        name = pm.split("@")[0] if pm else ("pnpm" if f("pnpm-lock.yaml") else "yarn" if f("yarn.lock") else "npm" if f("package-lock.json") else None)
        if name in ("pnpm", "yarn"):
            cmds = [(["corepack", "enable", name], False)] if shutil.which("corepack") else None
            tools.append({"name": name, "check": [name, "--version"], "level": "required", "exact": pm.split("@")[1] if "@" in pm else None,
                          "hint": f"corepack enable {name} (ships with Node)", "cmds": cmds})
        if pkg is not None and not (root / "node_modules").is_dir():
            add("WARN", f"dependencies not installed: run `{name or 'npm'} install`")
    for lock, tool in (("uv.lock", "uv"), ("poetry.lock", "poetry")):
        if f(lock):
            tools.append({"name": tool, "check": [tool, "--version"], "level": "required", "hint": f"install {tool} (see its docs)"})
    if f("go.mod"):
        tools.append({"name": "go", "check": ["go", "version"], "level": "required", "brew": "go", "hint": "https://go.dev/dl/"})
    if f("Cargo.toml"):
        tools.append({"name": "cargo", "check": ["cargo", "--version"], "level": "required", "hint": "install Rust via https://rustup.rs"})
    if any(f(n) for n in ("Dockerfile", "docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml")) or (root / ".devcontainer").is_dir():
        tools.append(docker)
    return tools


def check_tools(brief, require_gh):
    specs = read_json(".claude/requirements.json").get("tools", []) + detect_stack()
    seen = set()
    for t in specs:
        name = t["name"]
        if name in seen:
            continue
        seen.add(name)
        level = "required" if (name == "gh" and require_gh) else t.get("level", "recommended")
        cmds = t.get("cmds") or brew(t.get("brew"))
        code, out = run(t["check"])
        if code is None:
            need(name, level, t.get("hint", "install it"), t.get("hint", "install it"), cmds)
            continue
        if code != 0:
            add("FAIL" if level == "required" else "WARN", f"{name}: `{' '.join(t['check'])}` failed")
            continue
        have, want, exact = ver(out), ver(t.get("min_version") or ""), ver(t.get("exact") or "")
        if want and have and (have < want or (t.get("same_major") and have[0] != want[0])):
            add("FAIL" if level == "required" else "WARN", f"{name} {vstr(have)} does not satisfy {vstr(want)}" + (" (same major, not older)" if t.get("same_major") else ""))
            missing.append({"name": f"{name} {vstr(want)}", "level": level, "what": "outdated", "hint": t.get("hint", "upgrade it"), "cmds": []})
        elif exact and have and have != exact:
            add("WARN", f"{name} {vstr(have)} differs from the pinned {vstr(exact)}")
        else:
            add("OK", f"{name} {vstr(have) if have else 'found'}")
        if t.get("daemon") and not brief:
            c, _ = run([name, "info"], timeout=15)
            add("OK" if c == 0 else ("FAIL" if level == "required" else "WARN"), f"{name} daemon reachable" if c == 0 else f"{name} is installed but its daemon is not reachable: start it")


# ---------------------------------------------------------------- plugins

def plugin_sources():
    wanted, marketplaces = set(), {}
    for rel in (".claude/settings.json", ".claude/settings.local.json"):
        s = read_json(rel)
        wanted |= {k for k, v in (s.get("enabledPlugins") or {}).items() if v}
        marketplaces.update(s.get("extraKnownMarketplaces") or {})
    return wanted, marketplaces


def applies_here(e):
    """An install counts only for user-wide scopes, or for project/local scopes recorded for THIS repository path."""
    if e.get("scope") in ("user", "managed", "session", "synced"):
        return True
    pp = e.get("projectPath")
    return pp is None or os.path.realpath(pp) == os.path.realpath(root)


def installed_plugins(brief):
    """Set of plugin ids installed and applicable to this project, or None if unknowable."""
    if not brief and shutil.which("claude"):
        code, out = run(["claude", "plugin", "list", "--json"], timeout=30)
        if code == 0:
            try:
                return {e["id"] for e in json.loads(out) if e.get("enabled", True) is not False and applies_here(e)}
            except (ValueError, KeyError, TypeError):
                pass
    home = pathlib.Path(os.environ.get("CLAUDE_CONFIG_DIR") or pathlib.Path.home() / ".claude")
    rec = home / "plugins" / "installed_plugins.json"
    try:
        data = json.loads(rec.read_text()).get("plugins", {}) if rec.is_file() else {}
    except ValueError:
        return None
    return {k for k, v in data.items() if any(applies_here(e) for e in v)}


def check_plugins(brief):
    wanted, marketplaces = plugin_sources()
    if not wanted:
        return
    have = installed_plugins(brief)
    if have is None:
        add("WARN", "plugin install record unreadable; plugin check skipped")
        return
    for name in sorted(wanted):
        if name in have:
            add("OK", f"plugin {name} installed")
            continue
        mp = name.split("@")[-1]
        src = (marketplaces.get(mp) or {}).get("source") or {}
        repo = src.get("repo") if src.get("source") == "github" else src.get("url")
        slash = f"/plugin marketplace add {repo} then /plugin install {name}" if repo else f"/plugin install {name}"
        cmds = None
        if shutil.which("claude") and repo:
            cmds = [(["claude", "plugin", "marketplace", "add", repo], True), (["claude", "plugin", "install", name, "--scope", "project"], False)]
        need(f"plugin {name}", "recommended", "enabled in .claude settings but not installed",
             f"in a terminal: claude plugin install {name} --scope project (add the marketplace first if needed); in Claude Code: {slash}", cmds)


# ---------------------------------------------------------------- git, gh, project

def check_git():
    code, _ = run(["git", "rev-parse", "--is-inside-work-tree"])
    if code != 0:
        add("FAIL", "not inside a git repository")
        return None
    _, branch = run(["git", "branch", "--show-current"])
    add("OK", f"git branch: {branch or '(detached HEAD)'}")
    if branch in ("main", "master"):
        add("WARN", "on the default branch: create feat/<task>-<slug>, fix/... or chore/... before editing")
    _, status = run(["git", "status", "--porcelain"])
    n = len([l for l in status.splitlines() if l.strip()])
    add("WARN" if n else "OK", f"{n} uncommitted path(s): inspect `git status`, never overwrite developer work" if n else "working tree clean")
    code, url = run(["git", "remote", "get-url", "origin"])
    if code != 0:
        add("WARN", "no git remote 'origin': GitHub issue/PR workflow unavailable until one is added")
        return None
    m = re.search(r"github\.com[:/]([^/\s]+)/([^/\s]+?)(?:\.git)?$", url)
    if not m:
        add("WARN", "origin is not a github.com remote; gh checks skipped")
        return None
    add("OK", f"remote origin: {m.group(1)}/{m.group(2)}")
    return f"{m.group(1)}/{m.group(2)}"


def check_gh(slug, offline, level):
    if not shutil.which("gh") or offline:
        if offline and shutil.which("gh"):
            add("OK", "offline: gh auth, repository and label checks skipped")
        return
    code, _ = run(["gh", "auth", "status", "--active"])  # output discarded: never echo token lines
    if code != 0:
        add(level, "gh is not authenticated: ask the developer to run `gh auth login`")
        return
    code, login = run(["gh", "api", "user", "--jq", ".login"])
    add("OK", f"gh authenticated as {login}" if code == 0 and login else "gh authenticated")
    if not slug:
        return
    code, out = run(["gh", "repo", "view", slug, "--json", "hasIssuesEnabled,hasDiscussionsEnabled,viewerPermission"])
    if code != 0:
        add(level, f"cannot read {slug} with this gh account (missing access or repository not created yet)")
        return
    info = json.loads(out)
    add("OK" if info.get("hasIssuesEnabled") else level, "Issues enabled" if info.get("hasIssuesEnabled") else "Issues are disabled on the repository")
    add("OK" if info.get("hasDiscussionsEnabled") else "WARN", "Discussions enabled" if info.get("hasDiscussionsEnabled") else "Discussions are disabled (issue config links to them)")
    code, out = run(["gh", "label", "list", "--repo", slug, "--limit", "200", "--json", "name"])
    if code == 0:
        have = {l["name"] for l in json.loads(out)}
        miss = [l for l in REQUIRED_LABELS if l not in have]
        add("WARN" if miss else "OK", f"missing labels used by issue forms: {', '.join(miss)}" if miss else "issue-form labels exist")


def check_project_files(brief):
    for p in ("CLAUDE.md", "STATUS.md", "DEVELOPER_STRATEGY.md", "DEVELOPER_FEEDBACK.md"):
        if not (root / p).is_file():
            add("FAIL", f"missing {p}")
    if docker_required():
        for p in ("Dockerfile", "compose.yaml", ".dockerignore"):
            if not (root / p).is_file():
                add("FAIL", f"missing {p}: docker_required is true, so every change must be reflected in Docker files and tested with docker compose")
    else:
        add("OK", "Docker not required yet (docker_required is false in scripts/verify.config.json); it switches on when the project starts")
    cfg = root / ".github/ISSUE_TEMPLATE/config.yml"
    if cfg.is_file() and "<org>/<repo>" in cfg.read_text():
        add("WARN", ".github/ISSUE_TEMPLATE/config.yml still contains <org>/<repo> placeholders")
    ho = root / ".claude/HANDOFF.md"
    if ho.is_file():
        m = re.search(r"^- Status:\s*(\w+)", ho.read_text(), re.M)
        if m and m.group(1).upper() == "ACTIVE":
            add("WARN", "active handoff in .claude/HANDOFF.md: read it and resume that task before starting new work")
    else:
        add("WARN", "missing .claude/HANDOFF.md")
    if not brief:
        add("OK", "reminder: read DEVELOPER_FEEDBACK.md and STATUS.md, and confirm an approved issue/backlog task before editing")


# ---------------------------------------------------------------- install offer, main

def offer_installs():
    todo = [m for m in missing if m["cmds"]]
    if not todo:
        return
    if not sys.stdin.isatty():
        print("\n--ask needs an interactive terminal; nothing installed.")
        return
    print("\nInstall missing tools (each needs an explicit y):")
    for m in todo:
        shown = " && ".join(shlex.join(c) for c, _ in m["cmds"])
        if input(f"  Run `{shown}` to install {m['name']}? [y/N] ").strip().lower() != "y":
            print("  -> skipped")
            continue
        for argv, optional in m["cmds"]:
            rc = subprocess.run(argv, cwd=root).returncode
            print(f"  -> {shlex.join(argv)}: exit {rc}")
            if rc != 0 and not optional:
                break
    print("Re-run `python3 scripts/preflight.py` to confirm.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--offline", action="store_true", help="skip gh calls that reach GitHub")
    ap.add_argument("--brief", action="store_true", help="fast mode for hooks: implies --offline, skips docker daemon and plugin CLI calls")
    ap.add_argument("--json", action="store_true", help="print machine-readable JSON")
    ap.add_argument("--require-gh", action="store_true", help="gh problems are FAIL instead of WARN")
    ap.add_argument("--ask", action="store_true", help="in a terminal, offer to install missing tools (y/N each)")
    a = ap.parse_args()
    offline = a.offline or a.brief
    slug = check_git()
    check_tools(a.brief, a.require_gh)
    check_gh(slug, offline, "FAIL" if a.require_gh else "WARN")
    check_plugins(a.brief)
    check_project_files(a.brief)
    fails = sum(1 for l, _ in results if l == "FAIL")
    warns = sum(1 for l, _ in results if l == "WARN")
    if a.json:
        print(json.dumps({"results": [{"level": l, "message": m} for l, m in results], "fails": fails, "warns": warns,
                          "missing": [{**m, "cmds": [c for c, _ in m["cmds"]]} for m in missing]}))
        sys.exit(1 if fails else 0)
    for level, msg in results:
        print(f"[{level:^4}] {msg}")
    if missing:
        print("\nMissing (ask the developer before installing anything; never install silently):")
        for m in missing:
            how = " && ".join(shlex.join(c) for c, _ in m["cmds"]) if m["cmds"] else m["hint"]
            print(f"  - {m['name']} ({m['level']}): {how}")
    print(f"\nPreflight: {fails} blocker(s), {warns} warning(s). Environment checks only; no application tests executed.")
    if a.ask:
        offer_installs()
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Read-only preflight: run before starting work on a task.

Checks the local toolchain, git state and the GitHub CLI / repository setup that the
issue workflow (.github/ISSUE_TEMPLATE, /rahat-issue) relies on. It never writes,
installs, pushes or prints credentials. Exit 1 only on blockers (FAIL); WARN is advisory.

  python3 scripts/preflight.py              # full check, uses the network via gh
  python3 scripts/preflight.py --offline    # skip gh calls that reach GitHub
  python3 scripts/preflight.py --require-gh # treat gh problems as FAIL, not WARN
  python3 scripts/preflight.py --ask        # in a terminal, offer to install missing tools (y/N each)

Missing tools and plugins are listed under "Missing" with the exact install command. Nothing
is ever installed without an explicit yes: Claude must ask the developer first, and --ask
prompts per tool and refuses to run without a terminal.
"""
import argparse, json, os, pathlib, re, shlex, shutil, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[1]
REQUIRED_LABELS = ["type:task", "type:feedback", "type:bug", "status:planned", "status:open", "status:needs-triage"]
results = []  # (level, message)
missing = []  # dicts: name, level (required|recommended), what, hint, cmd (argv list or None)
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
    m = re.search(r"(\d+)\.(\d+)\.(\d+)", s or "")
    return tuple(int(x) for x in m.groups()) if m else None


def check_git():
    code, out = run(["git", "rev-parse", "--is-inside-work-tree"])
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
    slug = f"{m.group(1)}/{m.group(2)}"
    add("OK", f"remote origin: {slug}")
    return slug


def check_gh(slug, offline, level):
    if not shutil.which("gh"):
        need("gh", "required" if level == "FAIL" else "recommended", "GitHub CLI for the issue/PR workflow",
             "install the GitHub CLI: https://cli.github.com (macOS: brew install gh)", brew("gh"))
        return
    _, v = run(["gh", "--version"])
    add("OK", f"gh installed: {v.splitlines()[0] if v else 'unknown version'}")
    if offline:
        add("WARN", "--offline: skipped gh auth, repository and label checks")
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
    add("OK" if info.get("hasDiscussionsEnabled") else "WARN", "Discussions enabled" if info.get("hasDiscussionsEnabled") else "Discussions are disabled (config.yml links to them)")
    add("OK", f"viewer permission: {info.get('viewerPermission')}")
    code, out = run(["gh", "label", "list", "--repo", slug, "--limit", "200", "--json", "name"])
    if code == 0:
        have = {l["name"] for l in json.loads(out)}
        missing = [l for l in REQUIRED_LABELS if l not in have]
        add("WARN" if missing else "OK", f"missing labels used by issue forms: {', '.join(missing)}" if missing else "issue-form labels exist")


def need(name, level, what, hint, cmd=None):
    """Record a missing tool. cmd is only offered when it is a fixed, reviewed install command."""
    missing.append({"name": name, "level": level, "what": what, "hint": hint, "cmd": cmd})
    add("FAIL" if level == "required" else "WARN", f"{name} not found: {what}")


def brew(pkg):
    return ["brew", "install", pkg] if BREW else None


def check_tooling():
    nv = root / ".node-version"
    want = ver(nv.read_text()) if nv.is_file() else None
    wants = ".".join(map(str, want)) if want else "the pinned version"
    code, out = run(["git", "--version"])
    if code != 0:
        need("git", "required", "version control", "install git (macOS: brew install git)", brew("git"))
    code, out = run(["node", "--version"])
    have = ver(out) if code == 0 else None
    node_hint = f"install Node {wants} with your version manager (nvm install {wants}, fnm install {wants} or volta install node@{wants})"
    if have is None:
        need("node", "required", f"Node {wants} (.node-version)", node_hint)
    elif want and (have[0] != want[0] or have < want):
        add("FAIL", f"node {'.'.join(map(str, have))} does not satisfy .node-version {wants} (same major, not older)")
        missing.append({"name": f"node {wants}", "level": "required", "what": "outdated Node", "hint": node_hint, "cmd": None})
    else:
        add("OK", f"node {'.'.join(map(str, have))}")
    pj = root / "package.json"
    pm = json.loads(pj.read_text()).get("packageManager", "") if pj.is_file() else ""
    code, out = run(["pnpm", "--version"])
    if code != 0:
        need("pnpm", "required", f"package manager ({pm or 'see packageManager'})", "corepack enable pnpm (ships with Node)", ["corepack", "enable", "pnpm"] if shutil.which("corepack") else None)
    elif pm.startswith("pnpm@") and ver(out) != ver(pm):
        add("WARN", f"pnpm {out} differs from packageManager {pm}")
    else:
        add("OK", f"pnpm {out}")
    code, out = run(["python3", "--version"])
    if code != 0:
        need("python3", "required", "runs scripts/ (preflight, verify, check-starter)", "install Python 3 (macOS: brew install python)", brew("python"))
    else:
        add("OK", out)
    code, _ = run(["docker", "info"], timeout=15)
    if code is None:
        need("docker", "recommended", "infra:up and test:integration need it", "install Docker Desktop: https://docs.docker.com/get-docker/")
    elif code != 0:
        add("WARN", "docker is installed but the daemon is not reachable: start Docker Desktop")
    else:
        add("OK", "docker daemon reachable")
    add("OK" if (root / "node_modules").is_dir() else "WARN",
        "node_modules present" if (root / "node_modules").is_dir() else "dependencies not installed: pnpm install --frozen-lockfile")


def enabled_plugins():
    names = set()
    for f in (".claude/settings.json", ".claude/settings.local.json"):
        p = root / f
        if p.is_file():
            try:
                names |= {k for k, v in json.loads(p.read_text()).get("enabledPlugins", {}).items() if v}
            except ValueError:
                add("WARN", f"{f} is not valid JSON; plugin check skipped")
    return names


def check_plugins():
    wanted = enabled_plugins()
    if not wanted:
        return
    home = pathlib.Path(os.environ.get("CLAUDE_CONFIG_DIR") or pathlib.Path.home() / ".claude")
    rec = home / "plugins" / "installed_plugins.json"
    try:
        installed = json.loads(rec.read_text()).get("plugins", {}) if rec.is_file() else {}
    except ValueError:
        installed = {}
    for name in sorted(wanted):
        entries = installed.get(name, [])
        ok = any(e.get("scope") in ("user", "project") or e.get("projectPath") == str(root) for e in entries)
        if ok:
            add("OK", f"plugin {name} installed")
            continue
        mp = name.split("@")[-1]
        settings = {}
        for f in (".claude/settings.json", ".claude/settings.local.json"):
            fp = root / f
            if fp.is_file():
                settings.update(json.loads(fp.read_text()).get("extraKnownMarketplaces", {}))
        src = settings.get(mp, {}).get("source", {}).get("repo")
        hint = (f"in Claude Code run `/plugin marketplace add {src}` then `/plugin install {name}`" if src
                else f"in Claude Code run `/plugin install {name}`")
        need(f"plugin {name}", "recommended", "enabled in .claude settings but not installed", hint)


def offer_installs():
    todo = [m for m in missing if m["cmd"]]
    if not todo:
        return
    if not sys.stdin.isatty():
        print("\n--ask needs an interactive terminal; nothing installed.")
        return
    print("\nInstall missing tools (each needs an explicit y):")
    for m in todo:
        if input(f"  Run `{shlex.join(m['cmd'])}` to install {m['name']}? [y/N] ").strip().lower() == "y":
            rc = subprocess.run(m["cmd"], cwd=root).returncode
            print(f"  -> exit {rc}")
        else:
            print("  -> skipped")
    print("Re-run `python3 scripts/preflight.py` to confirm.")


def check_project_files():
    for p in ["STATUS.md", "DEVELOPER_STRATEGY.md", "DEVELOPER_FEEDBACK.md", "docs/roadmap/BACKLOG.md", ".github/ISSUE_TEMPLATE/config.yml", ".github/pull_request_template.md"]:
        if not (root / p).is_file():
            add("FAIL" if p in ("STATUS.md", "DEVELOPER_STRATEGY.md", "DEVELOPER_FEEDBACK.md", "docs/roadmap/BACKLOG.md") else "WARN", f"missing {p}")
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
    add("OK", "reminder: read DEVELOPER_FEEDBACK.md and STATUS.md, and check for an approved issue/backlog task before editing")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--offline", action="store_true", help="skip gh calls that reach GitHub")
    ap.add_argument("--require-gh", action="store_true", help="gh problems are FAIL instead of WARN")
    ap.add_argument("--ask", action="store_true", help="in a terminal, offer to install missing tools (y/N each)")
    a = ap.parse_args()
    slug = check_git()
    check_gh(slug, a.offline, "FAIL" if a.require_gh else "WARN")
    check_tooling()
    check_plugins()
    check_project_files()
    for level, msg in results:
        print(f"[{level:^4}] {msg}")
    fails = sum(1 for l, _ in results if l == "FAIL")
    warns = sum(1 for l, _ in results if l == "WARN")
    if missing:
        print("\nMissing (ask the developer before installing anything; never install silently):")
        for m in missing:
            how = f"`{shlex.join(m['cmd'])}`" if m["cmd"] else m["hint"]
            print(f"  - {m['name']} ({m['level']}): {how}")
    print(f"\nPreflight: {fails} blocker(s), {warns} warning(s). Environment checks only; no application tests executed.")
    if a.ask:
        offer_installs()
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Read-only preflight: run before starting work on a task.

Checks the local toolchain, git state and the GitHub CLI / repository setup that the
issue workflow (.github/ISSUE_TEMPLATE, /rahat-issue) relies on. It never writes,
installs, pushes or prints credentials. Exit 1 only on blockers (FAIL); WARN is advisory.

  python3 scripts/preflight.py              # full check, uses the network via gh
  python3 scripts/preflight.py --offline    # skip gh calls that reach GitHub
  python3 scripts/preflight.py --require-gh # treat gh problems as FAIL, not WARN
"""
import argparse, json, pathlib, re, shutil, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[1]
REQUIRED_LABELS = ["type:task", "type:feedback", "type:bug", "status:planned", "status:open", "status:needs-triage"]
results = []  # (level, message)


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
        add(level, "gh CLI not installed (https://cli.github.com)")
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


def check_tooling():
    nv = root / ".node-version"
    want = ver(nv.read_text()) if nv.is_file() else None
    code, out = run(["node", "--version"])
    have = ver(out) if code == 0 else None
    if have is None:
        add("FAIL", "node not found")
    elif want and (have[0] != want[0] or have < want):
        add("FAIL", f"node {'.'.join(map(str, have))} does not satisfy .node-version {'.'.join(map(str, want))} (same major, not older)")
    else:
        add("OK", f"node {'.'.join(map(str, have))}")
    pj = root / "package.json"
    pm = ""
    if pj.is_file():
        pm = json.loads(pj.read_text()).get("packageManager", "")
    code, out = run(["pnpm", "--version"])
    if code != 0:
        add("FAIL", "pnpm not found: `corepack enable pnpm`")
    elif pm.startswith("pnpm@") and ver(out) != ver(pm):
        add("WARN", f"pnpm {out} differs from packageManager {pm}")
    else:
        add("OK", f"pnpm {out}")
    code, out = run(["python3", "--version"])
    add("OK" if code == 0 else "FAIL", out if code == 0 else "python3 not found")
    code, _ = run(["docker", "info"], timeout=15)
    add("OK" if code == 0 else "WARN", "docker daemon reachable" if code == 0 else "docker unavailable: infra:up and test:integration will not run")
    add("OK" if (root / "node_modules").is_dir() else "WARN",
        "node_modules present" if (root / "node_modules").is_dir() else "dependencies not installed: pnpm install --frozen-lockfile")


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
    a = ap.parse_args()
    slug = check_git()
    check_gh(slug, a.offline, "FAIL" if a.require_gh else "WARN")
    check_tooling()
    check_project_files()
    for level, msg in results:
        print(f"[{level:^4}] {msg}")
    fails = sum(1 for l, _ in results if l == "FAIL")
    warns = sum(1 for l, _ in results if l == "WARN")
    print(f"\nPreflight: {fails} blocker(s), {warns} warning(s). Environment checks only; no application tests executed.")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()

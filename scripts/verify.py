#!/usr/bin/env python3
"""Run the project's quality gates and retain evidence. Fails closed: a profile with no
commands, a command that cannot run, or (once the project has started) a run outside Docker is
BLOCKED, never PASS.

Docker is the test environment once the project starts (docker_required in verify.config.json).
Then, on the host, this script validates compose.yaml and runs `docker compose run --rm --build
verify`, which re-runs this script inside the container (VERIFY_IN_CONTAINER=1) where the gates
execute. Until then the gates run directly on the host. Gates come from scripts/verify.config.json
(profiles -> list of {name, cmd}) plus, when autodetect_node_scripts is true, package.json
scripts lint/typecheck/test/build via the detected package manager. Logs and report.json go to
.artifacts/verification/<task>/<run>/. --host-only skips Docker for quick local loops; once Docker is
required such a run can never PASS.
"""
import argparse, datetime, hashlib, json, os, pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
NODE_SCRIPTS = ["lint", "typecheck", "test", "build"]
IN_CONTAINER = os.environ.get("VERIFY_IN_CONTAINER") == "1"
# Folders the verify container may write over its read-only mount of the repository (compose.yaml).
# They must exist on the host, or Docker cannot mount over them.
VERIFY_WRITABLE = ["apps/community/dist", "packages/core/dist", "packages/core/src/generated",
                   "packages/plugin-database/dist", "packages/plugin-notes/dist", "packages/plugin-sdk/dist"]


def load_config():
    try:
        return json.loads((ROOT / "scripts" / "verify.config.json").read_text())
    except (OSError, ValueError):
        return {"profiles": {}}


def package_manager():
    try:
        pm = json.loads((ROOT / "package.json").read_text()).get("packageManager", "")
    except (OSError, ValueError):
        pm = ""
    if pm:
        return pm.split("@")[0]
    for lock, name in (("pnpm-lock.yaml", "pnpm"), ("yarn.lock", "yarn"), ("package-lock.json", "npm")):
        if (ROOT / lock).is_file():
            return name
    return "npm"


def node_checks():
    try:
        scripts = json.loads((ROOT / "package.json").read_text()).get("scripts", {})
    except (OSError, ValueError):
        return []
    pm = package_manager()
    return [{"name": s, "cmd": [pm, "run", s]} for s in NODE_SCRIPTS if s in scripts]


def selected(config, profiles):
    """Ordered, de-duplicated checks for base plus the requested profiles. Returns (checks, empty_profiles)."""
    known = config.get("profiles", {})
    wanted = ["base"] + [p for p in (profiles or []) if p != "base"]
    if "full" in wanted:
        wanted = ["base"] + [p for p in known if p != "base"] + [p for p in wanted if p not in ("full", "base") and p not in known]
    checks, empty, seen = [], [], set()
    for prof in wanted:
        items = list(known.get(prof, []))
        if prof == "base" and config.get("autodetect_node_scripts"):
            items += node_checks()
        if not items:
            empty.append(prof)
        for c in items:
            key = tuple(c["cmd"])
            if key not in seen:
                seen.add(key)
                checks.append({**c, "profile": prof})
    return checks, empty


def fingerprint():
    # Tracked and non-ignored new files. Evidence is ignored by .gitignore.
    try:
        raw = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.CalledProcessError):
        return None
    h = hashlib.sha256()
    for name in sorted(set(raw.split(b"\0")) - {b""}):
        path = ROOT / os.fsdecode(name)
        h.update(name + b"\0")
        if path.is_symlink():
            h.update(os.fsencode(os.readlink(path)))
        elif path.is_file():
            with path.open("rb") as f:
                for chunk in iter(lambda: f.read(1024 * 1024), b""):
                    h.update(chunk)
        else:
            h.update(b"<missing-or-nonfile>")
        h.update(b"\0")
    return h.hexdigest()


def self_test():
    cfg = {"profiles": {"base": [{"name": "a", "cmd": ["x"]}], "ui": [{"name": "b", "cmd": ["y"]}], "security": []}}
    assert [c["name"] for c in selected(cfg, [])[0]] == ["a"]
    assert [c["name"] for c in selected(cfg, ["ui"])[0]] == ["a", "b"]
    assert selected(cfg, ["security"])[1] == ["security"], "empty profile must be reported"
    assert len(selected(cfg, ["base", "base"])[0]) == 1
    assert [c["name"] for c in selected(cfg, ["full"])[0]] == ["a", "b"]
    assert selected({"profiles": {}}, [])[1] == ["base"], "no base checks must be reported"
    print("PASS: verification runner profile selection (not application tests)")
    return 0


def docker_checks(task, profiles):
    flags = [x for p in (profiles or []) for x in ("--profile", p)]
    return [
        {"name": "compose-config", "profile": "docker", "cmd": ["docker", "compose", "config", "-q"]},
        {"name": "compose-verify", "profile": "docker",
         "cmd": ["docker", "compose", "run", "--rm", "--build", "-e", f"TASK={task}", "verify",
                 "python3", "scripts/verify.py", "--task", task, *flags]},
    ]


def main():
    config = load_config()
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--task", help="Task or issue ID (e.g. TASK-12 or CI)")
    p.add_argument("--profile", action="append", help=f"Repeat for several; base always runs. Configured: {', '.join(config.get('profiles', {})) or 'none'}, full")
    p.add_argument("--host-only", action="store_true", help="skip Docker (quick loop); once docker_required is true the run is BLOCKED, never PASS")
    p.add_argument("--self-test", action="store_true", help="Verify profile selection only")
    args = p.parse_args()
    if args.self_test:
        return self_test()
    if not args.task or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", args.task):
        p.error("--task must be a safe task ID")
    unknown = [x for x in (args.profile or []) if x not in config.get("profiles", {}) and x != "full"]
    if unknown:
        p.error(f"unknown profile(s): {', '.join(unknown)}")
    has_compose = (ROOT / "compose.yaml").is_file()
    required = bool(config.get("docker_required"))
    if IN_CONTAINER:
        environment, reason = "container", None
    elif has_compose and not args.host_only:
        environment, reason = "docker", None
    elif required:
        environment = "host"
        reason = "--host-only run is not accepted evidence" if args.host_only else "docker_required is true but compose.yaml is missing: every change must be tested in Docker"
    else:
        environment, reason = "host", None  # project not started: setup checks run on the host
    if environment == "docker":
        for folder in VERIFY_WRITABLE:
            (ROOT / folder).mkdir(parents=True, exist_ok=True)
        checks, empty = docker_checks(args.task, args.profile), []
    else:
        checks, empty = selected(config, args.profile)
    run_id = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    out = ROOT / ".artifacts" / "verification" / args.task / run_id
    out.mkdir(parents=True, exist_ok=False)
    before = fingerprint()
    results = []
    for c in checks:
        cmd = c["cmd"]
        log = out / (re.sub(r"[^A-Za-z0-9_.-]", "-", c["name"]) + ".log")
        print("RUN", " ".join(cmd), flush=True)
        if not shutil.which(cmd[0]):
            code = 127
            log.write_text(f"NOT RUN: {cmd[0]} not found\n")
        else:
            try:
                with log.open("w") as f:
                    code = subprocess.run(cmd, cwd=ROOT, stdout=f, stderr=subprocess.STDOUT, check=False).returncode
            except OSError as exc:
                code = 126
                log.write_text(f"NOT RUN: {exc}\n")
        results.append({"name": c["name"], "profile": c["profile"], "command": cmd, "exitCode": code, "log": str(log.relative_to(ROOT))})
        print(f"exit={code}; log={log.relative_to(ROOT)}", flush=True)
    for prof in empty:
        print(f"NOT RUN: profile '{prof}' has no commands configured (scripts/verify.config.json)", flush=True)
    if reason:
        print(f"BLOCKED: {reason}", flush=True)
    after = fingerprint()
    stable = before is not None and before == after
    passed = stable and not empty and not reason and bool(results) and all(x["exitCode"] == 0 for x in results)
    report = {"task": args.task, "runId": run_id, "environment": environment, "profiles": ["base"] + [x for x in (args.profile or []) if x != "base"],
              "beforeFingerprint": before, "afterFingerprint": after, "sourceStable": stable, "checks": results,
              "emptyProfiles": empty, "blockedReason": reason, "status": "PASS" if passed else "BLOCKED"}
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"{report['status']} ({environment}): {out.relative_to(ROOT)}/report.json")
    if not stable:
        print("Git fingerprint unavailable or source changed during checks; initialize git or rerun after final changes.")
    print("Manual acceptance, browser visual review, nonzero test counts and independent review remain required.")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())

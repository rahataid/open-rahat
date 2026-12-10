#!/usr/bin/env python3
"""Run real scaffolded pnpm quality gates, retain logs, fail closed on missing/failing scripts."""
import argparse, datetime, hashlib, json, os, pathlib, re, shutil, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
PROFILES = {
    "base": ["lint", "typecheck", "test:unit", "test:integration", "test:contract", "test:security", "build"],
    "ui": ["test:e2e", "test:a11y"],
    "finance": ["test:financial"], "agent": ["test:agent"], "billing": ["test:billing"], "chain": ["test:contracts-chain"],
}

def selected(profiles):
    profiles = list(profiles or ["base"])
    if "full" in profiles:
        profiles = ["base", "ui", "finance", "agent", "billing"] + [p for p in profiles if p != "full"]
    return list(dict.fromkeys(s for p in ["base"] + profiles for s in PROFILES[p]))

def fingerprint():
    # Include tracked and nonignored new files. Evidence is ignored by .gitignore.
    try:
        raw = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.CalledProcessError):
        return None
    h = hashlib.sha256()
    for name in sorted(set(raw.split(b"\0")) - {b""}):
        path = ROOT / os.fsdecode(name)
        h.update(name + b"\0")
        if path.is_symlink(): h.update(os.fsencode(os.readlink(path)))
        elif path.is_file():
            with path.open("rb") as f:
                for chunk in iter(lambda: f.read(1024 * 1024), b""): h.update(chunk)
        else: h.update(b"<missing-or-nonfile>")
        h.update(b"\0")
    return h.hexdigest()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--task", help="Backlog task ID (e.g. P1-01)")
    p.add_argument("--profile", action="append", choices=[*PROFILES, "full"], help="Repeat for multiple domains; base always included.")
    p.add_argument("--self-test", action="store_true", help="Verify profile selection only; not application tests.")
    args = p.parse_args()
    if args.self_test:
        assert selected(["ui"]) == PROFILES["base"] + PROFILES["ui"]
        assert "test:financial" in selected(["full"])
        assert "test:contracts-chain" in selected(["full", "chain"])
        assert len(selected(["base", "base"])) == len(PROFILES["base"])
        print("PASS: verification runner profile selection (not application tests)")
        return 0
    if not args.task or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", args.task): p.error("--task must be a safe task ID")
    run_id = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    out = ROOT / ".artifacts" / "verification" / args.task / run_id
    out.mkdir(parents=True, exist_ok=False)
    before = fingerprint()
    try:
        scripts = json.loads((ROOT / "package.json").read_text()).get("scripts", {})
    except (OSError, ValueError): scripts = {}
    pnpm = shutil.which("pnpm")
    results = []
    for script in selected(args.profile):
        cmd = ["pnpm", "run", script]
        log = out / (script.replace(":", "-") + ".log")
        print("RUN", " ".join(cmd), flush=True)
        if not pnpm or script not in scripts:
            code = 127
            log.write_text("NOT RUN: pnpm or required package.json script missing\n")
        else:
            try:
                with log.open("w") as f:
                    code = subprocess.run([pnpm, "run", script], cwd=ROOT, stdout=f, stderr=subprocess.STDOUT, check=False).returncode
            except OSError as exc:
                code = 126
                log.write_text(f"NOT RUN: {exc}\n")
        results.append({"command": cmd, "exitCode": code, "log": str(log.relative_to(ROOT))})
        print(f"exit={code}; log={log.relative_to(ROOT)}", flush=True)
    after = fingerprint()
    stable = before is not None and before == after
    passed = stable and all(x["exitCode"] == 0 for x in results)
    report = {"task":args.task,"runId":run_id,"profiles":args.profile or ["base"],"beforeFingerprint":before,"afterFingerprint":after,"sourceStable":stable,"checks":results,"status":"PASS" if passed else "BLOCKED"}
    (out / "report.json").write_text(json.dumps(report, indent=2)+"\n")
    print(f"{report['status']}: {out.relative_to(ROOT)}/report.json")
    if not stable: print("Git fingerprint unavailable or source changed during checks; initialize git or rerun after final changes.")
    print("Manual acceptance, browser visual review, nonzero test counts and independent review remain required.")
    return 0 if passed else 1

if __name__ == "__main__": sys.exit(main())

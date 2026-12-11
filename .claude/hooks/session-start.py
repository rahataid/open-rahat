#!/usr/bin/env python3
"""SessionStart: give Claude the environment preflight as context. Advisory; never fails the session."""
import json, pathlib, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[2]


def emit(text):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": text}}))


try:
    p = subprocess.run([sys.executable, str(root / "scripts" / "preflight.py"), "--brief", "--json"],
                       cwd=root, capture_output=True, text=True, timeout=25)
    data = json.loads(p.stdout)
except Exception as exc:  # unreadable output, timeout, missing script
    emit(f"Preflight could not run ({type(exc).__name__}). Run `python3 scripts/preflight.py` manually.")
    sys.exit(0)

lines = [f"[{r['level']}] {r['message']}" for r in data["results"] if r["level"] != "OK"]
if not lines and not data["missing"]:
    emit("Preflight (python3 scripts/preflight.py --brief): no blockers, no missing tools or plugins.")
    sys.exit(0)
text = [f"Preflight (python3 scripts/preflight.py --brief): {data['fails']} blocker(s), {data['warns']} warning(s)."]
text += lines[:15]
if data["missing"]:
    text.append("Missing tools or plugins (installation needs the developer's approval, per CLAUDE.md):")
    for m in data["missing"][:15]:
        how = " && ".join(" ".join(c) for c in m["cmds"]) if m["cmds"] else m["hint"]
        text.append(f"- {m['name']} ({m['level']}): {how}")
emit("\n".join(text))

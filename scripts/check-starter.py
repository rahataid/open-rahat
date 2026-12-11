#!/usr/bin/env python3
"""Validate starter packaging, not application behavior."""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parents[1]
required = ["README.md", "CLAUDE.md", "START_PROMPT.md", "DEVELOPER_STRATEGY.md", "DEVELOPER_FEEDBACK.md", "STATUS.md", "docs/roadmap/BACKLOG.md", "docs/engineering/03-testing.md", ".claude/settings.json", ".claude/hooks/stop-reminder.py", "scripts/verify.py", "scripts/preflight.py", ".claude/HANDOFF.md", "templates/ci/quality-gates.yml"]
errors = [f"Missing {p}" for p in required if not (root/p).is_file()]
generated = {"node_modules", ".nx", ".next", "dist", ".artifacts"}
for p in root.rglob("*.json"):
    if generated & set(p.relative_to(root).parts): continue
    try: json.loads(p.read_text())
    except Exception as e: errors.append(f"{p}: {e}")
for p in root.glob(".claude/skills/*/SKILL.md"):
    if not p.read_text().startswith(f"---\nname: {p.parent.name}\n"): errors.append(f"Invalid skill metadata: {p}")
for p in root.glob(".claude/agents/*.md"):
    if not p.read_text().startswith(f"---\nname: {p.stem}\n"): errors.append(f"Invalid agent metadata: {p}")
for p in [*root.glob("scripts/*.py"), *root.glob(".claude/hooks/*.py")]:
    try: compile(p.read_text(), str(p), "exec")
    except SyntaxError as e: errors.append(str(e))
if errors:
    print("\n".join(errors), file=sys.stderr); sys.exit(1)
print(f"PASS: {len(required)} required paths; JSON and Python syntax; skill/agent metadata")
print("Blueprint only — no application tests executed.")

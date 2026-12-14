#!/usr/bin/env python3
"""Validate the Claude Code setup and project scaffolding, not application behavior."""
import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parents[1]
required = [
    "README.md", "CLAUDE.md", "DEVELOPER_STRATEGY.md", "DEVELOPER_FEEDBACK.md", "STATUS.md",
    "docs/BACKLOG.md", "docs/engineering/02-testing.md",
    ".claude/settings.json", ".claude/requirements.json", ".claude/HANDOFF.md",
    ".claude/hooks/session-start.py", ".claude/hooks/stop-reminder.py",
    "scripts/preflight.py", "scripts/verify.py", "scripts/verify.config.json",
    ".github/workflows/ci.yml", ".github/pull_request_template.md", ".github/labels.json",
    "scripts/gh-labels.py", "scripts/gh-pull.py", "docs/project/README.md",
]
errors = [f"Missing {p}" for p in required if not (root / p).is_file()]
generated = {"node_modules", ".nx", ".next", "dist", ".artifacts", ".git", ".venv", "venv", "__pycache__"}


def frontmatter(path):
    m = re.match(r"---\n(.*?)\n---\n", path.read_text(), re.S)
    return dict(l.split(":", 1) for l in m.group(1).splitlines() if ":" in l and not l.startswith(" ")) if m else None


for p in root.rglob("*.json"):
    if generated & set(p.relative_to(root).parts):
        continue
    try:
        json.loads(p.read_text())
    except Exception as e:
        errors.append(f"{p.relative_to(root)}: {e}")

for p in root.glob(".claude/skills/*/SKILL.md"):
    fm = frontmatter(p)
    if not fm or fm.get("name", "").strip() != p.parent.name or not fm.get("description", "").strip():
        errors.append(f"Invalid skill metadata (name must equal folder, description required): {p.relative_to(root)}")
    elif ": " in fm["description"].strip() and not fm["description"].strip()[0] in "\"'":
        errors.append(f"Skill description contains ': ' and is not quoted (invalid YAML): {p.relative_to(root)}")
for p in root.glob(".claude/agents/*.md"):
    fm = frontmatter(p)
    if not fm or fm.get("name", "").strip() != p.stem or not fm.get("description", "").strip():
        errors.append(f"Invalid agent metadata (name must equal file name, description required): {p.relative_to(root)}")
    elif ": " in fm["description"].strip() and not fm["description"].strip()[0] in "\"'":
        errors.append(f"Agent description contains ': ' and is not quoted (invalid YAML): {p.relative_to(root)}")
for p in [*root.glob("scripts/*.py"), *root.glob(".claude/hooks/*.py")]:
    try:
        compile(p.read_text(), str(p), "exec")
    except SyntaxError as e:
        errors.append(f"{p.relative_to(root)}: {e}")

settings = root / ".claude/settings.json"
if settings.is_file():
    try:
        s = json.loads(settings.read_text())
        for event, groups in s.get("hooks", {}).items():
            for g in groups:
                for h in g.get("hooks", []):
                    for ref in re.findall(r'\$CLAUDE_PROJECT_DIR/([^"\s]+)', h.get("command", "")):
                        if not (root / ref).is_file():
                            errors.append(f"{event} hook points at missing file {ref}")
        for plugin in s.get("enabledPlugins", {}):
            mp = plugin.split("@")[-1]
            if mp not in s.get("extraKnownMarketplaces", {}):
                errors.append(f"enabledPlugins {plugin}: marketplace '{mp}' is not declared in extraKnownMarketplaces")
    except ValueError:
        pass  # already reported above

try:
    docker_required = bool(json.loads((root / "scripts/verify.config.json").read_text()).get("docker_required"))
except (OSError, ValueError):
    docker_required = False
if docker_required:
    for p in ("Dockerfile", "compose.yaml", ".dockerignore"):
        if not (root / p).is_file():
            errors.append(f"Missing {p} (docker_required is true in scripts/verify.config.json)")
compose = root / "compose.yaml"
if compose.is_file() and not re.search(r"^  verify:\s*$", compose.read_text(), re.M):
    errors.append("compose.yaml must define a `verify` service (the Docker test environment)")
labels = root / ".github/labels.json"
if labels.is_file():
    try:
        for l in json.loads(labels.read_text()):
            if not {"name", "color", "description"} <= l.keys():
                errors.append(f"labels.json entry needs name, color, description: {l}")
    except ValueError:
        pass

req = root / ".claude/requirements.json"
if req.is_file():
    try:
        for t in json.loads(req.read_text()).get("tools", []):
            if not {"name", "check", "level"} <= t.keys() or t["level"] not in ("required", "recommended"):
                errors.append(f"requirements.json tool needs name, check and level required|recommended: {t}")
    except ValueError:
        pass

if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)
print(f"PASS: {len(required)} required paths; JSON and Python syntax; skill/agent metadata; hook targets; plugin marketplaces; requirements")
print("Setup validation only — no application tests executed.")

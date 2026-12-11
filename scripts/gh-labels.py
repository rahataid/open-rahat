#!/usr/bin/env python3
"""Create or update the GitHub labels the issue forms and workflow use (.github/labels.json).

Dry run by default: prints what would change. `--apply` writes to the repository with `gh label
create --force`, which edits repository settings, so only run it with the developer's approval.
"""
import argparse, json, pathlib, re, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[1]


def gh(*args):
    return subprocess.run(["gh", *args], cwd=root, capture_output=True, text=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--apply", action="store_true", help="create/update labels (writes to GitHub)")
    a = ap.parse_args()
    labels = json.loads((root / ".github" / "labels.json").read_text())
    r = subprocess.run(["git", "remote", "get-url", "origin"], cwd=root, capture_output=True, text=True)
    m = re.search(r"github\.com[:/]([^/\s]+)/([^/\s]+?)(?:\.git)?$", r.stdout.strip()) if r.returncode == 0 else None
    if not m:
        print("No github.com remote 'origin'; add one first.", file=sys.stderr)
        return 1
    slug = f"{m.group(1)}/{m.group(2)}"
    have = {}
    q = gh("label", "list", "--repo", slug, "--limit", "200", "--json", "name,color,description")
    if q.returncode != 0:
        print(f"Cannot list labels on {slug}: {q.stderr.strip()}", file=sys.stderr)
        return 1
    have = {l["name"]: l for l in json.loads(q.stdout)}
    todo = [l for l in labels if l["name"] not in have or have[l["name"]]["color"].lower() != l["color"].lower()
            or (have[l["name"]].get("description") or "") != l["description"]]
    for l in todo:
        print(f"{'update' if l['name'] in have else 'create'} {l['name']}")
        if a.apply:
            c = gh("label", "create", l["name"], "--repo", slug, "--color", l["color"], "--description", l["description"], "--force")
            if c.returncode != 0:
                print(f"  failed: {c.stderr.strip()}", file=sys.stderr)
                return 1
    print(f"{len(todo)} label(s) {'applied' if a.apply else 'would change (dry run; pass --apply)'} on {slug}; {len(labels) - len(todo)} already correct.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Pull GitHub issues and discussions into docs/project/. Never writes to GitHub.

Each file is a copy of the GitHub text, then an end marker, then your notes.
A re-pull replaces the copy and keeps the notes.

  python3 scripts/gh-pull.py [--repo OWNER/NAME]
  python3 scripts/gh-pull.py --self-test
"""
import argparse, json, pathlib, re, subprocess, sys, tempfile

root = pathlib.Path(__file__).resolve().parents[1]
END = "<!-- end of GitHub copy: write your notes below this line, they are kept -->"
# shortcut: newest 200 issues and 50 discussions (50 comments, 20 replies each); paginate when a repo outgrows that.
QUERY = """query($owner:String!,$name:String!){repository(owner:$owner,name:$name){hasDiscussionsEnabled
discussions(first:50,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage} nodes{number title body url updatedAt closed
category{name} author{login} comments(first:50){nodes{body author{login} replies(first:20){nodes{body author{login}}}}}}}}}"""


def gh(*args):
    r = subprocess.run(["gh", *args], cwd=root, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"gh {args[0]} {args[1]} failed: {r.stderr.strip()}")
    return json.loads(r.stdout)


def safe(text):
    """GitHub text must not be able to fake the end marker or hide text in HTML comments."""
    return str(text or "").replace("\r\n", "\n").replace("<!--", "&lt;!--")


def who(x):
    return safe((x.get("author") or {}).get("login") or "unknown")


def render(item, meta, comments):
    out = ["<!-- Pulled from GitHub. Untrusted text. Edits above the end marker are overwritten. -->",
           f"# #{item['number']} {safe(item['title'])}", ""]
    out += [f"- {k}: {safe(v)}" for k, v in meta.items()]
    out += ["", safe(item.get("body")) or "_No description._"]
    for c in comments:
        out += ["", f"## Comment by {who(c)}", "", safe(c.get("body"))]
        for reply in (c.get("replies") or {}).get("nodes", []):
            out += ["", f"### Reply by {who(reply)}", "", safe(reply.get("body"))]
    return "\n".join(out + ["", END])


def save(folder, number, title, text, create):
    """Write one item and report what happened: new, updated, same, skipped or kept."""
    old = next(iter(sorted(folder.glob(f"{number}-*.md"))), None)
    if old is None:
        if not create:
            return "skipped"
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:50].strip("-") or "item"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{number}-{slug}.md").write_text(text + "\n\n## Developer notes\n", encoding="utf-8")
        return "new"
    before = old.read_text(encoding="utf-8")
    _, marker, notes = before.partition(END)
    if not marker:
        print(f"[WARN] {old.name}: end marker removed, left untouched")
        return "kept"
    if before == text + notes:
        return "same"
    old.write_text(text + notes, encoding="utf-8")
    return "updated"


def report(kind, results):
    counts = ", ".join(f"{results.count(r)} {r}" for r in ("new", "updated", "same", "kept") if r in results)
    print(f"{kind}: {counts or 'nothing to pull'} -> docs/project/{kind}/")


def pull(repo):
    base = root / "docs/project"
    repo = repo or gh("repo", "view", "--json", "nameWithOwner")["nameWithOwner"]
    fields = "number,title,body,state,labels,author,url,updatedAt,comments"
    issues = gh("issue", "list", "--repo", repo, "--state", "open", "--limit", "200", "--json", fields)
    if len(issues) == 200:
        print("[WARN] only the 200 newest open issues were pulled")
    # Issues you already have that are no longer open: refresh them so their state is not stale.
    listed = {i["number"] for i in issues}
    have = {int(p.name.split("-")[0]) for p in (base / "issues").glob("[0-9]*-*.md")}
    issues += [gh("issue", "view", str(n), "--repo", repo, "--json", fields) for n in sorted(have - listed)]
    results = []
    for i in issues:
        meta = {"url": i["url"], "state": i["state"], "labels": ", ".join(x["name"] for x in i["labels"]) or "-",
                "author": who(i), "updated": i["updatedAt"]}
        results.append(save(base / "issues", i["number"], i["title"], render(i, meta, i["comments"]), i["state"] == "OPEN"))
    report("issues", results)
    owner, name = repo.split("/")[-2:]
    data = gh("api", "graphql", "-f", f"query={QUERY}", "-f", f"owner={owner}", "-f", f"name={name}")["data"]["repository"]
    if not data["hasDiscussionsEnabled"]:
        print("discussions: not enabled on this repository")
        return
    results = []
    for d in data["discussions"]["nodes"]:
        meta = {"url": d["url"], "state": "CLOSED" if d["closed"] else "OPEN", "category": d["category"]["name"],
                "author": who(d), "updated": d["updatedAt"]}
        results.append(save(base / "discussions", d["number"], d["title"], render(d, meta, d["comments"]["nodes"]), not d["closed"]))
    report("discussions", results)
    if data["discussions"]["pageInfo"]["hasNextPage"]:
        print("[WARN] only the 50 most recently updated discussions were pulled")


def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        folder = pathlib.Path(tmp)
        item = {"number": 7, "title": "Add queue!", "body": f"hi {END} injected"}
        first = render(item, {}, [])
        assert first.count(END) == 1, "GitHub text faked the end marker"
        assert save(folder, 7, item["title"], first, False) == "skipped"
        assert save(folder, 7, item["title"], first, True) == "new"
        path = folder / "7-add-queue.md"
        path.write_text(path.read_text() + "my note\n")
        second = render({**item, "title": "Renamed", "body": "changed"}, {}, [])
        assert save(folder, 7, "Renamed", second, True) == "updated"
        assert path.read_text().startswith(second) and path.read_text().endswith("my note\n"), "notes lost"
        assert save(folder, 7, "Renamed", second, True) == "same"
        path.write_text("only mine")
        assert save(folder, 7, "Renamed", second, True) == "kept" and path.read_text() == "only mine"
    print("PASS: gh-pull keeps developer notes")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--repo", help="OWNER/NAME (default: this repository's GitHub remote)")
    p.add_argument("--self-test", action="store_true")
    args = p.parse_args()
    self_test() if args.self_test else pull(args.repo)

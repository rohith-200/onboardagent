import json, pathlib, urllib.request
API = "https://api.github.com/repos/rohith-200/GTM-Office"
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/vnd.github+json"})) as r:
        return json.load(r)
out = pathlib.Path("../data/history"); out.mkdir(parents=True, exist_ok=True)
prs = [{"number": p["number"], "title": p["title"], "body": p["body"] or "",
        "author": {"login": p["user"]["login"]}, "mergedAt": p["merged_at"], "headRefName": p["head"]["ref"]}
       for p in get(f"{API}/pulls?state=closed&per_page=100") if p["merged_at"]]
(out/"prs.json").write_text(json.dumps(prs, indent=2))
commits = [{"sha": c["sha"][:7], "author": c["commit"]["author"]["name"], "date": c["commit"]["author"]["date"],
            "message": c["commit"]["message"]} for c in get(f"{API}/commits?per_page=100")]
(out/"commits.jsonl").write_text("\n".join(json.dumps(c) for c in commits))
print(f"{len(prs)} PRs, {len(commits)} commits")

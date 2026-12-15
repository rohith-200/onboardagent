"""Rebuild src/fixtures/*.json from data/org/org.json so sample people always match the directory.

Run from the repo root: python3 frontend/scripts/make-fixtures.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend/src/fixtures"
org = json.loads((ROOT / "data/org/org.json").read_text())
people = {p["id"]: p for p in org["people"]}
why = {c["person_id"]: c["why"] for c in org["connections"]["sam"]}
REPO = "https://github.com/rohith-200/GTM-Office"


def file(path): return {"type": "file", "label": path, "ref": path, "url": f"{REPO}/blob/main/{path}"}
def doc(path): return {**file(path), "type": "doc"}
def pr(n, title): return {"type": "pr", "label": f"PR #{n} · {title}", "ref": str(n), "url": f"{REPO}/pull/{n}"}
def suggest(pid, reason=None): return {"person": people[pid], "reason": reason or why[pid]}


ORG = {"type": "org", "label": "Company directory", "ref": "org.json"}
learner = {
    "id": "sam", "name": "Sam Taylor", "role": "Software Developer",
    "background": "TypeScript developer, new to the Next.js App Router",
    "start_date": "2026-12-14", "day": 2,
}
# "My orbit": direct connections as people, plus only the teams the new hire works with ("outside" teams are left out).
links = [c for c in org["connections"]["sam"] if c["tier"] == 1]
boss = {c["person_id"]: c["reports_to"] for c in org["org_chart"]}
people_and_hire = {**people, "sam": {"id": "sam", "name": org["new_hire"]["name"], "role": "Software Developer"}}
WORD = {  # the one-word role under each face
    "p_marcus": "Manager", "p_dana": "Director", "p_noah": "Frontend", "p_lena": "Backend", "p_priya": "Analyst",
    "p_aisha": "Product", "p_mei": "Design", "p_tomas": "Testing", "p_anand": "Access", "p_omar": "Platform",
    "p_grace": "HR", "p_julia": "Sales", "p_hannah": "Support", "p_carlos": "Growth", "p_sophie": "Revenue",
}


def brief(pid): return {k: people_and_hire[pid][k] for k in ("id", "name", "role")}


def chain(pid):
    """Everyone from the top of the company down to this person."""
    up = [pid]
    while boss.get(up[0]):
        up.insert(0, boss[up[0]])
    return [brief(p) for p in up]


def team_tree(team):
    """The team's people, each manager followed by their reports, with a depth for indenting."""
    ids = [p["id"] for p in org["people"] if p["team"] == team]
    def walk(pid, depth):
        yield {**brief(pid), "depth": depth}
        for other in ids:
            if boss.get(other) == pid:
                yield from walk(other, depth + 1)
    return [row for pid in ids if boss.get(pid) not in ids for row in walk(pid, 0)]


orbit = {
    "people": [{"person": people[c["person_id"]], "relationship": c["relationship"], "why": c["why"],
                "word": WORD[c["person_id"]], "chain": chain(c["person_id"]),
                "reports": [brief(p) for p, b in boss.items() if b == c["person_id"] and p in WORD.keys() | {"sam"}]} for c in links],
    "teams": [
        {
            "name": t["name"].replace(" (external client)", ""), "external": "(external client)" in t["name"],
            "does": t["does"], "contributions": t["contributions"], "when_to_contact": t["when_to_contact"],
            "contact": people[t["contact_id"]],
            "reach_via": people[t["reach_via"]]["name"] if t["reach_via"] else None,
            "reach_via_id": t["reach_via"],
            "tree": team_tree(t["name"]),
            "member_ids": [c["person_id"] for c in links if people[c["person_id"]]["team"] == t["name"]],
        }
        for t in org["teams"] if t["zone"] == "overlap"
    ],
}
fixtures = {
    "orbit": orbit,
    "learner": {
        "learner": learner,
        "memory": [
            {"label": "Background", "value": learner["background"], "when": "Day 1"},
            {"label": "Struggled with", "value": "Lead stage transitions", "when": "Day 1"},
            {"label": "Already asked", "value": "How do lead stages work?", "when": "Day 1"},
            {"label": "Completed", "value": "Local setup, AGENTS.md", "when": "Day 1"},
            {"label": "Access requests", "value": "None yet", "when": "Day 1"},
        ],
        "graph_path": ["Sam", "asked", "lead stages", "defined in", "lead-state.ts"],
    },
    "welcome": {
        "learner": learner,
        "project": org["project"],
        "team": [p for p in org["people"] if p["is_on_my_team"]],
        "key_contacts": [suggest(p) for p in ("p_marcus", "p_noah", "p_priya", "p_anand", "p_grace", "p_hannah")],
        "sources": [doc("README.md"), ORG],
    },
    "welcome-back": {
        "message": "Welcome back, Sam. Yesterday you finished setup, but lead stages were confusing, so today I'll start from lead-state.ts rather than the UI. Next up is discovery.",
        "recalled": [
            {"label": "Completed", "value": "Local setup, AGENTS.md", "when": "Day 1"},
            {"label": "Struggled with", "value": "Lead stage transitions", "when": "Day 1"},
        ],
        "next_step": "Understand discovery: src/lib/discover.ts",
    },
    "plan": {"items": [
        {"id": "setup", "day": 1, "title": "Run the app locally", "detail": "Install it and start it with sample data.", "status": "done", "refs": [doc("README.md")]},
        {"id": "agents", "day": 1, "title": "Read the project rules", "detail": "This Next.js version differs from older guides.", "status": "done", "refs": [doc("AGENTS.md")]},
        {"id": "stages", "day": 2, "title": "Understand lead stages", "detail": "Start from the code, then look at the board.", "status": "in_progress", "refs": [file("src/lib/lead-state.ts")]},
        {"id": "discover", "day": 2, "title": "Understand discovery", "detail": "See how companies are found, sourced and scored.", "status": "todo", "refs": [file("src/lib/discover.ts")]},
        {"id": "outbox", "day": 3, "title": "Trace a draft to sending", "detail": "Follow one draft through rep approval.", "status": "todo", "refs": [file("src/app/api/messages/review/route.ts"), doc("docs/frontend-outbox.md")]},
        {"id": "scope", "day": 4, "title": "Agree your first change", "detail": "Check the rules with Priya and the scope with Aisha.", "status": "todo", "refs": [doc("docs/frontend-pipeline.md")]},
        {"id": "ship", "day": 5, "title": "Ship a pipeline change", "detail": "Open a small pull request and ask Noah to review it.", "status": "todo", "refs": [file("src/components/workspace/pipeline-workspace.tsx")]},
    ]},
    "ask": {
        "message_id": "m_001",
        "answer": "You'll need an Azure account to run the deploy pipeline. Access is granted by Technical Support, not your team. Ask for **Contributor** on the `gtm-dev` subscription.",
        "sources": [{"type": "org", "label": "Tool owners: Azure", "ref": "org.json#tools.azure"}],
        "people": [suggest("p_anand", "Grants Azure subscription access for new engineers")],
        "recalled": [{"label": "Access requests", "value": "None yet", "when": "Day 1"}],
    },
    "ask-auto-send": {
        "message_id": "m_002",
        "answer": "**No.** Every draft needs a rep's approval before it is sent, however confident the AI is.\n\nNew drafts start as `pending_approval`. An email is only sent when a rep chooses **Approve and send**.",
        "sources": [doc("README.md"), pr(6, "send via Gmail API"), file("src/app/api/messages/review/route.ts")],
        "people": [suggest("p_priya", "Explains the approval rule and why it exists")],
        "recalled": [{"label": "Background", "value": learner["background"], "when": "Day 1"}],
    },
    "replay": {
        "checkpoint_id": "cp_REPLACE_ME",
        "title": "How the outbox was built",
        "pr": pr(7, "add outreach drafts and outbox"),
        "steps": [
            {"n": 1, "title": "Started from the draft types", "detail": "Defined the draft shape in the shared contract first.", "kind": "step", "files": ["src/contract/types.ts"]},
            {"n": 2, "title": "Tried sending straight from the draft view", "detail": "Dropped it: it skipped the rep-approval rule.", "kind": "dead_end", "files": []},
            {"n": 3, "title": "Added the approve step before send", "detail": "Only approved drafts can be sent.", "kind": "step", "files": ["src/lib/lead-state.ts"]},
        ],
    },
}
fixtures["tools"] = {
    **org["tool_guide"],
    "tools": [{**t, "owner": {k: people[t["owner_id"]][k] for k in ("id", "name", "role")}} for t in org["tools"]],
}
OUT.mkdir(parents=True, exist_ok=True)
for name, data in fixtures.items():
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
for item in (s for f in fixtures.values() for s in [*f.get("sources", []), *(r for i in f.get("items", []) for r in i["refs"])]):
    if "/blob/" in item.get("url", ""):
        assert (ROOT / "sample_repo/gtm-office" / item["ref"]).exists(), item["ref"]
print("wrote", ", ".join(fixtures))

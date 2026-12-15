"""Load data/org/org.json into Cognee's "org" dataset (Person F).

Run from backend/:  python ingest/ingest_org.py            (uses the AI key)
                    python ingest/ingest_org.py --dry-run  (prints the text only, no AI calls)
"""
import asyncio, json, pathlib, sys

ORG = pathlib.Path(__file__).resolve().parents[2] / "data/org/org.json"


def org_docs(org):
    """One short, plain-sentence document per project, person and team, so each search hit stands alone."""
    people = {p["id"]: p for p in org["people"]}
    name = lambda pid: people[pid]["name"]
    hire = org["new_hire"]
    boss = {c["person_id"]: c["reports_to"] for c in org["org_chart"]}
    links = {c["person_id"]: c for c in org["connections"][hire["id"]]}
    zones = {"core": f"{hire['name']}'s own team", "overlap": f"a team that works with {hire['name']}'s team",
             "outside": f"outside {hire['name']}'s usual circle"}

    pr = org["project"]
    yield "\n".join([f"Source: org.json, project. {pr['name']} at {org['company']}: {pr['about']}",
                     "What is expected of new developers: " + "; ".join(pr["expectations"]) + ".",
                     "Where the project is now: " + "; ".join(pr["current_state"]) + ".",
                     "Long-term goals: " + "; ".join(pr["long_term_goals"]) + ".",
                     "What the team is focused on now: " + "; ".join(pr["hot_now"]) + "."])

    for p in org["people"]:
        out = [f"Source: org.json, people. {p['name']} is {p['role']} on the {p['team']} team.",
               f"{p['name']} can help with {', '.join(p['expertise'])}.",
               f"{p['name']} works from {p['office']}" + (f", desk {p['desk']}" if p.get("desk") else "") + f" ({p['timezone']}).",
               f"Contact {p['name']} at {p['email']} or {p['phone']}."]
        if boss.get(p["id"]):
            out.append(f"{p['name']} reports to {name(boss[p['id']])}.")
        for t in org["tools"]:
            if t["owner_id"] == p["id"] and not t.get("self_serve"):
                out.append(f"{p['name']} owns {t['name']} and gives access to it. How to request {t['name']}: {t['how_to_request']}.")
        if c := links.get(p["id"]):
            tier = "first-tier (direct)" if c["tier"] == 1 else "second-tier (indirect)"
            out.append(f"{p['name']} is a {tier} connection for {hire['name']}, relationship: {c['relationship'].replace('_', ' ')}. {c['why']}.")
            if c["introduced_by"]:
                out.append(f"{hire['name']} should reach {p['name']} through {name(c['introduced_by'])}.")
        yield "\n".join(out)

    for t in org["teams"]:
        via = f" Go through {name(t['reach_via'])} first." if t["reach_via"] else ""
        work = f"Major contributions: {'; '.join(t['contributions'])}. " if t.get("contributions") else ""
        yield (f"Source: org.json, teams. The {t['name']} team is {zones[t['zone']]}. What it does: {t['does']}. "
               f"{work}Contact it for: {t['when_to_contact']}. Its contact person is {name(t['contact_id'])}.{via}")

    guide = org["tool_guide"]
    groups = {}
    for t in org["tools"]:
        groups.setdefault(t["category"], []).append(t["name"])
    yield "\n".join([f"Source: org.json, tool checklist from the {guide['space']}. Tools {hire['name']} needs as a new developer, in order.",
                     *(f"{group}: {', '.join(names)}." for group, names in groups.items()), guide["start"]])
    yield f"Source: org.json, key rules from the {guide['space']}. Where to find API keys and how to handle them: " + ". ".join(guide["key_rules"]) + "."
    for t in org["tools"]:
        key = (f"Key needed: {', '.join(t['key']['names'])}. Where to find it: {t['key']['where']}. The key itself is never written here."
               if t["key"] else "No key needed.")
        yield "\n".join([f"Source: org.json, tool guide {t['guide']}. {t['name']}: {t['purpose']}. Needed: {t['category']}.",
                         *([f"Set up first: {', '.join(t['needs'])}."] if t["needs"] else []),
                         f"How to get access to {t['name']}: {t['how_to_request']}. Ask {name(t['owner_id'])} for help.",
                         f"How to install or set up {t['name']}: " + "; ".join(f"{n}. {step}" for n, step in enumerate(t["steps"], 1)) + ".",
                         *([f"Terminal commands for {t['name']}: " + ", then ".join(f"`{c['run']}`" for c in t["commands"]) + f". {guide['commands_note']}"] if t["commands"] else []),
                         key, f"How to check {t['name']} works: {t['check']}.",
                         *(f"If {t['name']} has this problem: {f['problem']}. Fix: {f['fix']}." for f in t["fixes"])])


async def main(docs):
    from dotenv import load_dotenv
    load_dotenv(".env")
    import cognee
    await cognee.add(docs, dataset_name="org")
    await cognee.cognify(datasets=["org"])


if __name__ == "__main__":
    docs = list(org_docs(json.loads(ORG.read_text())))
    print(f"org: {len(docs)} docs")
    if "--dry-run" in sys.argv:
        print("\n\n".join(docs))
    else:
        asyncio.run(main(docs))
        print("done")

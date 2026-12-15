"""GET /api/welcome?learner_id= (Person F): the first-visit welcome window."""
import json

from fastapi import APIRouter

from app import main as core
from app.routes.people import directory, org_context, suggestions

router = APIRouter(prefix="/api")
_cache: dict[tuple, dict] = {}  # one AI call per learner per day, so reopening the window is instant and free


@router.get("/welcome")
async def welcome(learner_id: str):
    learner = core.load_l(learner_id)["learner"]
    key = (learner_id, learner["day"])
    if key not in _cache:
        _cache[key] = await build(learner)
    return {"learner": learner, **_cache[key]}


async def build(learner):
    org, people = json.loads(core.ORG_FILE.read_text()), core.org_people()
    contacts = await org_context("Who should a new developer know: manager, onboarding buddy, IT access, business analyst, HR?")
    code = await core.search("What does GTM Office do, and what are its main rules?", ["codebase"], core.SearchType.CHUNKS)
    memory = await core.search(f"What is {learner['name']}'s background?", [f"learner_{learner['id']}"], core.SearchType.CHUNKS)
    out = await core.ask_json(
        "You write the welcome page for a new developer. Use ONLY the context. Return JSON: "
        '{"about": str (2-3 plain sentences about the project, fitted to their background), '
        '"key_contacts": [{"id": str, "reason": str (one short sentence)}]}. '
        "key_contacts: 4-6 people from the directory, including their manager, onboarding buddy, IT access and business analyst.",
        f"New developer: {learner['name']}, {learner['role']}. Background: {learner['background']}\n"
        f"Memory (Cognee):\n{core._ctx(memory, 2000)}\n\nProject: {org['project']['about']}\nCode (Cognee):\n{core._ctx(code, 4000)}\n\n"
        f"People (Cognee):\n{contacts}\n\nDirectory: {directory(people)}")
    about = out.get("about")
    sources = [{"type": "org", "label": "Company directory", "ref": "org.json"}]
    if code:
        sources.insert(0, {"type": "doc", "label": "README.md", "ref": "README.md"})
    return {
        # Goals, status and expectations are facts, so they come from the directory unchanged.
        "project": {**org["project"], "about": about if isinstance(about, str) and about.strip() else org["project"]["about"]},
        "team": [p for p in people.values() if p["is_on_my_team"]],
        "key_contacts": suggestions(out.get("key_contacts"), people, 6),
        "sources": sources,
    }

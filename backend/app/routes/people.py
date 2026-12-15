"""GET /api/people?need= (Person F): who can help with something, found through Cognee's org dataset."""
import json

from fastapi import APIRouter, HTTPException

from app import main as core

router = APIRouter(prefix="/api")


def suggestions(picks, people, limit):
    """Turn the model's [{id, reason}] into contract PersonSuggestions, dropping unknown and repeated ids."""
    out = {}
    for p in picks if isinstance(picks, list) else []:
        pid = p.get("id") if isinstance(p, dict) else None
        if pid in people and pid not in out:
            out[pid] = {"person": people[pid], "reason": str(p.get("reason") or f"Can help with {people[pid]['expertise'][0]}")}
    return list(out.values())[:limit]


async def org_context(question):
    """People always come from Cognee memory first; without it this feature stops, by design."""
    found = await core.search(question, ["org"], core.SearchType.CHUNKS)
    if not found:
        raise HTTPException(503, "The company directory isn't in Cognee yet. Run: python ingest/ingest_org.py")
    return core._ctx(found, 6000)


def directory(people):
    return json.dumps([{k: p[k] for k in ("id", "name", "role", "team", "expertise", "owns_tools")} for p in people.values()])


@router.get("/people")
async def find_people(need: str = ""):
    need = need.strip()[:500]
    if not need:
        raise HTTPException(400, "Tell me what you need help with.")
    people = core.org_people()
    context = await org_context(f"{need}. Who owns this, or who can help with it?")
    out = await core.ask_json(
        "You match a new developer's need to the right people at their company. Use ONLY the context and directory. "
        "Pick the best 1-2 people, or none if nobody fits. Prefer whoever owns the tool or does the work over leaders. "
        "If the context says to reach someone through another person, say so in the reason. "
        'Return JSON: {"people": [{"id": str, "reason": str (one short sentence)}]}',
        f"Need: {need}\n\nContext (Cognee):\n{context}\n\nDirectory: {directory(people)}")
    return {"people": suggestions(out.get("people"), people, 2)}

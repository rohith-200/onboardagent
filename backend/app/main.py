"""OnboardAgent backend (Person B). Run from backend/:  uvicorn app.main:app --port 8000"""
import asyncio, datetime, json, os, pathlib, re, uuid

from dotenv import load_dotenv
load_dotenv(".env")

import cognee
from cognee import SearchType
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from openai import OpenAI
from pydantic import BaseModel

DATA = pathlib.Path(__file__).resolve().parents[2] / "data"
LEARNERS = DATA / "learners"
LEARNERS.mkdir(parents=True, exist_ok=True)
ORG_FILE = DATA / "org" / "org.json"
MODEL = os.getenv("CHAT_MODEL", "Qwen/Qwen3-30B-A3B-Instruct-2507")
llm = OpenAI(base_url=os.environ["LLM_ENDPOINT"], api_key=os.environ["LLM_API_KEY"])
KNOWLEDGE = ["codebase", "history", "senior_sessions", "org"]
_write_lock = asyncio.Lock()

app = FastAPI(title="OnboardAgent")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(HTTPException)
async def http_err(_, e: HTTPException):
    return JSONResponse(status_code=e.status_code, content={"error": str(e.detail)})


@app.exception_handler(Exception)
async def any_err(_, e: Exception):
    return JSONResponse(status_code=500, content={"error": str(e)[:300]})


# ---------- helpers ----------
def _flat(results):
    out = []
    for r in results or []:
        items = r.get("search_result", r) if isinstance(r, dict) else r
        if not isinstance(items, list):
            items = [items]
        for it in items:
            if isinstance(it, dict):
                it = it.get("text") or it.get("content") or json.dumps(it, default=str)[:1500]
            out.append(str(it))
    return out


async def search(q, datasets, kind=SearchType.GRAPH_COMPLETION):
    """Search each dataset separately; a dataset that doesn't exist yet is skipped, not fatal."""
    async def one(ds):
        try:
            return _flat(await cognee.search(query_text=q, datasets=[ds], query_type=kind))
        except Exception as e:
            print(f"[search] skip {ds}: {str(e)[:100]}")
            return []
    parts = await asyncio.gather(*(one(ds) for ds in datasets))
    return [x for p in parts for x in p]


def _ctx(chunks, limit=12000):
    text, out = 0, []
    for c in chunks:
        if text + len(c) > limit:
            break
        out.append(c)
        text += len(c)
    return "\n---\n".join(out) or "(no context found)"


def _ask_json(system, user):
    r = llm.chat.completions.create(model=MODEL, temperature=0.2, max_tokens=1800,
                                    messages=[{"role": "system", "content": system},
                                              {"role": "user", "content": user}])
    txt = r.choices[0].message.content or ""
    m = re.search(r"\{.*\}", txt, re.S)
    if not m:
        raise HTTPException(502, "Model did not return JSON")
    return json.loads(m.group(0))


async def ask_json(system, user):
    return await asyncio.to_thread(_ask_json, system, user)



SAMPLE = DATA.parent / "sample_repo" / "gtm-office"
def real_refs(refs):
    keep = []
    for r in refs or []:
        ref = str(r.get("ref", "")).lstrip("/")
        if r.get("type") == "pr" and ref.lstrip("#").isdigit() and int(ref.lstrip("#")) <= 9:
            keep.append(r)
        elif ref and (SAMPLE / ref).exists() or (SAMPLE / "src" / ref).exists():
            keep.append(r)
    return keep


_SAMPLE = DATA.parent / "sample_repo" / "gtm-office"
def _keep_sources(srcs):
    keep = []
    for x in srcs or []:
        ref = str(x.get("ref", "")).lstrip("/")
        if x.get("type") == "file" and not ((_SAMPLE / ref).exists() or (_SAMPLE / "src" / ref).exists()):
            continue
        keep.append(x)
    return keep


_SAMPLE = DATA.parent / "sample_repo" / "gtm-office"
def _keep_sources(srcs):
    keep = []
    for x in srcs or []:
        ref = str(x.get("ref", "")).lstrip("/")
        if x.get("type") == "file" and not ((_SAMPLE / ref).exists() or (_SAMPLE / "src" / ref).exists()):
            continue
        keep.append(x)
    return keep


def org_people():
    if not ORG_FILE.exists():
        return {}
    return {p["id"]: p for p in json.loads(ORG_FILE.read_text()).get("people", [])}


def _lpath(i):
    return LEARNERS / f"{i}.json"


def load_l(i):
    p = _lpath(i)
    if not p.exists():
        raise HTTPException(404, f"Unknown learner '{i}'. Create it with POST /api/learner first.")
    return json.loads(p.read_text())


def save_l(d):
    _lpath(d["learner"]["id"]).write_text(json.dumps(d, indent=2))


async def _cognee_write(dataset, text):
    async with _write_lock:
        try:
            await cognee.add(text, dataset_name=dataset)
            await cognee.cognify(datasets=[dataset])
        except Exception as e:
            print(f"[memory] write failed: {e}")


async def remember(i, label, value):
    """Save a fact about the learner: to Cognee (the real memory) and to a small JSON list for the UI panel."""
    d = load_l(i)
    L = d["learner"]
    fact = {"label": label, "value": value, "when": f"Day {L['day']}"}
    d["facts"].append(fact)
    save_l(d)
    asyncio.create_task(_cognee_write(f"learner_{i}", f"{L['name']} (new hire, learner id {i}), Day {L['day']}: {label}: {value}"))
    return fact


# ---------- models ----------
class NewLearner(BaseModel):
    id: str
    name: str
    role: str
    background: str


class AskBody(BaseModel):
    learner_id: str
    question: str


class FeedbackBody(BaseModel):
    learner_id: str
    message_id: str
    rating: str
    note: str | None = None


class StatusBody(BaseModel):
    status: str


# ---------- endpoints ----------
@app.get("/api/health")
async def health():
    return {"ok": True, "llm": "nebius", "datasets": KNOWLEDGE}


@app.post("/api/learner")
async def create_learner(b: NewLearner):
    if _lpath(b.id).exists():
        return load_l(b.id)["learner"]
    learner = {"id": b.id, "name": b.name, "role": b.role, "background": b.background,
               "start_date": datetime.date.today().isoformat(), "day": 1}
    save_l({"learner": learner, "facts": [], "plan": None, "messages": {}, "graph_path": []})
    await remember(b.id, "Background", f"{b.role}. {b.background}")
    return learner


@app.post("/api/learner/{i}/advance-day")
async def advance_day(i: str):
    """Demo helper: move the learner to the next onboarding day."""
    d = load_l(i)
    d["learner"]["day"] += 1
    save_l(d)
    return d["learner"]


@app.get("/api/learner/{i}")
async def get_learner(i: str):
    d = load_l(i)
    return {"learner": d["learner"], "memory": d["facts"][-12:], "graph_path": d.get("graph_path", [])}


@app.get("/api/learner/{i}/welcome-back")
async def welcome_back(i: str):
    d = load_l(i)
    L = d["learner"]
    mem = await search(f"What has {L['name']} done so far, what did they ask, what confused them, and what is next?",
                       [f"learner_{i}"])
    if not mem:
        return {"message": f"Welcome, {L['name']}! Let's start your first week.", "recalled": [], "next_step": "Open your ramp plan"}
    plan = [p["title"] for p in (d.get("plan") or {}).get("items", []) if p["status"] != "done"]
    return await ask_json(
        "You are OnboardAgent, an onboarding mentor. Write a warm 2-sentence welcome-back message for a new developer "
        "that cites what they did and, FIRST, anything they were confused by (say how you will explain it differently today), based ONLY on the memory given. Keep each fact's original day. Return JSON: "
        '{"message": str, "recalled": [{"label": str, "value": str, "when": str}], "next_step": str}. '
        "recalled: 2-4 short facts you used.",
        f"Learner: {L['name']}, today is Day {L['day']}.\nMemory from Cognee:\n{_ctx(mem)}\nOpen plan items: {plan}")


@app.post("/api/ask")
async def ask(b: AskBody):
    d = load_l(b.learner_id)
    L = d["learner"]
    know, mem = await asyncio.gather(
        search(b.question, KNOWLEDGE, SearchType.CHUNKS),
        search(f"What do we know about {L['name']}'s background, struggles, past questions and access requests?",
               [f"learner_{b.learner_id}"]))
    people = org_people()
    directory = [{k: p[k] for k in ("id", "name", "role", "team", "expertise", "owns_tools")} for p in people.values()]
    out = await ask_json(
        "You are OnboardAgent, a mentor for a new developer joining the GTM-Office codebase. Answer using ONLY the "
        "context. Answer THE CURRENT QUESTION only; learner memory may change depth and tone, never the topic. Never invent numbers, thresholds or behaviour that are not in the context. For a broad question, give a short overview of the architecture and main folders. Adapt to the learner memory: skip what they already know; if something confused them before, "
        "explain more simply, starting from the code. Cite sources (file paths, PR numbers, commits, checkpoints, "
        "org docs) that appear in the context. Suggest 0-2 people from the directory ONLY if a person can actually "
        "help with THIS question (tool access, business rules, owner of a feature). For general code questions suggest nobody. Return JSON: "
        '{"answer": str (markdown, max 120 words), "sources": [{"type": "file|pr|commit|checkpoint|doc|org", '
        '"label": str, "ref": str}], "people": [{"id": str, "reason": str}], '
        '"recalled": [{"label": str, "value": str, "when": str}], "topic": str (2-4 words)}',
        f"Learner: {L['name']}, Day {L['day']}, {L['role']}\nLearner memory (Cognee):\n{_ctx(mem, 3000)}\n\n"
        f"Knowledge (Cognee):\n{_ctx(know)}\n\nPeople directory: {json.dumps(directory)}\n\nQuestion: {b.question}")
    mid = "m_" + uuid.uuid4().hex[:8]
    d = load_l(b.learner_id)
    d["messages"][mid] = {"question": b.question, "topic": out.get("topic", "")}
    src = (out.get("sources") or [{}])[0].get("label", "the codebase")
    d["graph_path"] = [L["name"], "asked about", out.get("topic", b.question[:30]), "answered from", src]
    save_l(d)
    await remember(b.learner_id, "Asked", b.question)
    return {
        "message_id": mid,
        "answer": out.get("answer", ""),
        "sources": _keep_sources(out.get("sources", [])),
        "people": [{"person": people[p["id"]], "reason": p.get("reason", "")}
                   for p in out.get("people", []) if p.get("id") in people][:2],
        "recalled": out.get("recalled", []),
    }


@app.post("/api/feedback")
async def feedback(b: FeedbackBody):
    d = load_l(b.learner_id)
    msg = d["messages"].get(b.message_id, {"question": "a recent question", "topic": ""})
    if b.rating == "confused":
        value = f"Was still confused by the answer to '{msg['question']}'. Explain {msg['topic'] or 'this'} more simply, starting from the code."
    else:
        value = f"Found the answer to '{msg['question']}' helpful."
    await remember(b.learner_id, "Feedback", value + (f" Note: {b.note}" if b.note else ""))
    improve = getattr(cognee, "improve", None) or getattr(cognee, "memify", None)
    if improve:
        async def _run():
            try:
                await improve(datasets=[f"learner_{b.learner_id}"])
            except Exception as e:
                print(f"[improve] skipped: {e}")
        asyncio.create_task(_run())
    return {"ok": True, "learned": value}


@app.get("/api/plan/{i}")
async def get_plan(i: str):
    d = load_l(i)
    if d.get("plan"):
        return d["plan"]
    L = d["learner"]
    ctx = await search("What are the main modules, pipeline stages, rules and setup steps a new developer must learn?",
                       ["codebase", "history"])
    plan = await ask_json(
        "You are OnboardAgent. Build a first-week onboarding plan (Days 1-5, exactly 6 items) for a new developer on "
        "GTM-Office, fitted to their background, based ONLY on the context. Include one real first task on Day 4. "
        'Return JSON: {"items": [{"id": "p1", "day": int, "title": str (max 10 words), "detail": str (1 sentence), '
        '"status": "todo", "refs": [{"type": "file|pr|doc", "label": str, "ref": str}]}]}',
        f"Learner: {L['name']}, {L['role']}. Background: {L['background']}\nContext (Cognee):\n{_ctx(ctx)}")
    for n, item in enumerate(plan.get("items", []), 1):
        item["id"], item["status"] = f"p{n}", "todo"
        item["refs"] = real_refs(item.get("refs"))
    d = load_l(i)
    d["plan"] = plan
    save_l(d)
    await remember(i, "Ramp plan", "; ".join(f"Day {x['day']}: {x['title']}" for x in plan.get("items", [])))
    return plan


@app.post("/api/plan/{i}/items/{item_id}")
async def set_plan_item(i: str, item_id: str, b: StatusBody):
    d = load_l(i)
    item = next((x for x in (d.get("plan") or {}).get("items", []) if x["id"] == item_id), None)
    if not item:
        raise HTTPException(404, f"No plan item {item_id}")
    item["status"] = b.status
    save_l(d)
    word = {"done": "Completed", "in_progress": "Working on"}.get(b.status, "Reopened")
    await remember(i, word, item["title"])
    return item


@app.get("/api/replay")
async def replay(learner_id: str, topic: str = "how the outbox was built"):
    load_l(learner_id)
    ctx = await search(topic, ["senior_sessions", "history"], SearchType.CHUNKS)
    out = await ask_json(
        "You are OnboardAgent. Replay how a senior engineer actually did a task, step by step, based ONLY on the "
        "context (Entire checkpoints, PRs, commits). Mark any approach that was tried and abandoned as kind "
        '"dead_end". Return JSON: {"checkpoint_id": str ("unknown" if none), "title": str, '
        '"pr": {"type": "pr", "label": str, "ref": str} or null, '
        '"steps": [{"n": int, "title": str, "detail": str, "kind": "step|dead_end", "files": [str]}]} (3-6 steps)',
        f"Topic: {topic}\nContext (Cognee):\n{_ctx(ctx)}")
    if out.get("checkpoint_id", "unknown") != "unknown":
        out["pr"] = None
    await remember(learner_id, "Watched replay", out.get("title", topic))
    return out


# ---------- welcome window + people directory ----------
@app.get("/api/welcome")
async def welcome(learner_id: str):
    d = load_l(learner_id)
    L = d["learner"]
    if d.get("welcome"):
        return d["welcome"]
    org = json.loads(ORG_FILE.read_text()) if ORG_FILE.exists() else {"project": {}, "people": []}
    ctx = await search("What is the GTM Office project, its current state, goals, current priorities and what is "
                       "expected from a new developer?", ["org", "codebase", "history"])
    proj = await ask_json(
        "You are OnboardAgent writing a welcome page for a new developer. Use ONLY the context and the project "
        "record. Return JSON: {\"name\": str, \"about\": str (2-3 sentences), \"expectations\": [str], "
        "\"current_state\": [str], \"long_term_goals\": [str], \"hot_now\": [str]} (3-5 short bullets each).",
        f"Project record: {json.dumps(org.get('project', {}))}\nContext (Cognee):\n{_ctx(ctx)}")
    people = org.get("people", [])
    team = [p for p in people if p.get("is_on_my_team")]
    contacts = [{"person": p, "reason": f"{p['role']}: {', '.join(p.get('expertise', [])[:3])}"}
                for p in people if not p.get("is_on_my_team")][:4]
    out = {"learner": L, "project": {**org.get("project", {}), **proj}, "team": team, "key_contacts": contacts,
           "sources": [{"type": "org", "label": "Company directory", "ref": "data/org/org.json"},
                       {"type": "doc", "label": "GTM-Office README", "ref": "README.md"}]}
    d = load_l(learner_id)
    d["welcome"] = out
    save_l(d)
    await remember(learner_id, "Saw welcome", f"Read the project welcome; team: {', '.join(p['name'] for p in team)}")
    return out


@app.get("/api/people")
async def people_for(need: str):
    people = org_people()
    ctx = await search(f"Who can help with: {need}? Who owns or grants access to it?", ["org"])
    directory = [{k: p[k] for k in ("id", "name", "role", "team", "expertise", "owns_tools")} for p in people.values()]
    out = await ask_json(
        "Pick the 1-2 people who can best help with the need, using ONLY the directory and context. "
        "Return JSON: {\"people\": [{\"id\": str, \"reason\": str (one line)}]}",
        f"Need: {need}\nDirectory: {json.dumps(directory)}\nContext (Cognee):\n{_ctx(ctx, 4000)}")
    return {"people": [{"person": people[p["id"]], "reason": p.get("reason", "")}
                       for p in out.get("people", []) if p.get("id") in people][:2]}

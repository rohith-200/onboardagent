# Hola: welcome aboard

**Hola (project name: OnboardAgent) is an onboarding mentor for new developers. It learns the code, the team and the person, so day 2 picks up where day 1 left off.**

Built for the Agentic AI Hackathon 2.0, **Track 6: Developer Onboarding Copilot**.

- [The problem](#the-problem)
- [What it does](#what-it-does)
- [Try it in 5 minutes](#try-it-in-5-minutes) (no keys, no cost)
- [Run the full app](#run-the-full-app)
- [How it works](#how-it-works)
- [Where the data comes from](#where-the-data-comes-from)
- [How we use Cognee, Entire and Nebius](#how-we-use-cognee-entire-and-nebius)
- [Find your way around the code](#find-your-way-around-the-code)
- [API](#api)
- [If something goes wrong](#if-something-goes-wrong)
- [Words you may not know](#words-you-may-not-know)
- [Current status](#current-status)

## The problem

New developers take weeks to learn a codebase and its unwritten rules. The answers are spread across code, pull requests and other people's heads, and a new hire often doesn't know who to ask. Most chat tools also forget them between sessions.

## What it does

The demo follows **Sam Taylor**, a TypeScript developer who is new to the Next.js App Router. Sam is joining the team behind **GTM Office**, a real app that finds sales leads and drafts outreach for a person to approve.

| Feature | What Sam sees |
|---|---|
| **Welcome window** | The project, what's expected, where it is now, its goals and the team |
| **My journey** | A first-week plan, day by day, with steps to mark complete |
| **Co-pilot chat** | Answers that cite a file, pull request, commit, checkpoint or the company directory |
| **Who can help** | The right person for a question, with contact details and a message draft |
| **My orbit** | A map of Sam's team, direct contacts and the teams around them, with reporting lines |
| **Memory panel** | What Hola remembers about Sam |
| **Welcome back** | A recap that uses what Sam did and found confusing earlier |
| **Replay a senior** | How an experienced developer did a real task, including what they tried and dropped |

## Try it in 5 minutes

This runs the screens with sample data. You need no API key and no backend, and it costs nothing.

**You need:** [Git](https://git-scm.com), [Node.js](https://nodejs.org) 22 or newer, and [pnpm](https://pnpm.io/installation).

```bash
git clone https://github.com/rohith-200/onboardagent.git
cd onboardagent/frontend
pnpm install
VITE_USE_MOCKS=true pnpm dev
```

Open **http://localhost:5173**, then:

1. Click through the welcome window and choose **Start my first week**.
2. Choose **I need access to the Azure account**. Anand's card appears under the answer.
3. Choose **See in my orbit** on that card.
4. Choose a team circle to see what the team does and who leads it.
5. Go back to **My journey** and mark a step complete.

Sample mode has canned answers for two topics: Azure access and auto-sending drafts. Reloading the page resets it.

## Run the full app

This uses real AI answers and real memory.

**You also need:** Python 3.11, [uv](https://docs.astral.sh/uv/getting-started/installation/) (it installs Python packages) and a [Nebius Token Factory](https://tokenfactory.nebius.com) API key.

> **Cost:** loading the data and asking questions both make Nebius API calls, which use your credits or are billed to you. Check your balance first.

### 1. Install the backend

From the top folder of the repo:

```bash
uv venv --python 3.11
uv pip install -r requirements.txt
cp .env.example backend/.env
```

### 2. Add your settings

Open `backend/.env` and replace both `paste-your-nebius-key` values with your key. Then add these two lines, using the **full path** to your copy of the repo:

```dotenv
SYSTEM_ROOT_DIRECTORY="/full/path/to/onboardagent/.cognee_system"
DATA_ROOT_DIRECTORY="/full/path/to/onboardagent/.data_storage"
```

They tell Cognee where to keep its memory. **Never commit `backend/.env`.** Git already ignores it.

### 3. Load the knowledge (once)

```bash
cd backend
../.venv/bin/python smoke_cognee.py              # quick check that Cognee and Nebius work
../.venv/bin/python ingest/ingest_code.py        # code, docs and history
../.venv/bin/python ingest/ingest_checkpoints.py # senior sessions
../.venv/bin/python ingest/ingest_org.py         # company directory
```

To preview the directory text without any AI calls, run `ingest_org.py --dry-run`.

### 4. Start the backend

Still in `backend/`:

```bash
../.venv/bin/uvicorn app.server:app --port 8000
```

Use `app.server`, not `app.main`. `app.server` includes the welcome and people routes. To check that it's running, open http://localhost:8000/api/health.

### 5. Start the screens

In a second terminal, from the top folder:

```bash
cd frontend
pnpm install
pnpm dev
```

Open **http://localhost:5173**. The label at the top should say **Cognee memory**, not "Sample memory".

### 6. Try the restart test

1. Ask a question and choose **Still confused**.
2. Stop the backend with `Ctrl+C` and start it again.
3. Reload the page. The recap should mention what confused you.

To move Sam to the next day, run `curl -X POST http://localhost:8000/api/learner/sam/advance-day`.

## How it works

```mermaid
flowchart LR
  UI["Screens<br/>React, port 5173"] -->|question| API["Backend<br/>FastAPI, port 8000"]
  API -->|search| MEM[("Cognee memory<br/>5 kinds of dataset")]
  MEM -->|relevant facts| API
  API -->|facts + question| AI["Nebius<br/>Qwen3 model"]
  AI -->|answer + sources| API
  API -->|save what was learned| MEM
  API -->|answer, people, sources| UI
```

When Sam asks a question:

1. The backend searches Cognee for facts about the code, history, senior sessions and company, and for what it knows about Sam.
2. It sends those facts and the question to the AI, with instructions to answer only from them.
3. The screen shows the answer with its sources and up to two people who can help.
4. The question is saved to Sam's memory. **Still confused** is saved too, so later answers can be simpler.

## Where the data comes from

| Cognee dataset | What's in it | Source |
|---|---|---|
| `codebase` | GTM Office docs, `src/lib` code and API routes | `sample_repo/gtm-office/` |
| `history` | 9 merged pull requests and the commit messages | `data/history/` |
| `senior_sessions` | A recorded coding session, including its wrong turn | `data/checkpoints/` |
| `org` | People, teams, reporting lines, tools and project goals | `data/org/org.json` |
| `learner_<id>` | One person's background, questions, feedback and progress | Written while the app runs |

**Real:** the GTM Office code, its history and the senior session.
**Fictional:** every person, company, team contribution and contact detail in `org.json`.

## How we use Cognee, Entire and Nebius

### Cognee: the memory

Cognee turns text into a searchable knowledge graph, which is a web of connected facts. Plans, answers, replays and welcome-back messages are built from Cognee searches.

Each learner has a separate dataset, and every search names the datasets it may use, so one person's memory isn't mixed into another's. The app never clears Cognee, so memory survives a restart. The orbit map is the exception: it is built directly from `org.json`.

### Entire: how the work was done

Entire records AI coding sessions as **checkpoints**. We use one in two ways:

- **As product data:** it powers **Replay a senior**.
- **As our decision checkpoint:** `01M9Y1SE58T5Z53AC1SW83CTS4` (commit `1ff84a6`): our own build decisions in [`docs/DECISIONS.md`](docs/DECISIONS.md), as Tried / Learned / Changed (AIsa → Nebius, the Cognee ingestion fix, one memory dataset per learner, keeping `/ask` on topic). Run `entire checkpoint explain 01M9Y1SE58T5Z53AC1SW83CTS4`.
- **As the senior replay example:** `01M9XV1A64C9HFNWN0AED6H8FT` (commit `72abaae`), the snoozed-stage session that Hola replays to new hires.

| The decision | Adding a "snoozed" stage to the lead pipeline |
|---|---|
| **Tried** | Adding it only to the board on screen |
| **Learned** | It failed the type check, the API rejected the new stage, and a lead could have skipped approval |
| **Changed** | Moved the rules into `lead-state.ts`, enforced them on the server and added tests |

Read it in [`data/checkpoints/snoozed-stage.md`](data/checkpoints/snoozed-stage.md).

### Nebius: the thinking

Nebius Token Factory runs the AI model, `Qwen/Qwen3-30B-A3B-Instruct-2507`. It writes the answers, plans and replays, and helps Cognee build its graph. Embeddings, the number codes used to find similar text, are made on your own computer with FastEmbed.

The original spec names AIsa for this job. The build uses Nebius instead.

## Find your way around the code

```text
onboardagent/
├─ backend/
│  ├─ app/server.py        start here: the full API
│  ├─ app/main.py          chat, learner memory, plan, feedback, replay
│  ├─ app/routes/          welcome window and people search
│  └─ ingest/              scripts that load data into Cognee
├─ frontend/src/
│  ├─ App.tsx              page layout
│  ├─ api.ts               every call to the backend, plus sample mode
│  ├─ contract.ts          data shapes shared with the backend
│  ├─ components/          Journey, Chat, Orbit and the other panels
│  └─ fixtures/            sample data
├─ data/                   history, checkpoints and the company directory
├─ sample_repo/gtm-office/ the codebase Sam is learning
└─ docs/                   the build spec
```

### Common changes

- **Edit people or teams:** change `data/org/org.json`, run `python3 frontend/scripts/make-fixtures.py` to update the orbit and sample data, then load the org data into Cognee again.
- **Change an API shape:** update the backend and `frontend/src/contract.ts` together.
- **Check your frontend work:** run `pnpm typecheck` and `pnpm build` in `frontend/`.

## API

All paths start with `http://localhost:8000/api`. Errors look like `{ "error": "message" }`.

| Method and path | What it does |
|---|---|
| `GET /health` | Checks that the backend is running |
| `POST /learner` | Creates a learner |
| `GET /learner/{id}` | Gets a learner and their memory |
| `GET /learner/{id}/welcome-back` | Writes the recap |
| `POST /learner/{id}/advance-day` | Demo helper: moves to the next day |
| `GET /welcome?learner_id=` | Gets the welcome window content |
| `POST /ask` | Answers a question |
| `POST /feedback` | Saves "helpful" or "confused" |
| `GET /plan/{learner_id}` | Gets the plan, creating it the first time |
| `POST /plan/{learner_id}/items/{item_id}` | Updates a plan step |
| `GET /replay?learner_id=&topic=` | Replays a senior session |
| `GET /people?need=` | Finds who can help |

## If something goes wrong

| What you see | What to do |
|---|---|
| **"Can't reach the backend"** | Start the backend (step 4), or use sample mode |
| **"The company directory isn't in Cognee yet"** | Run `ingest/ingest_org.py` (step 3) |
| **The welcome window says "The backend returned an error (404)"** | Start `app.server:app`, not `app.main:app` |
| **`KeyError: 'LLM_ENDPOINT'`** | Run commands from `backend/`, and check that `backend/.env` exists |
| **Login or key errors from Nebius** | Check both key values in `backend/.env` |
| **The label says "Sample memory"** | Remove `VITE_USE_MOCKS=true` from `frontend/.env.local`, then restart `pnpm dev` |
| **Port 5173 or 8000 is in use** | Stop the other program using that port |
| **The first answer is slow** | Wait a little. The app allows up to 2 minutes |

## Words you may not know

| Word | Meaning |
|---|---|
| **Backend / frontend** | The part that does the work / the part you see |
| **API** | How the frontend asks the backend for things |
| **Pull request (PR)** | A proposed code change that others review |
| **Commit** | A saved step in the code's history |
| **Dataset** | A named group of facts in Cognee |
| **Ingest** | Load data into Cognee |
| **Checkpoint** | A saved record of an AI coding session |
| **Mock / fixture** | Sample data used in place of the real thing |

## Current status

This is a hackathon prototype that runs on your own computer.

- **Checked:** the screens in sample mode, and every screen's connection to the backend using canned AI replies.
- **Checked by the backend author:** the Cognee and Nebius smoke test, and the restart test.
- **Still to check:** the new screens with live Cognee and Nebius together.
- **Still to do:** fix the Cognee version in `requirements.txt`. A new install currently gets the latest one, which may behave differently from the one we built with.
- **Not built:** login. Anyone who can reach the backend can read any learner's memory, so don't put it online or add real personal data.

## Team

- **Rohith** ([@rohith-200](https://github.com/rohith-200)): backend, Cognee memory and the GTM Office sample code
- **Ashay** ([@dizzyvizzy30](https://github.com/dizzyvizzy30)): frontend, company directory, welcome and people routes

## Security (Snyk)
- `snyk test` on the frontend (pnpm-lock.yaml): 91 dependencies tested, **0 known vulnerabilities**.
- Snyk Code (source scan) needs to be enabled for our org; the Python dependency scan could not resolve the environment in time. Both are next steps.
- Secrets stay in `.env` (git-ignored, `.env.example` has no keys); Entire redacts secrets it recognizes before pushing checkpoints.
- CORS is open only so a teammate's laptop could reach the local demo; restrict it to known origins before any real deployment.

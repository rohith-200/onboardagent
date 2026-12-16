# Decisions

The main decisions we made while building OnboardAgent (Hola) on 15 December 2026. Each one is written as **Tried / Learned / Changed**, with pointers to the code and commits.

## 1. LLM provider: Nebius with Qwen3-30B-A3B-Instruct

| | |
|---|---|
| **Tried** | The build spec names AIsa as the model provider, so we started there. Every model we called returned **HTTP 402**: the account had no credits. We then switched to Nebius Token Factory and tried the larger `Qwen/Qwen3-235B-A22B-Instruct-2507` first. |
| **Learned** | AIsa couldn't be used without paying, whichever model we picked. On Nebius, Qwen3-235B returned **HTTP 403** for our key, but `Qwen/Qwen3-30B-A3B-Instruct-2507` worked. |
| **Changed** | The backend talks to Nebius through its OpenAI-compatible API. It reads `LLM_ENDPOINT` and `LLM_API_KEY` from `backend/.env` and uses `Qwen/Qwen3-30B-A3B-Instruct-2507` by default; the `CHAT_MODEL` setting overrides that (`backend/app/main.py`). `backend/smoke_llm.py` still checks the three models we tried. The README says the build uses Nebius, not AIsa. |

Commits: `fed2988` (Nebius and Cognee working, smoke test passes), `00b8025` (requirements and env example).

## 2. Ingestion: don't start a document with "FILE:"

| | |
|---|---|
| **Tried** | In `ingest_code.py`, we gave each source file to Cognee as a text document that began with a `FILE: <path>` label, followed by the file's contents. |
| **Learned** | Cognee read text starting with `FILE:` as a path to a file on disk, not as content, and failed with `IngestionError` (415). |
| **Changed** | Each document now begins `Source code from the GTM-Office repo, path <relative path>`. It still says where the text came from, but Cognee treats it as plain text. The other ingest scripts follow the same rule: their labels are sentences, such as `PULL REQUEST #…`, `Entire checkpoint recorded while…` and `Source: org.json, …`. |

Commit: `e49db15` (the ingest scripts were first committed with the fixed label).

## 3. Memory design: one dataset per learner, searched by name

| | |
|---|---|
| **Tried** | Keeping learner memory apart from the shared knowledge (the code, history, senior sessions and org directory) while still letting one question use both. |
| **Learned** | If a search doesn't name its datasets, it can return facts from any learner. Then one person's questions and confusion could show up in another person's answers. A search that names a dataset that doesn't exist yet can also fail. |
| **Changed** | There are four knowledge datasets: `codebase`, `history`, `senior_sessions` and `org` (`KNOWLEDGE` in `main.py`). Each learner also gets their own dataset, `learner_<id>`. Every `cognee.search` call names the datasets it may use, and the `search()` helper searches each one separately. If a dataset is missing, the helper skips it instead of failing the request. Learner facts are written in the background behind a lock (`_cognee_write`). A small JSON file in `data/learners/` is kept only for the memory panel in the UI. Cognee is never cleared, so memory survives a restart. |

Commits: `e49db15` (learner memory), `9d8d2a9` (restart test passes), `ca80f20` (org dataset).

## 4. /ask: memory changes depth and tone, never the topic

| | |
|---|---|
| **Tried** | Giving the model the learner's memory along with the knowledge context, so it could tailor answers to them. |
| **Learned** | Answers drifted to the learner's *previous* topic instead of the question asked. The model also made up details, such as thresholds and behaviour that weren't in the context, and cited files that don't exist in the GTM-Office repo. |
| **Changed** | The `/ask` prompt now says: "Answer THE CURRENT QUESTION only; learner memory may change depth and tone, never the topic. Never invent numbers, thresholds or behaviour that are not in the context." It also asks for a short overview of the main folders when a question is broad, and suggests people only when they can help with this question. After the model replies, `_keep_sources` drops any `file` source whose path isn't found under `sample_repo/gtm-office/` or its `src/` folder. Plan references are filtered the same way by `real_refs`. |

Commit: `c17b741` (tighter `/ask`).

### Still open

- `_keep_sources` and `_SAMPLE` are defined twice in `backend/app/main.py`. The copies are identical, so behaviour isn't affected; one can be removed.
- `requirements.txt` doesn't pin the Cognee version yet (see the README's Current status).

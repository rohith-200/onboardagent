import asyncio, json, pathlib, sys
from dotenv import load_dotenv; load_dotenv(".env")
import cognee

ROOT = pathlib.Path("../sample_repo/gtm-office")
DATA = pathlib.Path("../data/history")

def code_docs():
    files = [ROOT/"README.md", ROOT/"AGENTS.md", *sorted((ROOT/"docs").glob("*.md")),
             *sorted((ROOT/"src/lib").glob("*.ts")), *sorted((ROOT/"src/app/api").rglob("route.ts"))]
    for f in files:
        rel = f.relative_to(ROOT)
        yield f"Source code from the GTM-Office repo, path {rel}\n\n{f.read_text(errors='ignore')[:12000]}"

def history_docs():
    for pr in json.loads((DATA/"prs.json").read_text()):
        yield (f"PULL REQUEST #{pr['number']}: {pr['title']}\nAuthor: {pr['author']['login']}\n"
               f"Branch: {pr['headRefName']}\nMerged: {pr['mergedAt']}\n\n{pr.get('body') or ''}")
    lines = [json.loads(l) for l in (DATA/"commits.jsonl").read_text().splitlines() if l.strip()]
    yield "COMMIT HISTORY of GTM-Office (newest first):\n" + "\n".join(
        f"- {c['sha']} {c['date'][:10]} {c['author']}: {c['message'].splitlines()[0]}" for c in lines)

async def main(which):
    if which in ("codebase", "all"):
        docs = list(code_docs()); print(f"codebase: {len(docs)} docs")
        await cognee.add(docs, dataset_name="codebase")
        await cognee.cognify(datasets=["codebase"])
    if which in ("history", "all"):
        docs = list(history_docs()); print(f"history: {len(docs)} docs")
        await cognee.add(docs, dataset_name="history")
        await cognee.cognify(datasets=["history"])
    print("done")

asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "all"))

import asyncio, pathlib
from dotenv import load_dotenv; load_dotenv(".env")
import cognee
async def main():
    docs = [f"Entire checkpoint recorded while a senior engineer worked on GTM-Office ({p.stem}):\n\n{p.read_text(errors='ignore')[:15000]}"
            for p in sorted(pathlib.Path("../data/checkpoints").glob("*.md"))]
    print(len(docs), "checkpoints")
    await cognee.add(docs, dataset_name="senior_sessions")
    await cognee.cognify(datasets=["senior_sessions"])
    print("done")
asyncio.run(main())

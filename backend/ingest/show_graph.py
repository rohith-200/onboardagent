"""Save one Cognee dataset's knowledge graph as a web page. Makes no AI calls.

Stop the backend first, because only one program can open the graph at a time.
Run from backend/:  python ingest/show_graph.py org      (or codebase, history, senior_sessions, learner_sam)
"""
import asyncio, pathlib, sys

from dotenv import load_dotenv
load_dotenv(".env")

import cognee
from cognee.context_global_variables import set_database_global_context_variables
from cognee.modules.users.methods import get_default_user


async def main(name):
    user = await get_default_user()
    datasets = {d.name: d for d in await cognee.datasets.list_datasets()}
    if name not in datasets:
        sys.exit(f"No dataset called '{name}'. Available: {', '.join(sorted(datasets)) or 'none'}")
    # Each dataset has its own graph file, so choose it before drawing.
    await set_database_global_context_variables(datasets[name].id, user.id)
    out = pathlib.Path(__file__).resolve().parents[2] / f"graph_{name}.html"
    await cognee.visualize_graph(str(out))
    print(f"Saved {out}")


asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "org"))

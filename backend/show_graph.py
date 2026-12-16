import asyncio, sys
from dotenv import load_dotenv; load_dotenv(".env")
from cognee.api.v1.visualize.visualize import visualize_graph

async def main(ds):
    out = f"./graph_{ds}.html"
    await visualize_graph(out, dataset=ds, full=True)
    print("wrote", out)

asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "codebase"))

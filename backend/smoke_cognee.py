import asyncio
from dotenv import load_dotenv; load_dotenv()
import cognee

async def main():
    await cognee.add("OnboardAgent helps new developers ramp up on the GTM-Office codebase. Anand Rao from IT grants Azure access.", dataset_name="smoke")
    await cognee.cognify(datasets=["smoke"])
    print(await cognee.search(query_text="Who grants Azure access?", datasets=["smoke"]))

asyncio.run(main())

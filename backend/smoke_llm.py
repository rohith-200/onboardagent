import os
from dotenv import load_dotenv; load_dotenv()
from openai import OpenAI
c = OpenAI(base_url="https://api.tokenfactory.nebius.com/v1/", api_key=os.environ["NEBIUS_API_KEY"])
for m in ["Qwen/Qwen3-235B-A22B-Instruct-2507", "Qwen/Qwen3-30B-A3B-Instruct-2507", "openai/gpt-oss-120b"]:
    try:
        r = c.chat.completions.create(model=m, messages=[{"role":"user","content":'Reply with JSON only: {"ok": true}'}], max_tokens=50)
        print("OK  ", m, "->", r.choices[0].message.content.strip())
    except Exception as e:
        print("FAIL", m, "->", str(e)[:150])

import os, litellm
from dotenv import load_dotenv; load_dotenv(".env")
for k in ["LLM_PROVIDER","LLM_MODEL","LLM_ENDPOINT","EMBEDDING_PROVIDER"]:
    print(k, "=", os.getenv(k))
key = os.getenv("LLM_API_KEY") or ""
print("LLM_API_KEY starts with:", key[:6], "| same as NEBIUS_API_KEY:", key == os.getenv("NEBIUS_API_KEY"))
print("--- direct call ---")
r = litellm.completion(model=os.environ["LLM_MODEL"], api_base=os.environ["LLM_ENDPOINT"],
                       api_key=os.environ["LLM_API_KEY"], messages=[{"role":"user","content":"say hi"}], timeout=30)
print(r.choices[0].message.content)

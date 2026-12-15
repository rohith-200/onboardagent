"""The full API: Person B's app plus Person F's routes. Run from backend/:  uvicorn app.server:app --port 8000

Once main.py registers these two routers itself, this file is no longer needed.
"""
from app.main import app
from app.routes import people, welcome

app.include_router(people.router)
app.include_router(welcome.router)

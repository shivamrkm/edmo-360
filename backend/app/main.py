from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import init_db
from app.routers import auth, briefs, campaigns, assets, chat, audit


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="EDMO 360 Campaign Planner",
    description="AI-assisted marketing campaign planner for Connected University",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(briefs.router)
app.include_router(campaigns.router)
app.include_router(assets.router)
app.include_router(chat.router)
app.include_router(audit.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "EDMO 360 Campaign Planner"}

# EDMO 360 Campaign Planner

> AI-assisted marketing campaign planner for Connected University. Turn an event brief into approved, launch-ready campaigns in minutes.

---

## Setup in 5 Commands

```bash
# 1. Backend – install & seed
cd backend
uv venv --python 3.12 .venv && uv pip install -r requirements.txt
cp .env.example .env     # optionally add GEMINI_API_KEY
.venv/bin/python seed.py

# 2. Frontend – install
cd ../frontend && npm install

# 3. Start backend (in backend/)
.venv/bin/uvicorn app.main:app --reload

# 4. Start frontend (in frontend/)
npm run dev

# 5. Open http://localhost:5173
```

> **If you don't have `uv`**: `curl -LsSf https://astral.sh/uv/install.sh | sh`

---

## Demo Credentials

Password for all accounts: **`Connected360!`**

| Email | Role | Access |
|-------|------|--------|
| `sarah.chen@connected.edu` | Marketing | ✅ Full access |
| `michael.torres@connected.edu` | Marketing | ✅ Full access |
| `alex.thompson@connected.edu` | Admissions Advisor | ❌ Blocked at API level |
| `maya.patel@connected.edu` | Admissions Advisor | ❌ Blocked at API level |

7 marketing users, 3 admissions advisors total.

---

## Architecture Sketch

```
Browser (React 18 + TypeScript + Vite)
    │  JWT Bearer Token
    ▼
FastAPI (Python 3.12)
  ├── Routers: /auth, /briefs, /campaigns, /assets, /chat, /audit
  ├── Services:
  │     ├── TextGenerator (Strategy: TemplateGen | GeminiGen)
  │     ├── ChecksService (server-enforced content validation)
  │     └── AuditService (logs every action)
  └── SQLAlchemy → SQLite (dev) / PostgreSQL (prod)
                            │
                   GEMINI_API_KEY (optional)
                   Google Gemini 1.5 Flash
```

See [`docs/architecture.html`](docs/architecture.html) for the full design document with data model, API reference, security model, and deployment guide.

---

## Data Model

```
users → briefs → campaigns → campaign_options (channels)
                           → assets (ad_copy × N, landing_page, reg_form)
audit_logs (every action: approve, edit, launch)
```

**Campaign status machine:**
`recommendations_ready → recommendations_approved → drafts_ready → launched`

---

## Key Design Decisions

1. **Strategy Pattern for AI** — `TemplateGenerator` (always works, offline) and `GeminiGenerator` (optional, set `GEMINI_API_KEY`) implement the same interface. The factory picks at startup. Tests always use templates.

2. **Server-side checks** — Google char limits (30/90), banned phrases ("guaranteed admission" etc.), and email consent field are enforced by the FastAPI endpoint, not just the UI.

3. **Role enforcement at API level** — `Depends(require_marketing)` on every protected endpoint means admissions advisors are blocked even with direct API access.

4. **SQLite → PostgreSQL zero-code migration** — Change `DATABASE_URL` in `.env`. SQLAlchemy handles the rest.

5. **JSON column for asset content** — Each channel has a different structure. JSON keeps one asset table while making new channels trivial to add.

---

## Running Tests

```bash
cd backend
.venv/bin/python -m pytest tests/ -v
# → 41 passed
```

| Test file | Count | Covers |
|-----------|-------|--------|
| `test_checks.py` | 16 | Character limits, banned phrases, consent field |
| `test_roles.py` | 11 | Advisor blocked, marketing allowed, 401 on no token |
| `test_campaigns.py` | 14 | Approval gates, launch gates, audit logging |

---

## Environment Variables

```env
# .env
SECRET_KEY=your-secret-here           # 64 random bytes in production
GEMINI_API_KEY=your-gemini-key        # optional — uses templates if unset
DATABASE_URL=sqlite:///./edmo360.db   # change to postgresql:// for prod
ENVIRONMENT=development
```

---

## AI Tools Used

This project was built with [Claude Code](https://claude.ai/code) (Claude Sonnet 4.6). The entire codebase was generated and validated collaboratively. All architecture decisions, data models, and security patterns were designed by the author and implemented via AI assistance.

**Transparency:** The author understands every part of this code and can explain any implementation detail in a review call.

---

## What to Build Next

1. **Real channel integrations** — Meta Ads API, Google Ads API for actual campaign creation
2. **Background job queue** — Async AI generation with WebSocket progress updates  
3. **Campaign analytics** — Track registrations per channel after launch
4. **Multi-tenant support** — Tenant isolation for multiple universities
5. **Rich asset editor** — WYSIWYG landing page preview
6. **Alembic migrations** — Schema versioning for PostgreSQL production

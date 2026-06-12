from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
import random
import uuid
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import Optional, List

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

# ─────────────────────────────────────────────────────────
# Config / DB
# ─────────────────────────────────────────────────────────
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24h for internal tool

app = FastAPI(title="CLIC AI API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────
# Auth helpers
# ─────────────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> dict:
    token = None
    if credentials and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ─────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ChatMessage(BaseModel):
    message: str
    history: Optional[List[dict]] = []


class RunAutomation(BaseModel):
    file_name: Optional[str] = None


# ─────────────────────────────────────────────────────────
# Auth endpoints
# ─────────────────────────────────────────────────────────
@api_router.post("/auth/register")
async def register(body: UserRegister):
    email = body.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "email": email,
        "name": body.name or email.split("@")[0],
        "role": "developer",
        "password_hash": hash_password(body.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email)
    return {
        "access_token": token,
        "user": {"id": user_id, "email": email, "name": doc["name"], "role": doc["role"]},
    }


@api_router.post("/auth/login")
async def login(body: UserLogin):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], email)
    return {
        "access_token": token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "name": user.get("name", ""),
            "role": user.get("role", "developer"),
        },
    }


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"user": user}


@api_router.post("/auth/logout")
async def logout(user: dict = Depends(get_current_user)):
    return {"ok": True}


# ─────────────────────────────────────────────────────────
# Dashboard / Stats
# ─────────────────────────────────────────────────────────
@api_router.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    total_rules = await db.rules.count_documents({})
    total_executions = await db.executions.count_documents({})
    success_count = await db.executions.count_documents({"status": "success"})
    today = datetime.now(timezone.utc).date().isoformat()
    today_changes = await db.executions.count_documents({"date": today})

    success_rate = round((success_count / total_executions) * 100, 1) if total_executions else 0.0

    # Daily executions chart (last 14 days)
    daily = []
    today_dt = datetime.now(timezone.utc).date()
    for i in range(13, -1, -1):
        d = today_dt - timedelta(days=i)
        count = await db.executions.count_documents({"date": d.isoformat()})
        daily.append({"date": d.isoformat(), "executions": count})

    # Rules over time
    rules_over_time = []
    cumulative = 0
    for i in range(13, -1, -1):
        d = today_dt - timedelta(days=i)
        added = await db.rules.count_documents({"date": d.isoformat()})
        cumulative += added
        rules_over_time.append({"date": d.isoformat(), "rules": cumulative})

    # Most modified KB files
    pipeline = [
        {"$unwind": "$modified_files"},
        {"$group": {"_id": "$modified_files", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 6},
    ]
    modified_files = []
    async for row in db.executions.aggregate(pipeline):
        modified_files.append({"file": row["_id"], "count": row["count"]})

    return {
        "kpis": {
            "total_rules": total_rules,
            "today_changes": today_changes,
            "success_rate": success_rate,
            "total_executions": total_executions,
        },
        "daily_executions": daily,
        "rules_over_time": rules_over_time,
        "most_modified_files": modified_files,
    }


# ─────────────────────────────────────────────────────────
# Executions
# ─────────────────────────────────────────────────────────
@api_router.get("/executions")
async def list_executions(limit: int = 25, user: dict = Depends(get_current_user)):
    items = (
        await db.executions.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    )
    return {"items": items}


@api_router.get("/executions/{exec_id}")
async def get_execution(exec_id: str, user: dict = Depends(get_current_user)):
    item = await db.executions.find_one({"id": exec_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Execution not found")
    return item


# ─────────────────────────────────────────────────────────
# Reports
# ─────────────────────────────────────────────────────────
@api_router.get("/reports")
async def list_reports(limit: int = 25, user: dict = Depends(get_current_user)):
    items = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return {"items": items}


@api_router.get("/reports/{report_id}")
async def get_report(report_id: str, user: dict = Depends(get_current_user)):
    item = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Report not found")
    return item


# ─────────────────────────────────────────────────────────
# Automation
# ─────────────────────────────────────────────────────────
@api_router.post("/automation/upload")
async def upload_menu(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    content = await file.read()
    size_kb = round(len(content) / 1024, 1)
    upload_id = str(uuid.uuid4())
    record = {
        "id": upload_id,
        "filename": file.filename,
        "size_kb": size_kb,
        "uploaded_by": user["email"],
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.uploads.insert_one(record.copy())
    return {"upload_id": upload_id, "filename": file.filename, "size_kb": size_kb}


@api_router.post("/automation/run")
async def run_automation(body: RunAutomation, user: dict = Depends(get_current_user)):
    """Mock automation run. Creates an execution with simulated results."""
    exec_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    new_rules = random.randint(5, 35)
    existing_rules = random.randint(15, 120)
    new_synonyms = random.randint(2, 18)
    modified_count = random.randint(2, 8)
    modified_files = random.sample(KB_FILE_POOL, modified_count)
    status = random.choices(["success", "success", "success", "warning"], k=1)[0]
    duration_seconds = random.randint(18, 95)

    execution = {
        "id": exec_id,
        "filename": body.file_name or f"menu_{now.strftime('%Y%m%d_%H%M%S')}.xlsx",
        "status": status,
        "new_rules": new_rules,
        "existing_rules": existing_rules,
        "new_synonyms": new_synonyms,
        "modified_files": modified_files,
        "duration_seconds": duration_seconds,
        "created_at": now.isoformat(),
        "date": now.date().isoformat(),
        "triggered_by": user["email"],
    }
    await db.executions.insert_one(execution.copy())

    # Create rules entries
    for _ in range(new_rules):
        await db.rules.insert_one({
            "id": str(uuid.uuid4()),
            "execution_id": exec_id,
            "sku": _random_sku(),
            "created_at": now.isoformat(),
            "date": now.date().isoformat(),
        })

    # Create report
    report_id = str(uuid.uuid4())
    report = {
        "id": report_id,
        "execution_id": exec_id,
        "title": f"Automation Report — {execution['filename']}",
        "summary": f"{new_rules} new rules, {new_synonyms} new synonyms across {modified_count} KB files.",
        "created_at": now.isoformat(),
        "created_by": user["email"],
    }
    await db.reports.insert_one(report.copy())

    execution.pop("_id", None)
    return execution


@api_router.get("/automation/uploads")
async def list_uploads(user: dict = Depends(get_current_user)):
    items = await db.uploads.find({}, {"_id": 0}).sort("uploaded_at", -1).to_list(20)
    return {"items": items}


# ─────────────────────────────────────────────────────────
# Context panel
# ─────────────────────────────────────────────────────────
@api_router.get("/context")
async def context_panel(user: dict = Depends(get_current_user)):
    latest_exec = await db.executions.find_one({}, {"_id": 0}, sort=[("created_at", -1)])
    latest_upload = await db.uploads.find_one({}, {"_id": 0}, sort=[("uploaded_at", -1)])
    recent_reports = (
        await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(4)
    )

    pipeline = [
        {"$sort": {"created_at": -1}},
        {"$limit": 20},
        {"$unwind": "$modified_files"},
        {"$group": {"_id": "$modified_files", "last_seen": {"$max": "$created_at"}}},
        {"$sort": {"last_seen": -1}},
        {"$limit": 6},
    ]
    modified_files = []
    async for row in db.executions.aggregate(pipeline):
        modified_files.append({"file": row["_id"], "last_seen": row["last_seen"]})

    total_rules = await db.rules.count_documents({})
    total_execs = await db.executions.count_documents({})

    return {
        "latest_execution": latest_exec,
        "latest_upload": latest_upload,
        "recent_reports": recent_reports,
        "modified_files": modified_files,
        "quick_stats": {"total_rules": total_rules, "total_executions": total_execs},
    }


# ─────────────────────────────────────────────────────────
# SKU search
# ─────────────────────────────────────────────────────────
@api_router.get("/search/sku")
async def search_sku(q: str, user: dict = Depends(get_current_user)):
    q = q.strip().upper()
    if not q:
        return {"exists": False, "matches": []}
    matches = await db.rules.find(
        {"sku": {"$regex": q, "$options": "i"}}, {"_id": 0}
    ).limit(10).to_list(10)
    return {"exists": len(matches) > 0, "matches": matches, "query": q}


# ─────────────────────────────────────────────────────────
# Assistant (mocked, ready to be swapped for local Ollama)
# ─────────────────────────────────────────────────────────
@api_router.post("/assistant/chat")
async def assistant_chat(body: ChatMessage, user: dict = Depends(get_current_user)):
    msg = body.message.lower().strip()
    today = datetime.now(timezone.utc).date().isoformat()

    if "changed today" in msg or "what changed" in msg:
        execs = await db.executions.find(
            {"date": today}, {"_id": 0}
        ).sort("created_at", -1).to_list(5)
        if not execs:
            text = "No automation runs recorded today yet. Trigger one from the Automation tab."
        else:
            lines = [f"Today there have been **{len(execs)} automation runs**:\n"]
            for e in execs:
                lines.append(
                    f"• `{e['filename']}` — {e['new_rules']} new rules, "
                    f"{e['new_synonyms']} synonyms ({e['status']})"
                )
            text = "\n".join(lines)

    elif "sku" in msg:
        # extract token that looks like SKU
        candidates = [w.strip(".,?!") for w in body.message.split() if any(c.isdigit() for c in w)]
        if candidates:
            sku = candidates[0].upper()
            match = await db.rules.find_one({"sku": sku}, {"_id": 0})
            if match:
                text = (
                    f"Yes — SKU `{sku}` is already present in the KB.\n\n"
                    f"It was registered on {match['created_at'][:10]} "
                    f"(execution `{match['execution_id'][:8]}`)."
                )
            else:
                # show closest
                near = await db.rules.find(
                    {"sku": {"$regex": sku[:4], "$options": "i"}}, {"_id": 0}
                ).limit(5).to_list(5)
                if near:
                    near_list = ", ".join(f"`{r['sku']}`" for r in near)
                    text = f"SKU `{sku}` is **not present**. Nearby SKUs in KB: {near_list}"
                else:
                    text = f"SKU `{sku}` is **not present** in the KB. No similar SKUs found."
        else:
            text = "Please specify a SKU code, e.g. `Is SKU P40850-B21 already present?`"

    elif "modified files" in msg or "modified file" in msg:
        pipeline = [
            {"$sort": {"created_at": -1}},
            {"$limit": 10},
            {"$unwind": "$modified_files"},
            {"$group": {"_id": "$modified_files", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 8},
        ]
        rows = []
        async for r in db.executions.aggregate(pipeline):
            rows.append(r)
        if rows:
            lines = ["Recently modified KB files (last 10 executions):\n"]
            for r in rows:
                lines.append(f"• `{r['_id']}` — touched {r['count']}x")
            text = "\n".join(lines)
        else:
            text = "No modified files recorded yet."

    elif "git" in msg:
        execs = await db.executions.find({"date": today}, {"_id": 0}).sort("created_at", -1).to_list(5)
        if not execs:
            text = "No git changes today. Working tree clean."
        else:
            lines = ["**Git changes today** (auto-commits from automation):\n"]
            for e in execs:
                short_sha = e["id"][:7]
                lines.append(
                    f"```\ncommit {short_sha}\n"
                    f"automation: {e['new_rules']} rules / {e['new_synonyms']} synonyms\n"
                    f"files: {', '.join(e['modified_files'][:3])}{'...' if len(e['modified_files']) > 3 else ''}\n```"
                )
            text = "\n".join(lines)

    elif "synonym" in msg:
        execs = await db.executions.find({}, {"_id": 0}).sort("created_at", -1).to_list(5)
        total_syn = sum(e["new_synonyms"] for e in execs)
        text = (
            f"Across the last {len(execs)} executions, **{total_syn} new synonyms** were added "
            f"to the KB. The Automation tab shows per-run breakdowns."
        )

    elif "report" in msg:
        reports = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(5)
        if reports:
            lines = ["**Latest reports**:\n"]
            for r in reports:
                lines.append(f"• {r['title']} — _{r['summary']}_")
            text = "\n".join(lines)
        else:
            text = "No reports generated yet."

    elif msg in ("hi", "hello", "hey"):
        text = (
            f"Hi {user.get('name', 'there')} 👋 — I'm CLIC AI's assistant. "
            "Ask me about today's changes, KB rules, synonyms, SKU lookups, or recent reports."
        )

    else:
        text = (
            "I can help with: KB content, SKU lookups, synonyms, automation reports, "
            "execution history, and git changes.\n\n"
            "Try: _What changed today?_, _Is SKU P40850-B21 already present?_, "
            "_Show modified files_, or _Show git changes today_."
        )

    return {
        "reply": text,
        "model": "clic-mock-local",
        "ts": datetime.now(timezone.utc).isoformat(),
    }


# ─────────────────────────────────────────────────────────
# Seed data
# ─────────────────────────────────────────────────────────
KB_FILE_POOL = [
    "kb/rules/servers/hpe_proliant.json",
    "kb/rules/servers/dell_poweredge.json",
    "kb/rules/storage/nimble_arrays.json",
    "kb/rules/storage/3par.json",
    "kb/rules/networking/aruba_switches.json",
    "kb/rules/networking/cisco_nexus.json",
    "kb/synonyms/server_aliases.yml",
    "kb/synonyms/storage_aliases.yml",
    "kb/synonyms/networking_aliases.yml",
    "kb/rules/options/memory_modules.json",
    "kb/rules/options/cpu_skus.json",
    "kb/rules/compatibility/matrix.yml",
]

SKU_PREFIXES = ["P40850", "Q9D32A", "R7L62A", "P21649", "N9X25A", "874543", "P19913", "Q1H47A"]


def _random_sku() -> str:
    return f"{random.choice(SKU_PREFIXES)}-{random.choice(['B21', 'C42', '001', 'B22', 'AAE'])}"


async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@clic.ai").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "name": "CLIC Admin",
            "role": "admin",
            "password_hash": hash_password(admin_password),
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info(f"Seeded admin user: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}},
        )
        logger.info(f"Updated admin password for: {admin_email}")


async def seed_sample_data():
    """Seed realistic sample data if collections are empty."""
    if await db.executions.count_documents({}) > 0:
        return

    logger.info("Seeding sample executions, rules, reports...")
    today = datetime.now(timezone.utc).date()
    statuses = ["success"] * 8 + ["warning"] * 2 + ["failed"]

    sample_users = ["admin@clic.ai", "rita.kumar@clic.ai", "j.weiss@clic.ai", "priya.s@clic.ai"]

    for days_back in range(13, -1, -1):
        date = today - timedelta(days=days_back)
        runs_today = random.randint(1, 5)
        for run_idx in range(runs_today):
            ts = datetime.combine(date, datetime.min.time(), tzinfo=timezone.utc) + timedelta(
                hours=random.randint(8, 19), minutes=random.randint(0, 59)
            )
            exec_id = str(uuid.uuid4())
            new_rules = random.randint(3, 30)
            new_synonyms = random.randint(1, 15)
            modified_files = random.sample(KB_FILE_POOL, random.randint(2, 7))
            status = random.choice(statuses)

            execution = {
                "id": exec_id,
                "filename": f"menu_{date.strftime('%b%d').lower()}_{run_idx + 1}.xlsx",
                "status": status,
                "new_rules": new_rules,
                "existing_rules": random.randint(20, 150),
                "new_synonyms": new_synonyms,
                "modified_files": modified_files,
                "duration_seconds": random.randint(15, 120),
                "created_at": ts.isoformat(),
                "date": date.isoformat(),
                "triggered_by": random.choice(sample_users),
            }
            await db.executions.insert_one(execution)

            if status != "failed":
                for _ in range(new_rules):
                    await db.rules.insert_one({
                        "id": str(uuid.uuid4()),
                        "execution_id": exec_id,
                        "sku": _random_sku(),
                        "created_at": ts.isoformat(),
                        "date": date.isoformat(),
                    })

                await db.reports.insert_one({
                    "id": str(uuid.uuid4()),
                    "execution_id": exec_id,
                    "title": f"Automation Report — {execution['filename']}",
                    "summary": f"{new_rules} new rules, {new_synonyms} new synonyms across {len(modified_files)} KB files.",
                    "created_at": ts.isoformat(),
                    "created_by": execution["triggered_by"],
                })

    # Make sure P40850-B21 exists (referenced in suggested prompts)
    await db.rules.insert_one({
        "id": str(uuid.uuid4()),
        "execution_id": "seed",
        "sku": "P40850-B21",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "date": today.isoformat(),
    })
    logger.info("Sample data seeded.")


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.executions.create_index("created_at")
    await db.executions.create_index("date")
    await db.rules.create_index("sku")
    await seed_admin()
    await seed_sample_data()
    logger.info("CLIC AI backend ready.")


@app.on_event("shutdown")
async def shutdown():
    client.close()


@api_router.get("/")
async def root():
    return {"service": "CLIC AI", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

"""
database.py
-----------
Async MongoDB configuration using Motor.

Collections:
    - students:    { name: str, photo_count: int, created_at: datetime }
    - attendances: { person_name: str, timestamp: datetime,
                     confidence_score: float, status: str }
"""

import os
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorClient

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "face_attendance")

# Singleton motor client (created once, reused across requests)
client: AsyncIOMotorClient = AsyncIOMotorClient(MONGO_URI)
db = client[MONGO_DB_NAME]

# Collection handles
students_collection = db["students"]
attendances_collection = db["attendances"]


async def ensure_indexes() -> None:
    """Create required indexes on startup (idempotent)."""
    await students_collection.create_index("name", unique=True)
    await students_collection.create_index("created_at")

    # Compound index for de-duplication window queries
    await attendances_collection.create_index([("person_name", 1), ("timestamp", -1)])
    await attendances_collection.create_index("timestamp")


async def upsert_student(name: str, photo_count: int) -> None:
    """Insert or update a student document and bump photo_count."""
    await students_collection.find_one_and_update(
        {"name": name},
        {
            "$set": {"name": name, "photo_count": photo_count, "updated_at": datetime.utcnow()},
            "$setOnInsert": {"created_at": datetime.utcnow()},
        },
        upsert=True,
    )


async def record_attendance(
    person_name: str,
    confidence_score: float,
    status: str = "present",
    dedup_window_minutes: int = 5,
) -> bool:
    """
    Record an attendance entry with a sliding-window de-duplication guard.

    Returns True if a new entry was created, False if a recent duplicate
    was suppressed.
    """
    from datetime import timedelta

    cutoff = datetime.utcnow() - timedelta(minutes=dedup_window_minutes)

    # Check for an existing attendance within the window
    existing = await attendances_collection.find_one(
        {"person_name": person_name, "timestamp": {"$gte": cutoff}}
    )
    if existing:
        return False

    await attendances_collection.insert_one(
        {
            "person_name": person_name,
            "timestamp": datetime.utcnow(),
            "confidence_score": confidence_score,
            "status": status,
        }
    )
    return True


async def get_all_students() -> list[dict]:
    students = []
    async for doc in students_collection.find().sort("name", 1):
        doc["_id"] = str(doc["_id"])
        if "created_at" in doc and isinstance(doc["created_at"], datetime):
            doc["created_at"] = doc["created_at"].isoformat()
        if "updated_at" in doc and isinstance(doc["updated_at"], datetime):
            doc["updated_at"] = doc["updated_at"].isoformat()
        students.append(doc)
    return students


async def get_attendance_history(limit: int = 100, skip: int = 0) -> list[dict]:
    records = []
    cursor = (
        attendances_collection.find()
        .sort("timestamp", -1)
        .skip(skip)
        .limit(limit)
    )
    async for doc in cursor:
        doc["_id"] = str(doc["_id"])
        if "timestamp" in doc and isinstance(doc["timestamp"], datetime):
            doc["timestamp"] = doc["timestamp"].isoformat()
        records.append(doc)
    return records


async def get_attendance_count_for_today() -> int:
    """Count distinct persons marked present today (UTC date)."""
    from datetime import datetime as _dt, timedelta

    start_of_day = _dt.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    pipeline = [
        {"$match": {"timestamp": {"$gte": start_of_day}, "status": "present"}},
        {"$group": {"_id": "$person_name"}},
        {"$count": "total"},
    ]
    result = await attendances_collection.aggregate(pipeline).to_list(length=1)
    if result:
        return result[0].get("total", 0)
    return 0
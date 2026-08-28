"""
database.py
-----------
Async MongoDB database management with Motor and high-performance in-memory fallback.
Supports complete multi-tenant operations, automatic indexes, and aggregations.
"""

import os
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from config import settings

# ---------------------------------------------------------------------------
# MongoDB Client Setup
# ---------------------------------------------------------------------------
client: Optional[AsyncIOMotorClient] = None
db = None
is_mongo_connected = False

# In-memory storage for offline / seamless testing fallback
_mem_db: Dict[str, List[Dict[str, Any]]] = {
    "professors": [],
    "classes": [],
    "students": [],
    "face_samples": [],
    "attendance_sessions": [],
    "attendance_records": [],
    "audit_logs": [],
}


async def init_db() -> None:
    """Initializes the MongoDB connection and creates required indexes."""
    global client, db, is_mongo_connected
    try:
        client = AsyncIOMotorClient(settings.MONGO_URI, serverSelectionTimeoutMS=2000)
        # Ping server
        await client.admin.command("ping")
        db = client[settings.MONGO_DB_NAME]
        is_mongo_connected = True
        print(f"[Database] Connected to MongoDB at {settings.MONGO_URI}, DB: {settings.MONGO_DB_NAME}")
        await ensure_indexes()
    except Exception as e:
        is_mongo_connected = False
        print(f"[Database] MongoDB unavailable ({e}). Running in resilient in-memory mode.")


async def ensure_indexes() -> None:
    if not is_mongo_connected or db is None:
        return
    try:
        # Professor indexes
        await db.professors.create_index("clerk_id", unique=True)

        # Classes indexes
        await db.classes.create_index([("professor_id", 1), ("course_code", 1), ("section", 1)])
        await db.classes.create_index("professor_id")

        # Students indexes
        await db.students.create_index([("professor_id", 1), ("student_id", 1)])
        await db.students.create_index("professor_id")
        await db.students.create_index("class_ids")

        # Face samples indexes
        await db.face_samples.create_index("student_id")
        await db.face_samples.create_index("professor_id")

        # Sessions indexes
        await db.attendance_sessions.create_index([("professor_id", 1), ("date", -1)])
        await db.attendance_sessions.create_index("class_id")

        # Attendance records (compound unique per session + student)
        await db.attendance_records.create_index([("session_id", 1), ("student_id", 1)], unique=True)
        await db.attendance_records.create_index("professor_id")
    except Exception as e:
        print(f"[Database] Notice creating indexes: {e}")


def _serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    """Helper to convert ObjectId and datetimes to serializable types."""
    if not doc:
        return doc
    clean = dict(doc)
    if "_id" in clean:
        clean["id"] = str(clean["_id"])
        del clean["_id"]
    for k, v in clean.items():
        if isinstance(v, ObjectId):
            clean[k] = str(v)
        elif isinstance(v, datetime):
            clean[k] = v.isoformat()
        elif isinstance(v, list):
            clean[k] = [
                str(item) if isinstance(item, ObjectId)
                else item.isoformat() if isinstance(item, datetime)
                else item
                for item in v
            ]
    return clean


# ---------------------------------------------------------------------------
# Professor Operations
# ---------------------------------------------------------------------------
async def get_or_create_professor(clerk_id: str, name: str, email: str, avatar_url: Optional[str] = None) -> Dict[str, Any]:
    global db, is_mongo_connected
    if is_mongo_connected and db is not None:
        prof = await db.professors.find_one({"clerk_id": clerk_id})
        if not prof:
            new_prof = {
                "clerk_id": clerk_id,
                "name": name,
                "email": email,
                "avatar_url": avatar_url,
                "settings": {
                    "match_threshold": settings.FACE_MATCH_THRESHOLD,
                    "duplicate_threshold": settings.DUPLICATE_FACE_THRESHOLD,
                    "min_samples": settings.MIN_REQUIRED_SAMPLES,
                    "require_quality_check": True,
                },
                "created_at": datetime.utcnow(),
            }
            res = await db.professors.insert_one(new_prof)
            new_prof["_id"] = res.inserted_id
            return _serialize_doc(new_prof)
        return _serialize_doc(prof)
    else:
        for p in _mem_db["professors"]:
            if p.get("clerk_id") == clerk_id:
                return _serialize_doc(p)
        new_prof = {
            "_id": ObjectId(),
            "clerk_id": clerk_id,
            "name": name,
            "email": email,
            "avatar_url": avatar_url,
            "settings": {
                "match_threshold": settings.FACE_MATCH_THRESHOLD,
                "duplicate_threshold": settings.DUPLICATE_FACE_THRESHOLD,
                "min_samples": settings.MIN_REQUIRED_SAMPLES,
                "require_quality_check": True,
            },
            "created_at": datetime.utcnow(),
        }
        _mem_db["professors"].append(new_prof)
        return _serialize_doc(new_prof)


async def update_professor_settings(clerk_id: str, settings_dict: Dict[str, Any]) -> Dict[str, Any]:
    clean_settings = {k: v for k, v in settings_dict.items() if v is not None}
    if is_mongo_connected and db is not None:
        await db.professors.update_one(
            {"clerk_id": clerk_id},
            {"$set": {f"settings.{k}": v for k, v in clean_settings.items()}},
        )
        return await get_or_create_professor(clerk_id, "", "")
    else:
        for p in _mem_db["professors"]:
            if p.get("clerk_id") == clerk_id:
                p["settings"].update(clean_settings)
                return _serialize_doc(p)
        return {}


# ---------------------------------------------------------------------------
# Class Operations
# ---------------------------------------------------------------------------
async def create_class(professor_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    new_class = {
        "professor_id": professor_id,
        "name": data["name"],
        "course_code": data["course_code"],
        "section": data.get("section", "Section A"),
        "semester": data.get("semester", "Fall 2026"),
        "academic_year": data.get("academic_year", "2026-2027"),
        "student_ids": [ObjectId(s) if ObjectId.is_valid(s) else s for s in data.get("student_ids", [])],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    if is_mongo_connected and db is not None:
        res = await db.classes.insert_one(new_class)
        new_class["_id"] = res.inserted_id
        return _serialize_doc(new_class)
    else:
        new_class["_id"] = ObjectId()
        _mem_db["classes"].append(new_class)
        return _serialize_doc(new_class)


async def get_classes_by_professor(professor_id: str) -> List[Dict[str, Any]]:
    if is_mongo_connected and db is not None:
        classes = []
        cursor = db.classes.find({"professor_id": professor_id}).sort("created_at", -1)
        async for doc in cursor:
            classes.append(_serialize_doc(doc))
        return classes
    else:
        return [_serialize_doc(c) for c in _mem_db["classes"] if c.get("professor_id") == professor_id]


async def get_class_by_id(professor_id: str, class_id: str) -> Optional[Dict[str, Any]]:
    if is_mongo_connected and db is not None:
        query = {"professor_id": professor_id}
        if ObjectId.is_valid(class_id):
            query["_id"] = ObjectId(class_id)
        else:
            query["_id"] = class_id
        doc = await db.classes.find_one(query)
        return _serialize_doc(doc) if doc else None
    else:
        for c in _mem_db["classes"]:
            if c.get("professor_id") == professor_id and (str(c["_id"]) == str(class_id)):
                return _serialize_doc(c)
        return None


async def update_class(professor_id: str, class_id: str, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    clean = {k: v for k, v in data.items() if v is not None}
    clean["updated_at"] = datetime.utcnow()
    if "student_ids" in clean:
        clean["student_ids"] = [ObjectId(s) if ObjectId.is_valid(s) else s for s in clean["student_ids"]]

    if is_mongo_connected and db is not None:
        query = {"professor_id": professor_id, "_id": ObjectId(class_id) if ObjectId.is_valid(class_id) else class_id}
        await db.classes.update_one(query, {"$set": clean})
        return await get_class_by_id(professor_id, class_id)
    else:
        for c in _mem_db["classes"]:
            if c.get("professor_id") == professor_id and str(c["_id"]) == str(class_id):
                c.update(clean)
                return _serialize_doc(c)
        return None


async def delete_class(professor_id: str, class_id: str) -> bool:
    if is_mongo_connected and db is not None:
        query = {"professor_id": professor_id, "_id": ObjectId(class_id) if ObjectId.is_valid(class_id) else class_id}
        res = await db.classes.delete_one(query)
        return res.deleted_count > 0
    else:
        initial = len(_mem_db["classes"])
        _mem_db["classes"] = [c for c in _mem_db["classes"] if not (c.get("professor_id") == professor_id and str(c["_id"]) == str(class_id))]
        return len(_mem_db["classes"]) < initial


# ---------------------------------------------------------------------------
# Student & Face Sample Operations
# ---------------------------------------------------------------------------
async def get_all_professor_face_samples(professor_id: str) -> List[Dict[str, Any]]:
    """Fetches all face samples for duplicate face detection."""
    if is_mongo_connected and db is not None:
        samples = []
        cursor = db.face_samples.aggregate([
            {"$match": {"professor_id": professor_id}},
            {
                "$lookup": {
                    "from": "students",
                    "localField": "student_id",
                    "foreignField": "_id",
                    "as": "student",
                }
            },
            {"$unwind": {"path": "$student", "preserveNullAndEmptyArrays": True}},
            {
                "$project": {
                    "embedding": 1,
                    "student_id": 1,
                    "student_name": "$student.name",
                    "student_code": "$student.student_id",
                    "created_at": 1,
                }
            },
        ])
        async for doc in cursor:
            samples.append(_serialize_doc(doc))
        return samples
    else:
        samples = []
        for s in _mem_db["face_samples"]:
            if s.get("professor_id") == professor_id:
                student = next((st for st in _mem_db["students"] if str(st["_id"]) == str(s["student_id"])), {})
                samples.append({
                    "id": str(s["_id"]),
                    "embedding": s["embedding"],
                    "student_id": str(s["student_id"]),
                    "student_name": student.get("name", "Unknown"),
                    "student_code": student.get("student_id", ""),
                    "created_at": s.get("created_at", datetime.utcnow()).isoformat() if isinstance(s.get("created_at"), datetime) else s.get("created_at"),
                })
        return samples


async def create_student_with_samples(
    professor_id: str,
    student_data: Dict[str, Any],
    samples: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Atomically registers a student, assigns classes, and persists face embeddings."""
    clean_student = {
        "professor_id": professor_id,
        "name": student_data["name"],
        "student_id": student_data.get("student_id", ""),
        "email": student_data.get("email", ""),
        "department": student_data.get("department", ""),
        "class_ids": [ObjectId(c) if ObjectId.is_valid(c) else c for c in student_data.get("class_ids", [])],
        "avatar_url": samples[0]["image_data"] if samples else None,
        "sample_count": len(samples),
        "status": "active",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }

    if is_mongo_connected and db is not None:
        res = await db.students.insert_one(clean_student)
        student_id = res.inserted_id
        clean_student["_id"] = student_id

        # Insert face samples
        face_sample_docs = []
        for s in samples:
            face_sample_docs.append({
                "professor_id": professor_id,
                "student_id": student_id,
                "image_data": s["image_data"],
                "embedding": s["embedding"],
                "quality_score": s.get("quality_score", 1.0),
                "created_at": datetime.utcnow(),
            })
        if face_sample_docs:
            await db.face_samples.insert_many(face_sample_docs)

        # Update classes to include this student
        for cid in clean_student["class_ids"]:
            await db.classes.update_one(
                {"_id": cid, "professor_id": professor_id},
                {"$addToSet": {"student_ids": student_id}},
            )

        return _serialize_doc(clean_student)
    else:
        student_id = ObjectId()
        clean_student["_id"] = student_id
        _mem_db["students"].append(clean_student)

        for s in samples:
            _mem_db["face_samples"].append({
                "_id": ObjectId(),
                "professor_id": professor_id,
                "student_id": student_id,
                "image_data": s["image_data"],
                "embedding": s["embedding"],
                "quality_score": s.get("quality_score", 1.0),
                "created_at": datetime.utcnow(),
            })

        for cid in clean_student["class_ids"]:
            for c in _mem_db["classes"]:
                if str(c["_id"]) == str(cid):
                    if "student_ids" not in c:
                        c["student_ids"] = []
                    if student_id not in c["student_ids"]:
                        c["student_ids"].append(student_id)

        return _serialize_doc(clean_student)


async def add_samples_to_student(professor_id: str, student_id: str, new_samples: List[Dict[str, Any]]) -> int:
    s_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id
    if is_mongo_connected and db is not None:
        docs = []
        for s in new_samples:
            docs.append({
                "professor_id": professor_id,
                "student_id": s_oid,
                "image_data": s["image_data"],
                "embedding": s["embedding"],
                "quality_score": s.get("quality_score", 1.0),
                "created_at": datetime.utcnow(),
            })
        if docs:
            await db.face_samples.insert_many(docs)
        count = await db.face_samples.count_documents({"student_id": s_oid})
        await db.students.update_one(
            {"_id": s_oid, "professor_id": professor_id},
            {"$set": {"sample_count": count, "updated_at": datetime.utcnow()}},
        )
        return count
    else:
        for s in new_samples:
            _mem_db["face_samples"].append({
                "_id": ObjectId(),
                "professor_id": professor_id,
                "student_id": s_oid,
                "image_data": s["image_data"],
                "embedding": s["embedding"],
                "quality_score": s.get("quality_score", 1.0),
                "created_at": datetime.utcnow(),
            })
        count = sum(1 for s in _mem_db["face_samples"] if str(s["student_id"]) == str(s_oid))
        for st in _mem_db["students"]:
            if str(st["_id"]) == str(s_oid):
                st["sample_count"] = count
                st["updated_at"] = datetime.utcnow()
        return count


async def get_students_by_professor(professor_id: str, class_id: Optional[str] = None) -> List[Dict[str, Any]]:
    if is_mongo_connected and db is not None:
        query = {"professor_id": professor_id}
        if class_id:
            c_oid = ObjectId(class_id) if ObjectId.is_valid(class_id) else class_id
            query["class_ids"] = c_oid
        cursor = db.students.find(query).sort("name", 1)
        students = []
        async for doc in cursor:
            students.append(_serialize_doc(doc))
        return students
    else:
        res = []
        for s in _mem_db["students"]:
            if s.get("professor_id") == professor_id:
                if class_id:
                    c_ids = [str(x) for x in s.get("class_ids", [])]
                    if str(class_id) not in c_ids:
                        continue
                res.append(_serialize_doc(s))
        return sorted(res, key=lambda x: x["name"])


async def get_student_by_id(professor_id: str, student_id: str) -> Optional[Dict[str, Any]]:
    s_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id
    if is_mongo_connected and db is not None:
        doc = await db.students.find_one({"_id": s_oid, "professor_id": professor_id})
        return _serialize_doc(doc) if doc else None
    else:
        for s in _mem_db["students"]:
            if s.get("professor_id") == professor_id and str(s["_id"]) == str(s_oid):
                return _serialize_doc(s)
        return None


async def get_student_face_samples(professor_id: str, student_id: str) -> List[Dict[str, Any]]:
    s_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id
    if is_mongo_connected and db is not None:
        cursor = db.face_samples.find({"student_id": s_oid, "professor_id": professor_id}).sort("created_at", -1)
        samples = []
        async for doc in cursor:
            samples.append(_serialize_doc(doc))
        return samples
    else:
        return [_serialize_doc(s) for s in _mem_db["face_samples"] if s.get("professor_id") == professor_id and str(s["student_id"]) == str(s_oid)]


async def delete_student(professor_id: str, student_id: str) -> bool:
    s_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id
    if is_mongo_connected and db is not None:
        await db.face_samples.delete_many({"student_id": s_oid, "professor_id": professor_id})
        await db.attendance_records.delete_many({"student_id": s_oid, "professor_id": professor_id})
        await db.classes.update_many({"professor_id": professor_id}, {"$pull": {"student_ids": s_oid}})
        res = await db.students.delete_one({"_id": s_oid, "professor_id": professor_id})
        return res.deleted_count > 0
    else:
        initial = len(_mem_db["students"])
        _mem_db["students"] = [s for s in _mem_db["students"] if not (s.get("professor_id") == professor_id and str(s["_id"]) == str(s_oid))]
        _mem_db["face_samples"] = [s for s in _mem_db["face_samples"] if not (s.get("professor_id") == professor_id and str(s["student_id"]) == str(s_oid))]
        _mem_db["attendance_records"] = [r for r in _mem_db["attendance_records"] if not (r.get("professor_id") == professor_id and str(r["student_id"]) == str(s_oid))]
        for c in _mem_db["classes"]:
            if "student_ids" in c:
                c["student_ids"] = [x for x in c["student_ids"] if str(x) != str(s_oid)]
        return len(_mem_db["students"]) < initial


# ---------------------------------------------------------------------------
# Attendance Sessions & Records
# ---------------------------------------------------------------------------
async def create_attendance_session(professor_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    c_oid = ObjectId(data["class_id"]) if ObjectId.is_valid(data["class_id"]) else data["class_id"]
    now = datetime.utcnow()
    new_session = {
        "professor_id": professor_id,
        "class_id": c_oid,
        "date": data.get("date") or now.strftime("%Y-%m-%d"),
        "start_time": data.get("start_time") or now.strftime("%I:%M %p"),
        "end_time": data.get("end_time"),
        "room": data.get("room", "Lecture Hall"),
        "status": "active",
        "created_at": now,
        "completed_at": None,
    }

    if is_mongo_connected and db is not None:
        res = await db.attendance_sessions.insert_one(new_session)
        new_session["_id"] = res.inserted_id
        return _serialize_doc(new_session)
    else:
        new_session["_id"] = ObjectId()
        _mem_db["attendance_sessions"].append(new_session)
        return _serialize_doc(new_session)


async def get_active_session(professor_id: str) -> Optional[Dict[str, Any]]:
    if is_mongo_connected and db is not None:
        doc = await db.attendance_sessions.find_one({"professor_id": professor_id, "status": "active"}, sort=[("created_at", -1)])
        return _serialize_doc(doc) if doc else None
    else:
        for s in reversed(_mem_db["attendance_sessions"]):
            if s.get("professor_id") == professor_id and s.get("status") == "active":
                return _serialize_doc(s)
        return None


async def get_session_by_id(professor_id: str, session_id: str) -> Optional[Dict[str, Any]]:
    s_oid = ObjectId(session_id) if ObjectId.is_valid(session_id) else session_id
    if is_mongo_connected and db is not None:
        doc = await db.attendance_sessions.find_one({"_id": s_oid, "professor_id": professor_id})
        return _serialize_doc(doc) if doc else None
    else:
        for s in _mem_db["attendance_sessions"]:
            if s.get("professor_id") == professor_id and str(s["_id"]) == str(s_oid):
                return _serialize_doc(s)
        return None


async def record_attendance_mark(
    session_id: str,
    professor_id: str,
    student_id: str,
    confidence: float,
    status: str = "present",
    is_manual: bool = False,
) -> Tuple[bool, str]:
    """
    Enforces atomic duplicate attendance prevention for session + student.
    Returns: (is_newly_marked, message)
    """
    sess_oid = ObjectId(session_id) if ObjectId.is_valid(session_id) else session_id
    stud_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id

    if is_mongo_connected and db is not None:
        existing = await db.attendance_records.find_one({"session_id": sess_oid, "student_id": stud_oid})
        if existing:
            return False, "Already marked present"

        new_record = {
            "session_id": sess_oid,
            "professor_id": professor_id,
            "student_id": stud_oid,
            "status": status,
            "confidence": confidence,
            "recognized_at": datetime.utcnow(),
            "is_manual": is_manual,
            "audit_trail": [],
        }
        await db.attendance_records.insert_one(new_record)
        return True, "Marked present successfully"
    else:
        for r in _mem_db["attendance_records"]:
            if str(r.get("session_id")) == str(sess_oid) and str(r.get("student_id")) == str(stud_oid):
                return False, "Already marked present"

        _mem_db["attendance_records"].append({
            "_id": ObjectId(),
            "session_id": sess_oid,
            "professor_id": professor_id,
            "student_id": stud_oid,
            "status": status,
            "confidence": confidence,
            "recognized_at": datetime.utcnow(),
            "is_manual": is_manual,
            "audit_trail": [],
        })
        return True, "Marked present successfully"


async def override_attendance_record(
    session_id: str,
    professor_id: str,
    student_id: str,
    new_status: str,
    changed_by_name: str,
    reason: str = "Manual override",
) -> Dict[str, Any]:
    sess_oid = ObjectId(session_id) if ObjectId.is_valid(session_id) else session_id
    stud_oid = ObjectId(student_id) if ObjectId.is_valid(student_id) else student_id
    now = datetime.utcnow()

    audit_entry = {
        "changed_by": changed_by_name,
        "to_status": new_status,
        "timestamp": now,
        "reason": reason,
    }

    if is_mongo_connected and db is not None:
        rec = await db.attendance_records.find_one({"session_id": sess_oid, "student_id": stud_oid})
        if rec:
            audit_entry["from_status"] = rec.get("status", "absent")
            await db.attendance_records.update_one(
                {"_id": rec["_id"]},
                {
                    "$set": {"status": new_status, "is_manual": True, "updated_at": now},
                    "$push": {"audit_trail": audit_entry},
                },
            )
        else:
            audit_entry["from_status"] = "absent"
            await db.attendance_records.insert_one({
                "session_id": sess_oid,
                "professor_id": professor_id,
                "student_id": stud_oid,
                "status": new_status,
                "confidence": 100.0,
                "recognized_at": now,
                "is_manual": True,
                "audit_trail": [audit_entry],
            })
        return await get_session_records(session_id)
    else:
        found = False
        for r in _mem_db["attendance_records"]:
            if str(r.get("session_id")) == str(sess_oid) and str(r.get("student_id")) == str(stud_oid):
                audit_entry["from_status"] = r.get("status", "absent")
                r["status"] = new_status
                r["is_manual"] = True
                r.setdefault("audit_trail", []).append(audit_entry)
                found = True
                break
        if not found:
            audit_entry["from_status"] = "absent"
            _mem_db["attendance_records"].append({
                "_id": ObjectId(),
                "session_id": sess_oid,
                "professor_id": professor_id,
                "student_id": stud_oid,
                "status": new_status,
                "confidence": 100.0,
                "recognized_at": now,
                "is_manual": True,
                "audit_trail": [audit_entry],
            })
        return await get_session_records(session_id)


async def get_session_records(session_id: str) -> List[Dict[str, Any]]:
    sess_oid = ObjectId(session_id) if ObjectId.is_valid(session_id) else session_id
    if is_mongo_connected and db is not None:
        cursor = db.attendance_records.find({"session_id": sess_oid}).sort("recognized_at", -1)
        records = []
        async for doc in cursor:
            records.append(_serialize_doc(doc))
        return records
    else:
        return [_serialize_doc(r) for r in _mem_db["attendance_records"] if str(r.get("session_id")) == str(sess_oid)]


async def complete_attendance_session(professor_id: str, session_id: str) -> Optional[Dict[str, Any]]:
    sess_oid = ObjectId(session_id) if ObjectId.is_valid(session_id) else session_id
    now = datetime.utcnow()
    if is_mongo_connected and db is not None:
        await db.attendance_sessions.update_one(
            {"_id": sess_oid, "professor_id": professor_id},
            {"$set": {"status": "completed", "completed_at": now, "end_time": now.strftime("%I:%M %p")}},
        )
        return await get_session_by_id(professor_id, session_id)
    else:
        for s in _mem_db["attendance_sessions"]:
            if s.get("professor_id") == professor_id and str(s["_id"]) == str(sess_oid):
                s["status"] = "completed"
                s["completed_at"] = now
                s["end_time"] = now.strftime("%I:%M %p")
                return _serialize_doc(s)
        return None


async def get_sessions_by_professor(professor_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    if is_mongo_connected and db is not None:
        cursor = db.attendance_sessions.find({"professor_id": professor_id}).sort("created_at", -1).limit(limit)
        sessions = []
        async for doc in cursor:
            sessions.append(_serialize_doc(doc))
        return sessions
    else:
        res = [_serialize_doc(s) for s in _mem_db["attendance_sessions"] if s.get("professor_id") == professor_id]
        return sorted(res, key=lambda x: x.get("created_at", ""), reverse=True)[:limit]


# ---------------------------------------------------------------------------
# Analytics Aggregations
# ---------------------------------------------------------------------------
async def get_analytics_kpis(professor_id: str) -> Dict[str, Any]:
    students = await get_students_by_professor(professor_id)
    classes = await get_classes_by_professor(professor_id)
    sessions = await get_sessions_by_professor(professor_id, limit=200)

    total_students = len(students)
    total_classes = len(classes)
    total_sessions = len(sessions)

    # Compute overall attendance rate
    all_records = []
    if is_mongo_connected and db is not None:
        cursor = db.attendance_records.find({"professor_id": professor_id})
        async for doc in cursor:
            all_records.append(doc)
    else:
        all_records = [r for r in _mem_db["attendance_records"] if r.get("professor_id") == professor_id]

    present_count = sum(1 for r in all_records if r.get("status") == "present")
    
    # Calculate expected attendances across completed sessions
    total_expected = 0
    for sess in sessions:
        cid = str(sess.get("class_id"))
        cls_match = next((c for c in classes if str(c.get("id")) == cid), None)
        if cls_match:
            total_expected += len(cls_match.get("student_ids", []))
    
    overall_rate = round((present_count / max(1, total_expected)) * 100.0, 1) if total_expected > 0 else (100.0 if present_count > 0 else 0.0)

    # Today's metrics
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    today_sessions = [s for s in sessions if s.get("date") == today_str]
    today_present = sum(1 for r in all_records if r.get("status") == "present" and r.get("recognized_at") and str(r["recognized_at"]).startswith(today_str))

    return {
        "total_students": total_students,
        "total_classes": total_classes,
        "total_sessions_conducted": total_sessions,
        "overall_attendance_rate": min(100.0, overall_rate),
        "today_sessions_count": len(today_sessions),
        "today_present_count": today_present,
    }
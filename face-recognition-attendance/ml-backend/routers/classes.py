"""
routers/classes.py
------------------
Endpoints for course and class section management.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from auth import get_current_professor, ProfessorContext
from models import CreateClassRequest, UpdateClassRequest, ClassResponse
import database as db

router = APIRouter(prefix="/api/classes", tags=["Classes"])


@router.get("", response_model=List[ClassResponse])
async def list_classes(prof: ProfessorContext = Depends(get_current_professor)):
    classes = await db.get_classes_by_professor(prof.user_id)
    sessions = await db.get_sessions_by_professor(prof.user_id)

    res = []
    for c in classes:
        cid = str(c["id"])
        c_sessions = [s for s in sessions if str(s.get("class_id")) == cid]
        
        # Calculate avg attendance rate for class
        total_rate = 0.0
        completed_sessions = [s for s in c_sessions if s.get("status") == "completed"]
        for sess in completed_sessions:
            records = await db.get_session_records(sess["id"])
            p_count = sum(1 for r in records if r.get("status") == "present")
            st_count = len(c.get("student_ids", []))
            if st_count > 0:
                total_rate += (p_count / st_count) * 100.0

        avg_rate = round(total_rate / max(1, len(completed_sessions)), 1) if completed_sessions else 0.0

        res.append(ClassResponse(
            id=cid,
            name=c["name"],
            course_code=c["course_code"],
            section=c.get("section", "Section A"),
            semester=c.get("semester", "Fall 2026"),
            academic_year=c.get("academic_year", "2026-2027"),
            student_count=len(c.get("student_ids", [])),
            total_sessions=len(completed_sessions),
            avg_attendance_rate=min(100.0, avg_rate),
            created_at=str(c.get("created_at", "")),
        ))

    return res


@router.post("", response_model=ClassResponse, status_code=status.HTTP_201_CREATED)
async def create_class(
    req: CreateClassRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    created = await db.create_class(prof.user_id, req.model_dump())
    return ClassResponse(
        id=str(created["id"]),
        name=created["name"],
        course_code=created["course_code"],
        section=created.get("section", "Section A"),
        semester=created.get("semester", "Fall 2026"),
        academic_year=created.get("academic_year", "2026-2027"),
        student_count=len(created.get("student_ids", [])),
        total_sessions=0,
        avg_attendance_rate=0.0,
        created_at=str(created.get("created_at", "")),
    )


@router.get("/{class_id}", response_model=ClassResponse)
async def get_class(class_id: str, prof: ProfessorContext = Depends(get_current_professor)):
    c = await db.get_class_by_id(prof.user_id, class_id)
    if not c:
        raise HTTPException(status_code=404, detail="Class not found.")
    return ClassResponse(
        id=str(c["id"]),
        name=c["name"],
        course_code=c["course_code"],
        section=c.get("section", "Section A"),
        semester=c.get("semester", "Fall 2026"),
        academic_year=c.get("academic_year", "2026-2027"),
        student_count=len(c.get("student_ids", [])),
        total_sessions=0,
        avg_attendance_rate=0.0,
        created_at=str(c.get("created_at", "")),
    )


@router.put("/{class_id}", response_model=ClassResponse)
async def update_class(
    class_id: str,
    req: UpdateClassRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    updated = await db.update_class(prof.user_id, class_id, req.model_dump(exclude_unset=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Class not found.")
    return ClassResponse(
        id=str(updated["id"]),
        name=updated["name"],
        course_code=updated["course_code"],
        section=updated.get("section", "Section A"),
        semester=updated.get("semester", "Fall 2026"),
        academic_year=updated.get("academic_year", "2026-2027"),
        student_count=len(updated.get("student_ids", [])),
        total_sessions=0,
        avg_attendance_rate=0.0,
        created_at=str(updated.get("created_at", "")),
    )


@router.delete("/{class_id}")
async def delete_class(class_id: str, prof: ProfessorContext = Depends(get_current_professor)):
    deleted = await db.delete_class(prof.user_id, class_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Class not found.")
    return {"success": True, "message": "Class deleted successfully."}

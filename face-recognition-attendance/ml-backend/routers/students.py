"""
routers/students.py
-------------------
Endpoints for student enrollment, face validation, duplicate detection, and roster management.
"""

from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from auth import get_current_professor, ProfessorContext
from models import (
    ValidateImageRequest,
    ValidateImageResponse,
    CheckDuplicateRequest,
    CheckDuplicateResponse,
    DuplicateMatchInfo,
    RegisterStudentRequest,
    StudentResponse,
    StudentDetailResponse,
    AddFaceSamplesRequest,
    FaceSampleResponse,
)
import face_engine
import database as db

router = APIRouter(prefix="/api/students", tags=["Students & Face Enrollment"])


@router.post("/validate-image", response_model=ValidateImageResponse)
async def validate_image(
    req: ValidateImageRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    """Validates an image for single face presence, sharpness, and face landmarks."""
    result = face_engine.validate_and_extract_face(
        req.image,
        strict_quality=req.strict_quality,
    )
    return ValidateImageResponse(
        is_valid=result.is_valid,
        face_count=result.face_count,
        message=result.message,
        has_embedding=result.embedding is not None,
        sharpness_score=result.sharpness_score,
        brightness_score=result.brightness_score,
        warnings=result.warnings,
        box=result.box,
    )


@router.post("/check-duplicate", response_model=CheckDuplicateResponse)
async def check_duplicate(
    req: CheckDuplicateRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    """Compares candidate face embeddings against existing student database to detect duplicate enrollment."""
    # Extract embeddings for candidate images
    candidate_embeddings = []
    for img_str in req.images:
        val = face_engine.validate_and_extract_face(img_str)
        if val.is_valid and val.embedding:
            candidate_embeddings.append(val.embedding)

    if not candidate_embeddings:
        return CheckDuplicateResponse(
            has_duplicate=False,
            match=None,
            message="No valid faces found in candidate images to check duplicates against.",
        )

    # Fetch professor's existing registered face samples
    stored_samples = await db.get_all_professor_face_samples(prof.user_id)
    
    match = face_engine.check_for_duplicate_face(
        candidate_embeddings=candidate_embeddings,
        stored_samples=stored_samples,
        exclude_student_id=req.exclude_student_id,
    )

    if match:
        return CheckDuplicateResponse(
            has_duplicate=True,
            match=DuplicateMatchInfo(**match),
            message=f"Face appears to belong to already registered student: {match['existing_student_name']}",
        )

    return CheckDuplicateResponse(
        has_duplicate=False,
        match=None,
        message="Face is unique. Ready for registration.",
    )


@router.post("/register", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
async def register_student(
    req: RegisterStudentRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    """Registers a student with 3-5 face samples and generates persistent vector embeddings."""
    if len(req.images) < 1:
        raise HTTPException(status_code=400, detail="At least 1 face image is required (3-5 recommended).")

    # Validate all images and extract embeddings
    valid_samples = []
    for idx, img_str in enumerate(req.images):
        val = face_engine.validate_and_extract_face(img_str)
        if not val.is_valid or not val.embedding:
            raise HTTPException(
                status_code=400,
                detail=f"Image #{idx + 1} is invalid: {val.message}",
            )
        valid_samples.append({
            "image_data": img_str,
            "embedding": val.embedding,
            "quality_score": val.sharpness_score,
        })

    # Duplicate face check
    stored_samples = await db.get_all_professor_face_samples(prof.user_id)
    candidate_embs = [s["embedding"] for s in valid_samples]
    dup_match = face_engine.check_for_duplicate_face(candidate_embs, stored_samples)
    if dup_match:
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate face detected! This face is already registered to '{dup_match['existing_student_name']}' (ID: {dup_match.get('existing_student_code', 'N/A')}).",
        )

    # Persist student & samples
    student_doc = await db.create_student_with_samples(
        professor_id=prof.user_id,
        student_data={
            "name": req.name.strip(),
            "student_id": req.student_id.strip() if req.student_id else "",
            "email": req.email.strip() if req.email else "",
            "department": req.department.strip() if req.department else "",
            "class_ids": req.class_ids,
        },
        samples=valid_samples,
    )

    # Resolve class names
    all_classes = await db.get_classes_by_professor(prof.user_id)
    class_name_map = {str(c["id"]): c["name"] for c in all_classes}
    class_names = [class_name_map.get(str(cid), "") for cid in student_doc.get("class_ids", []) if class_name_map.get(str(cid))]

    return StudentResponse(
        id=str(student_doc["id"]),
        name=student_doc["name"],
        student_id=student_doc.get("student_id", ""),
        email=student_doc.get("email", ""),
        department=student_doc.get("department", ""),
        class_ids=[str(cid) for cid in student_doc.get("class_ids", [])],
        class_names=class_names,
        sample_count=student_doc.get("sample_count", len(valid_samples)),
        status=student_doc.get("status", "active"),
        avatar_url=student_doc.get("avatar_url"),
        total_classes_held=0,
        total_present=0,
        attendance_rate=0.0,
        created_at=student_doc.get("created_at", ""),
        updated_at=student_doc.get("updated_at"),
    )


@router.get("", response_model=List[StudentResponse])
async def list_students(
    search: Optional[str] = None,
    class_id: Optional[str] = None,
    prof: ProfessorContext = Depends(get_current_professor),
):
    """Lists registered students with class info and attendance metrics."""
    students = await db.get_students_by_professor(prof.user_id, class_id=class_id)
    classes = await db.get_classes_by_professor(prof.user_id)
    class_map = {str(c["id"]): c["name"] for c in classes}

    # Fetch attendance stats per student
    sessions = await db.get_sessions_by_professor(prof.user_id)
    records = []
    for s in sessions:
        recs = await db.get_session_records(s["id"])
        records.extend(recs)

    res = []
    for st in students:
        s_id = str(st["id"])
        if search:
            query = search.lower()
            if query not in st.get("name", "").lower() and query not in st.get("student_id", "").lower():
                continue

        st_records = [r for r in records if str(r.get("student_id")) == s_id]
        present_count = sum(1 for r in st_records if r.get("status") == "present")
        
        # Count sessions conducted for student's classes
        st_class_ids = [str(x) for x in st.get("class_ids", [])]
        held_sessions = sum(1 for s in sessions if str(s.get("class_id")) in st_class_ids and s.get("status") == "completed")
        
        rate = round((present_count / max(1, held_sessions)) * 100.0, 1) if held_sessions > 0 else (100.0 if present_count > 0 else 0.0)

        class_names = [class_map.get(cid, "") for cid in st_class_ids if class_map.get(cid)]

        res.append(StudentResponse(
            id=s_id,
            name=st["name"],
            student_id=st.get("student_id", ""),
            email=st.get("email", ""),
            department=st.get("department", ""),
            class_ids=st_class_ids,
            class_names=class_names,
            sample_count=st.get("sample_count", 0),
            status=st.get("status", "active"),
            avatar_url=st.get("avatar_url"),
            total_classes_held=held_sessions,
            total_present=present_count,
            attendance_rate=min(100.0, rate),
            created_at=st.get("created_at", ""),
            updated_at=st.get("updated_at"),
        ))

    return res


@router.get("/{student_id}", response_model=StudentDetailResponse)
async def get_student(
    student_id: str,
    prof: ProfessorContext = Depends(get_current_professor),
):
    student = await db.get_student_by_id(prof.user_id, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    classes = await db.get_classes_by_professor(prof.user_id)
    class_map = {str(c["id"]): c["name"] for c in classes}
    st_class_ids = [str(x) for x in student.get("class_ids", [])]
    class_names = [class_map.get(cid, "") for cid in st_class_ids if class_map.get(cid)]

    samples = await db.get_student_face_samples(prof.user_id, student_id)
    sample_responses = [
        FaceSampleResponse(
            id=str(s["id"]),
            quality_score=s.get("quality_score", 1.0),
            created_at=str(s.get("created_at", "")),
            thumbnail_url=s.get("image_data"),
        )
        for s in samples
    ]

    # Attendance history
    sessions = await db.get_sessions_by_professor(prof.user_id)
    recent_attendance = []
    for sess in sessions:
        recs = await db.get_session_records(sess["id"])
        match_rec = next((r for r in recs if str(r.get("student_id")) == str(student_id)), None)
        if match_rec or str(sess.get("class_id")) in st_class_ids:
            recent_attendance.append({
                "session_id": str(sess["id"]),
                "class_name": class_map.get(str(sess.get("class_id")), "Class"),
                "date": sess.get("date"),
                "status": match_rec.get("status", "absent") if match_rec else "absent",
                "confidence": match_rec.get("confidence", 0.0) if match_rec else 0.0,
                "recognized_at": match_rec.get("recognized_at") if match_rec else None,
            })

    return StudentDetailResponse(
        id=str(student["id"]),
        name=student["name"],
        student_id=student.get("student_id", ""),
        email=student.get("email", ""),
        department=student.get("department", ""),
        class_ids=st_class_ids,
        class_names=class_names,
        sample_count=len(samples),
        status=student.get("status", "active"),
        avatar_url=student.get("avatar_url"),
        total_classes_held=len(recent_attendance),
        total_present=sum(1 for a in recent_attendance if a["status"] == "present"),
        attendance_rate=round(sum(1 for a in recent_attendance if a["status"] == "present") / max(1, len(recent_attendance)) * 100.0, 1),
        created_at=student.get("created_at", ""),
        updated_at=student.get("updated_at"),
        samples=sample_responses,
        recent_attendance=recent_attendance[:15],
    )


@router.post("/{student_id}/samples")
async def add_samples(
    student_id: str,
    req: AddFaceSamplesRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    student = await db.get_student_by_id(prof.user_id, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    valid_samples = []
    for idx, img_str in enumerate(req.images):
        val = face_engine.validate_and_extract_face(img_str)
        if not val.is_valid or not val.embedding:
            raise HTTPException(status_code=400, detail=f"Sample #{idx + 1} failed: {val.message}")
        valid_samples.append({
            "image_data": img_str,
            "embedding": val.embedding,
            "quality_score": val.sharpness_score,
        })

    new_count = await db.add_samples_to_student(prof.user_id, student_id, valid_samples)
    return {"success": True, "message": f"Added {len(valid_samples)} new face samples.", "total_samples": new_count}


@router.delete("/{student_id}")
async def delete_student(
    student_id: str,
    prof: ProfessorContext = Depends(get_current_professor),
):
    deleted = await db.delete_student(prof.user_id, student_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Student not found.")
    return {"success": True, "message": "Student and face embeddings deleted successfully."}

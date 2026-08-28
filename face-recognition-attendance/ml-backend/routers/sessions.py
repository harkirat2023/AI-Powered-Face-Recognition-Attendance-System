"""
routers/sessions.py
-------------------
Endpoints and WebSocket streaming for attendance sessions and real-time face recognition.
"""

import json
from typing import List, Dict, Any, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from auth import get_current_professor, ProfessorContext
from models import (
    CreateSessionRequest,
    SessionResponse,
    AttendanceRecordResponse,
    ManualOverrideRequest,
)
import face_engine
import database as db

router = APIRouter(prefix="/api/sessions", tags=["Attendance Sessions"])


async def build_session_response(professor_id: str, session_doc: Dict[str, Any]) -> SessionResponse:
    sess_id = str(session_doc["id"])
    cid = str(session_doc["class_id"])
    cls = await db.get_class_by_id(professor_id, cid)
    
    class_name = cls.get("name", "Course") if cls else "Course"
    course_code = cls.get("course_code", "CS") if cls else "CS"
    section = cls.get("section", "Section A") if cls else "Section A"
    expected_students = len(cls.get("student_ids", [])) if cls else 0

    records = await db.get_session_records(sess_id)
    students = await db.get_students_by_professor(professor_id, class_id=cid)
    student_map = {str(st["id"]): st for st in students}

    record_responses = []
    for r in records:
        st_id = str(r["student_id"])
        st_info = student_map.get(st_id, {})
        record_responses.append(AttendanceRecordResponse(
            id=str(r["id"]),
            student_id=st_id,
            student_name=st_info.get("name", "Student"),
            student_code=st_info.get("student_id", ""),
            status=r.get("status", "present"),
            confidence=float(r.get("confidence", 100.0)),
            recognized_at=str(r.get("recognized_at", "")),
            is_manual=r.get("is_manual", False),
        ))

    present_count = sum(1 for r in records if r.get("status") == "present")
    late_count = sum(1 for r in records if r.get("status") == "late")
    absent_count = max(0, expected_students - (present_count + late_count))
    rate = round(((present_count + late_count) / max(1, expected_students)) * 100.0, 1) if expected_students > 0 else 0.0

    return SessionResponse(
        id=sess_id,
        class_id=cid,
        class_name=class_name,
        course_code=course_code,
        section=section,
        date=session_doc.get("date", ""),
        start_time=session_doc.get("start_time", ""),
        end_time=session_doc.get("end_time"),
        room=session_doc.get("room"),
        status=session_doc.get("status", "active"),
        expected_students=expected_students,
        present_count=present_count,
        absent_count=absent_count,
        late_count=late_count,
        attendance_rate=min(100.0, rate),
        created_at=str(session_doc.get("created_at", "")),
        completed_at=str(session_doc.get("completed_at", "")) if session_doc.get("completed_at") else None,
        records=record_responses,
    )


@router.post("", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    req: CreateSessionRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    cls = await db.get_class_by_id(prof.user_id, req.class_id)
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found.")

    session_doc = await db.create_attendance_session(prof.user_id, req.model_dump())
    return await build_session_response(prof.user_id, session_doc)


@router.get("/active", response_model=Optional[SessionResponse])
async def get_active(prof: ProfessorContext = Depends(get_current_professor)):
    active = await db.get_active_session(prof.user_id)
    if not active:
        return None
    return await build_session_response(prof.user_id, active)


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(session_id: str, prof: ProfessorContext = Depends(get_current_professor)):
    session_doc = await db.get_session_by_id(prof.user_id, session_id)
    if not session_doc:
        raise HTTPException(status_code=404, detail="Session not found.")
    return await build_session_response(prof.user_id, session_doc)


@router.post("/{session_id}/complete", response_model=SessionResponse)
async def complete_session(
    session_id: str,
    prof: ProfessorContext = Depends(get_current_professor),
):
    completed = await db.complete_attendance_session(prof.user_id, session_id)
    if not completed:
        raise HTTPException(status_code=404, detail="Session not found.")
    return await build_session_response(prof.user_id, completed)


@router.post("/{session_id}/manual-override")
async def manual_override(
    session_id: str,
    req: ManualOverrideRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    session_doc = await db.get_session_by_id(prof.user_id, session_id)
    if not session_doc:
        raise HTTPException(status_code=404, detail="Session not found.")

    await db.override_attendance_record(
        session_id=session_id,
        professor_id=prof.user_id,
        student_id=req.student_id,
        new_status=req.status,
        changed_by_name=prof.name,
        reason=req.reason or "Manual override",
    )
    return await build_session_response(prof.user_id, session_doc)


# ---------------------------------------------------------------------------
# WebSocket Real-Time Attendance Recognition Engine
# ---------------------------------------------------------------------------
@router.websocket("/ws/{session_id}")
async def websocket_attendance_stream(websocket: WebSocket, session_id: str):
    """
    Real-time bidirectional WebSocket stream for attendance frame processing.
    
    1. Loads target student embeddings for the active class.
    2. Receives base64 video frames from webcam.
    3. Runs class-filtered face recognition.
    4. Automatically records attendance for recognized students (with deduplication).
    5. Returns bounding boxes, identities, confidence, and newly marked attendance events.
    """
    await websocket.accept()

    # Determine professor context from query params or headers
    user_id = websocket.query_params.get("user_id", "prof_default_demo")

    session_doc = await db.get_session_by_id(user_id, session_id)
    if not session_doc:
        # Check in memory sessions
        session_doc = await db.get_session_by_id("prof_default_demo", session_id)
        if not session_doc:
            await websocket.send_json({"error": "Invalid attendance session"})
            await websocket.close()
            return

    professor_id = session_doc.get("professor_id", user_id)
    class_id = str(session_doc["class_id"])

    # Load enrolled students and their registered embeddings for this specific class
    students = await db.get_students_by_professor(professor_id, class_id=class_id)
    student_profiles = []
    for st in students:
        s_id = str(st["id"])
        samples = await db.get_student_face_samples(professor_id, s_id)
        embeddings = [s["embedding"] for s in samples if s.get("embedding")]
        if embeddings:
            student_profiles.append({
                "id": s_id,
                "name": st["name"],
                "student_code": st.get("student_id", ""),
                "embeddings": embeddings,
            })

    try:
        while True:
            data_text = await websocket.receive_text()
            try:
                msg = json.loads(data_text)
            except Exception:
                continue

            frame_data = msg.get("image")
            if not frame_data:
                continue

            try:
                frame_rgb = face_engine.decode_image(frame_data)
            except Exception:
                continue

            # Run class-filtered recognition
            detections = face_engine.recognize_faces_in_frame(
                frame_rgb=frame_rgb,
                target_student_profiles=student_profiles,
            )

            newly_marked_events = []
            for det in detections:
                if det["is_known"] and det["student_id"]:
                    is_new, mark_msg = await db.record_attendance_mark(
                        session_id=session_id,
                        professor_id=professor_id,
                        student_id=det["student_id"],
                        confidence=det["confidence"],
                        status="present",
                    )
                    det["attendance_status"] = "marked" if is_new else "already_present"
                    if is_new:
                        newly_marked_events.append({
                            "student_id": det["student_id"],
                            "person_name": det["name"],
                            "student_code": det["student_code"],
                            "confidence_score": det["confidence"],
                            "timestamp": datetime.utcnow().isoformat(),
                            "status": "present",
                        })

            # Send back real-time feedback
            await websocket.send_json({
                "faces": detections,
                "timestamp": datetime.utcnow().isoformat(),
                "attendance_marked": newly_marked_events,
            })

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"[WebSocket] Exception: {e}")
